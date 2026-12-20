import { config } from '../../config.js';
import { pool } from '../../db.js';
import { assertStay, nightsBetween, todayInAppTz } from '../../lib/dates.js';
import { AppError } from '../../lib/errors.js';
import type { Lang } from './catalog.schemas.js';
import * as SQL from './catalog.sql.js';

type Stay = { checkIn: string; checkOut: string; guests: number };
type Row = Record<string, any>;

const CURRENCY = 'KGS';

const checkStay = ({ checkIn, checkOut }: Stay) => assertStay(checkIn, checkOut, todayInAppTz(config.timezone));

const toRating = (row: Row) => ({ avgRating: row.avg_rating ?? null, reviewsCount: row.reviews_count ?? 0 });

const toRoom = (row: Row) => ({
  id: row.id,
  number: row.number,
  roomType: row.room_type,
  capacity: row.capacity,
  description: row.description ?? '',
  pricePerNight: row.price_per_night,
  currency: CURRENCY,
});

const toReview = (row: Row) => ({
  id: row.id,
  rating: row.rating,
  comment: row.comment ?? '',
  author: row.author,
  createdAt: row.created_at,
});

export async function searchHotels(query: Stay & { city: string; sort: 'price' | 'rating'; amenities: string[]; lang: Lang }) {
  checkStay(query);
  const { rows } = await pool.query(SQL.SEARCH, [
    query.city, query.checkIn, query.checkOut, query.guests, query.lang, query.sort, query.amenities,
  ]);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    shortDescription: row.short_description,
    fromPrice: row.from_price,
    currency: CURRENCY,
    ...toRating(row),
  }));
}

async function findHotelRow(hotelId: number, lang: Lang) {
  const { rows } = await pool.query(SQL.HOTEL, [hotelId, lang]);
  if (!rows[0]) throw new AppError('NOT_FOUND');
  return rows[0];
}

export async function getHotel(hotelId: number, lang: Lang) {
  const hotel = await findHotelRow(hotelId, lang);
  const [rooms, reviews] = await Promise.all([
    pool.query(SQL.HOTEL_ROOMS, [hotelId, lang]),
    pool.query(SQL.REVIEWS, [hotelId, 5, 0]),
  ]);
  return {
    id: hotel.id,
    name: hotel.name,
    city: hotel.city,
    address: hotel.address,
    description: hotel.description ?? '',
    amenities: hotel.amenities,
    phone: hotel.phone ?? '',
    whatsapp: hotel.whatsapp ?? '',
    telegram: hotel.telegram ?? '',
    ...toRating(hotel),
    reviews: reviews.rows.map(toReview),
    rooms: rooms.rows.map(toRoom),
  };
}

// Номера отеля на даты; без includeUnavailable — только свободные и вмещающие всех гостей.
export async function getRoomsForStay(hotelId: number, query: Stay & { lang: Lang; includeUnavailable: boolean }) {
  checkStay(query);
  await findHotelRow(hotelId, query.lang);
  const nights = nightsBetween(query.checkIn, query.checkOut);
  const { rows } = await pool.query(SQL.ROOMS_FOR_STAY, [
    hotelId, query.checkIn, query.checkOut, query.guests, query.lang,
  ]);
  return rows
    .filter((row) => query.includeUnavailable || row.unavailable_reason === null)
    .map((row) => ({
      ...toRoom(row),
      nights,
      totalPrice: nights * row.price_per_night,
      available: row.unavailable_reason === null,
      unavailableReason: row.unavailable_reason,
    }));
}

// Расчёт до подтверждения (раздел 9.4): ночи, цена за ночь, итог и доступность.
export async function quote(roomId: number, query: Stay & { lang: Lang }) {
  checkStay(query);
  const { rows } = await pool.query(SQL.QUOTE, [roomId, query.checkIn, query.checkOut, query.guests, query.lang]);
  const row = rows[0];
  if (!row) throw new AppError('NOT_FOUND');
  const nights = nightsBetween(query.checkIn, query.checkOut);
  return {
    roomId: row.id,
    hotelId: row.hotel_id,
    hotelName: row.hotel_name,
    city: row.city,
    roomNumber: row.number,
    roomType: row.room_type,
    checkIn: query.checkIn,
    checkOut: query.checkOut,
    guests: query.guests,
    nights,
    pricePerNight: row.price_per_night,
    totalPrice: nights * row.price_per_night,
    currency: CURRENCY,
    available: row.unavailable_reason === null,
    unavailableReason: row.unavailable_reason,
  };
}

export async function getReviews(hotelId: number, page: number, pageSize: number) {
  const hotel = await findHotelRow(hotelId, 'ru');
  const { rows } = await pool.query(SQL.REVIEWS, [hotelId, pageSize, (page - 1) * pageSize]);
  return { items: rows.map(toReview), total: hotel.reviews_count, page, pageSize };
}
