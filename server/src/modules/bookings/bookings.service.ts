// Бронирование номера (разделы 10.3, 10.4 и 14 дизайна).
import type pg from 'pg';
import { config } from '../../config.js';
import { pool, withTransaction } from '../../db.js';
import { assertStay, nightsBetween, todayInAppTz } from '../../lib/dates.js';
import { AppError } from '../../lib/errors.js';
import { newReference } from '../../reference.js';
import type { Lang } from '../catalog/catalog.schemas.js';
import type { CreateBookingInput } from './bookings.schemas.js';
import {
  BOOKING_VIEW, CANCEL, CLOSURE_OVERLAPS, INSERT_BOOKING, INSERT_REVIEW, LOCK_ROOM, MY_BOOKINGS, QUEUE_ROOM,
  WHY_NOT_CANCELLED,
} from './bookings.sql.js';

const CURRENCY = 'KGS';
const REFERENCE_ATTEMPTS = 3;

type Row = Record<string, any>;

const toBooking = (row: Row) => ({
  id: row.id,
  reference: row.reference,
  status: row.status,
  phase: row.phase,
  hotel: { id: row.hotel_id, name: row.hotel_name, city: row.city },
  room: { id: row.room_id, number: row.room_number, type: row.room_type },
  checkIn: row.check_in,
  checkOut: row.check_out,
  nights: row.nights,
  guests: row.guests,
  pricePerNight: row.price_per_night,
  totalPrice: row.total_price,
  currency: CURRENCY,
  canCancel: row.phase === 'upcoming',
  canReview: row.phase === 'past' && row.review_rating === null,
  review:
    row.review_rating === null
      ? null
      : { rating: row.review_rating, comment: row.review_comment ?? '', createdAt: row.review_created_at },
  createdAt: row.created_at,
});

const constraintOf = (err: unknown) => {
  const { code, constraint } = err as { code?: string; constraint?: string };
  return { code, constraint };
};

// Одна попытка: блокировка номера → проверки → INSERT. Всё в одной транзакции.
async function tryCreate(guestId: number, input: CreateBookingInput, today: string, reference: string) {
  return withTransaction(async (client: pg.PoolClient) => {
    // FOR SHARE: брони одного номера друг другу не мешают (их разводит EXCLUDE),
    // но ждут менеджера, который закрывает или меняет этот номер (FOR UPDATE).
    const room = (await client.query(LOCK_ROOM, [input.roomId])).rows[0];
    if (!room) throw new AppError('NOT_FOUND');
    if (input.guests > room.capacity) throw new AppError('GUESTS_OVER_CAPACITY');

    const total = nightsBetween(input.checkIn, input.checkOut) * room.price_per_night;
    if (input.expectedTotal !== undefined && input.expectedTotal !== total) {
      throw new AppError('QUOTE_CHANGED', { newTotal: total });
    }

    const closed = await client.query(CLOSURE_OVERLAPS, [input.roomId, input.checkIn, input.checkOut]);
    if (closed.rowCount) throw new AppError('ROOM_NOT_AVAILABLE');

    await client.query(QUEUE_ROOM, [input.roomId]);

    const inserted = await client.query(INSERT_BOOKING, [
      reference, guestId, input.roomId, input.checkIn, input.checkOut, input.guests, room.price_per_night,
    ]);
    return inserted.rows[0].id as number;
  });
}

export const VIEWS = ['upcoming', 'current', 'past', 'cancelled'] as const;
export type View = (typeof VIEWS)[number];

// Свои брони; без вкладки — все.
export async function listBookings(guestId: number, view: View | undefined, lang: Lang) {
  const today = todayInAppTz(config.timezone);
  const { rows } = await pool.query(MY_BOOKINGS, [guestId, today, lang, view ?? null]);
  return rows.map(toBooking);
}

// Чужая бронь неотличима от несуществующей.
export async function getOwnBooking(guestId: number, id: number, lang: Lang) {
  const today = todayInAppTz(config.timezone);
  const { rows } = await pool.query(BOOKING_VIEW, [id, today, lang]);
  if (!rows[0] || rows[0].guest_id !== guestId) throw new AppError('NOT_FOUND');
  return toBooking(rows[0]);
}

export async function cancelBooking(guestId: number, id: number, lang: Lang) {
  const today = todayInAppTz(config.timezone);
  const updated = await pool.query(CANCEL, [id, guestId, today]);
  if (!updated.rowCount) {
    // Ни одной строки не обновлено: выясняем причину (раздел 10.5).
    const { rows } = await pool.query(WHY_NOT_CANCELLED, [id, guestId]);
    if (!rows[0]) throw new AppError('NOT_FOUND');
    throw new AppError(rows[0].status === 'cancelled' ? 'BOOKING_ALREADY_CANCELLED' : 'BOOKING_ALREADY_STARTED');
  }
  return getOwnBooking(guestId, id, lang);
}

export async function createReview(guestId: number, id: number, input: { rating: number; comment: string }, lang: Lang) {
  const today = todayInAppTz(config.timezone);
  try {
    const inserted = await pool.query(INSERT_REVIEW, [id, guestId, input.rating, input.comment || null, today]);
    if (!inserted.rowCount) {
      // Чужой или несуществующей брони «нет»; своя — значит проживание отменено или не завершено.
      const { rows } = await pool.query(WHY_NOT_CANCELLED, [id, guestId]);
      throw new AppError(rows[0] ? 'REVIEW_NOT_ALLOWED' : 'NOT_FOUND');
    }
  } catch (err) {
    const { code, constraint } = constraintOf(err);
    if (code === '23505' && constraint === 'reviews_booking_id_key') throw new AppError('REVIEW_DUPLICATE');
    throw err;
  }
  return getOwnBooking(guestId, id, lang);
}

export async function createBooking(guestId: number, input: CreateBookingInput, lang: Lang) {
  const today = todayInAppTz(config.timezone);
  assertStay(input.checkIn, input.checkOut, today);

  for (let attempt = 1; ; attempt++) {
    try {
      const id = await tryCreate(guestId, input, today, newReference());
      const { rows } = await pool.query(BOOKING_VIEW, [id, today, lang]);
      return toBooking(rows[0]);
    } catch (err) {
      const { code, constraint } = constraintOf(err);
      // Пересечение с чужой подтверждённой бронью поймало ограничение базы (раздел 14.2).
      if (code === '23P01' && constraint === 'bookings_no_overlap') throw new AppError('ROOM_NOT_AVAILABLE');
      // Номер брони случайно совпал с чужим: пробуем другой (раздел 10.4).
      if (code === '23505' && constraint === 'bookings_reference_key' && attempt < REFERENCE_ATTEMPTS) continue;
      throw err;
    }
  }
}
