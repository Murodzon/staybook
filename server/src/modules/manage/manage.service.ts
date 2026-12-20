// Кабинет менеджера (разделы 4.3, 10.8, 10.9). Каждый запрос ограничен отелями этого менеджера:
// чужой отель, номер или закрытие неотличимы от несуществующих (404).
import type pg from 'pg';
import type { z } from 'zod';
import { config } from '../../config.js';
import { pool, withTransaction } from '../../db.js';
import { todayInAppTz } from '../../lib/dates.js';
import { AppError } from '../../lib/errors.js';
import type {
  bookingsQuery, closureBody, createHotelBody, createRoomBody, updateHotelBody, updateRoomBody,
} from './manage.schemas.js';

type Row = Record<string, any>;
type Db = pg.Pool | pg.PoolClient;

// Поле запроса → столбец. Имена столбцов берутся только из этих списков, значения — параметрами.
const HOTEL_COLUMNS = {
  name: 'name', nameKy: 'name_ky', nameEn: 'name_en', city: 'city',
  address: 'address', addressKy: 'address_ky', addressEn: 'address_en',
  shortDescription: 'short_description', shortDescriptionKy: 'short_description_ky', shortDescriptionEn: 'short_description_en',
  description: 'description', descriptionKy: 'description_ky', descriptionEn: 'description_en',
  amenities: 'amenities', isPublished: 'is_published',
  phone: 'phone', whatsapp: 'whatsapp', telegram: 'telegram',
} as const;
const ROOM_COLUMNS = {
  number: 'number', roomType: 'room_type', capacity: 'capacity',
  pricePerNight: 'price_per_night', description: 'description', isActive: 'is_active',
} as const;

const entries = (columns: Record<string, string>, input: object) =>
  Object.entries(input)
    .filter(([key, value]) => key in columns && value !== undefined)
    .map(([key, value]) => [columns[key], value] as const);

const insertSql = (table: string, fields: readonly (readonly [string, unknown])[]) => ({
  text: `INSERT INTO ${table} (${fields.map(([column]) => column).join(', ')})
         VALUES (${fields.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
  values: fields.map(([, value]) => value),
});

const updateSql = (table: string, id: number, fields: readonly (readonly [string, unknown])[]) => ({
  text: `UPDATE ${table} SET ${fields.map(([column], i) => `${column} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`,
  values: [id, ...fields.map(([, value]) => value)],
});

const toHotel = (row: Row) => ({
  id: row.id,
  ...Object.fromEntries(Object.entries(HOTEL_COLUMNS).map(([key, column]) => [key, row[column] ?? ''])),
});

const toRoom = (row: Row) => ({
  id: row.id,
  hotelId: row.hotel_id,
  ...Object.fromEntries(Object.entries(ROOM_COLUMNS).map(([key, column]) => [key, row[column] ?? ''])),
});

async function ownHotel(db: Db, managerId: number, hotelId: number) {
  const { rows } = await db.query(
    'SELECT h.* FROM hotels h JOIN hotel_managers m ON m.hotel_id = h.id WHERE h.id = $1 AND m.user_id = $2',
    [hotelId, managerId],
  );
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0] as Row;
}

// lock: строка номера FOR UPDATE — брони этого номера подождут конца изменения (раздел 14.3).
async function ownRoom(db: Db, managerId: number, roomId: number, lock = false) {
  const { rows } = await db.query(
    `SELECT r.* FROM rooms r JOIN hotel_managers m ON m.hotel_id = r.hotel_id
      WHERE r.id = $1 AND m.user_id = $2 ${lock ? 'FOR UPDATE OF r' : ''}`,
    [roomId, managerId],
  );
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0] as Row;
}

export async function myHotels(managerId: number) {
  const { rows } = await pool.query(
    'SELECT h.* FROM hotels h JOIN hotel_managers m ON m.hotel_id = h.id WHERE m.user_id = $1 ORDER BY h.id',
    [managerId],
  );
  return rows.map(toHotel);
}

export async function createHotel(managerId: number, input: z.infer<typeof createHotelBody>) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(insertSql('hotels', entries(HOTEL_COLUMNS, input)));
    await client.query('INSERT INTO hotel_managers (hotel_id, user_id) VALUES ($1, $2)', [rows[0].id, managerId]);
    return toHotel(rows[0]);
  });
}

export async function updateHotel(managerId: number, hotelId: number, input: z.infer<typeof updateHotelBody>) {
  const current = await ownHotel(pool, managerId, hotelId);
  const fields = entries(HOTEL_COLUMNS, input);
  if (!fields.length) return toHotel(current);
  return toHotel((await pool.query(updateSql('hotels', hotelId, fields))).rows[0]);
}

export async function hotelRooms(managerId: number, hotelId: number) {
  await ownHotel(pool, managerId, hotelId);
  const { rows } = await pool.query('SELECT * FROM rooms WHERE hotel_id = $1 ORDER BY number', [hotelId]);
  return rows.map(toRoom);
}

export const getRoom = async (managerId: number, roomId: number) => toRoom(await ownRoom(pool, managerId, roomId));

const roomNumberTaken = (err: unknown) => {
  const { code, constraint } = err as { code?: string; constraint?: string };
  return code === '23505' && constraint === 'rooms_hotel_number_key';
};

export async function createRoom(managerId: number, hotelId: number, input: z.infer<typeof createRoomBody>) {
  await ownHotel(pool, managerId, hotelId);
  try {
    const { rows } = await pool.query(insertSql('rooms', [['hotel_id', hotelId], ...entries(ROOM_COLUMNS, input)]));
    return toRoom(rows[0]);
  } catch (err) {
    if (roomNumberTaken(err)) throw new AppError('ROOM_NUMBER_TAKEN');
    throw err;
  }
}

const references = (rows: Row[]) => ({ bookings: rows.map((row) => row.reference as string) });

// Менеджер не может «тихо» сломать подтверждённую бронь (раздел 10.8). Новая цена действует только на новые брони.
export async function updateRoom(managerId: number, roomId: number, input: z.infer<typeof updateRoomBody>) {
  const today = todayInAppTz(config.timezone);
  return withTransaction(async (client) => {
    const room = await ownRoom(client, managerId, roomId, true);
    const deactivate = input.isActive === false;
    const capacity = input.capacity ?? room.capacity;
    if (deactivate || capacity < room.capacity) {
      const { rows } = await client.query(
        `SELECT reference FROM bookings
          WHERE room_id = $1 AND status = 'confirmed' AND check_out > $2::date AND ($3::boolean OR guests > $4::int)
          ORDER BY check_in`,
        [roomId, today, deactivate, capacity],
      );
      if (rows.length) throw new AppError('ROOM_HAS_BOOKINGS', references(rows));
    }
    const fields = entries(ROOM_COLUMNS, input);
    if (!fields.length) return toRoom(room);
    return toRoom((await client.query(updateSql('rooms', roomId, fields))).rows[0]);
  });
}

const CLOSURE = `id, room_id, to_char(lower(period), 'YYYY-MM-DD') AS from, to_char(upper(period), 'YYYY-MM-DD') AS to, reason`;
const toClosure = (row: Row) => ({ id: row.id, roomId: row.room_id, from: row.from, to: row.to, reason: row.reason ?? '' });

export async function closures(managerId: number, roomId: number) {
  await ownRoom(pool, managerId, roomId);
  const { rows } = await pool.query(`SELECT ${CLOSURE} FROM room_closures WHERE room_id = $1 ORDER BY lower(period)`, [roomId]);
  return rows.map(toClosure);
}

export async function addClosure(managerId: number, roomId: number, input: z.infer<typeof closureBody>) {
  const today = todayInAppTz(config.timezone);
  try {
    return await withTransaction(async (client) => {
      await ownRoom(client, managerId, roomId, true);
      if (input.from < today || input.to <= input.from) throw new AppError('DATES_INVALID');
      const conflicts = await client.query(
        `SELECT reference FROM bookings
          WHERE room_id = $1 AND status = 'confirmed' AND stay && daterange($2::date, $3::date, '[)') ORDER BY check_in`,
        [roomId, input.from, input.to],
      );
      if (conflicts.rows.length) throw new AppError('ROOM_HAS_BOOKINGS', references(conflicts.rows));
      const { rows } = await client.query(
        `INSERT INTO room_closures (room_id, period, reason, created_by)
         VALUES ($1, daterange($2::date, $3::date, '[)'), $4, $5) RETURNING ${CLOSURE}`,
        [roomId, input.from, input.to, input.reason || null, managerId],
      );
      return toClosure(rows[0]);
    });
  } catch (err) {
    if ((err as { constraint?: string }).constraint === 'room_closures_no_overlap') throw new AppError('CLOSURE_OVERLAP');
    throw err;
  }
}

export async function removeClosure(managerId: number, closureId: number) {
  const { rowCount } = await pool.query(
    `DELETE FROM room_closures c USING rooms r, hotel_managers m
      WHERE c.id = $1 AND r.id = c.room_id AND m.hotel_id = r.hotel_id AND m.user_id = $2`,
    [closureId, managerId],
  );
  if (!rowCount) throw new AppError('NOT_FOUND');
}

export async function hotelBookings(managerId: number, hotelId: number, query: z.infer<typeof bookingsQuery>) {
  await ownHotel(pool, managerId, hotelId);
  // % и _ в поиске — обычные знаки, а не шаблон.
  const like = query.q ? `%${query.q.replace(/[\\%_]/g, '\\$&')}%` : null;
  const { rows } = await pool.query(
    `SELECT b.id, b.reference, b.status, b.guests, b.total_price, r.id AS room_id, r.number AS room_number,
            to_char(b.check_in, 'YYYY-MM-DD') AS check_in, to_char(b.check_out, 'YYYY-MM-DD') AS check_out,
            u.full_name, u.email, count(*) OVER () AS total
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       JOIN users u ON u.id = b.guest_id
      WHERE r.hotel_id = $1
        AND ($2::text IS NULL OR b.status::text = $2)
        AND ($3::bigint IS NULL OR r.id = $3)
        AND ($4::date IS NULL OR b.check_in >= $4)
        AND ($5::date IS NULL OR b.check_in <= $5)
        AND ($6::text IS NULL OR b.reference ILIKE $6 OR u.full_name ILIKE $6 OR u.email ILIKE $6)
      ORDER BY b.check_in DESC, b.id DESC
      LIMIT $7 OFFSET $8`,
    [
      hotelId, query.status ?? null, query.roomId ?? null, query.checkInFrom ?? null, query.checkInTo ?? null,
      like, query.pageSize, (query.page - 1) * query.pageSize,
    ],
  );
  return {
    items: rows.map((row) => ({
      id: row.id, reference: row.reference, status: row.status, guests: row.guests, totalPrice: row.total_price,
      roomId: row.room_id, roomNumber: row.room_number, checkIn: row.check_in, checkOut: row.check_out,
      guestName: row.full_name, guestEmail: row.email,
    })),
    total: rows[0]?.total ?? 0,
    page: query.page,
    pageSize: query.pageSize,
  };
}
