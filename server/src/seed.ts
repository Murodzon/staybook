import bcrypt from 'bcrypt';
import type pg from 'pg';
import { newReference } from './reference.js';
import { BOOKINGS, HOTELS, USERS } from './seed-data.js';

// Заполняет только пустую базу и ничего не удаляет, поэтому повторный запуск безопасен.
// Вызывать внутри транзакции. Возвращает false, если данные уже есть.
export async function seed(client: pg.PoolClient, password: string, today: string): Promise<boolean> {
  // Не даёт двум одновременным запускам заполнить базу дважды.
  await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
  const { rows } = await client.query(
    'SELECT EXISTS (SELECT 1 FROM users) OR EXISTS (SELECT 1 FROM hotels) AS filled',
  );
  if (rows[0].filled) return false;

  const insert = async (sql: string, values: unknown[]) =>
    (await client.query<{ id: string }>(`${sql} RETURNING id`, values)).rows[0].id;

  const passwordHash = await bcrypt.hash(password, 12);
  const userIds = new Map<string, string>();
  for (const user of USERS) {
    userIds.set(
      user.email,
      await insert('INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4)', [
        user.fullName,
        user.email,
        passwordHash,
        user.role,
      ]),
    );
  }

  const roomsByKey = new Map<string, { id: string; price: number }>();
  for (const hotel of HOTELS) {
    const hotelId = await insert(
      `INSERT INTO hotels (name, name_ky, name_en, address, address_ky, address_en,
         short_description, short_description_ky, short_description_en,
         description, description_ky, description_en, city, amenities)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      [...hotel.name, ...hotel.address, ...hotel.shortDescription, ...hotel.description, hotel.city, hotel.amenities],
    );
    if (hotel.manager) {
      await client.query('INSERT INTO hotel_managers (hotel_id, user_id) VALUES ($1, $2)', [
        hotelId,
        userIds.get(hotel.manager),
      ]);
    }
    for (const [number, type, capacity, price] of hotel.rooms) {
      const id = await insert(
        'INSERT INTO rooms (hotel_id, number, room_type, capacity, price_per_night) VALUES ($1, $2, $3, $4, $5)',
        [hotelId, number, type, capacity, price],
      );
      roomsByKey.set(`${hotel.city} ${number}`, { id, price });
    }
  }

  // Прошедшие брони можно создать только прямым SQL: через API это запрещено (BR-2).
  for (const booking of BOOKINGS) {
    const room = roomsByKey.get(booking.room.join(' '))!;
    await client.query(
      `INSERT INTO bookings (reference, guest_id, room_id, check_in, check_out, guests,
         price_per_night, status, created_at, cancelled_at)
       VALUES ($1, $2, $3, $4::date + $5::int, $4::date + $6::int, $7, $8, $9,
         LEAST(now(), ($4::date + $5::int - 7)::timestamptz),
         CASE WHEN $9::booking_status = 'cancelled' THEN now() END)`,
      [newReference(), userIds.get(booking.guest), room.id, today, booking.from, booking.to, booking.guests, room.price, booking.status],
    );
  }
  return true;
}
