// Проверки схемы на настоящем PostgreSQL. Работают только с отдельной базой staybook_test:
// перед тестами она пересоздаётся.
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcrypt';
import { runner } from 'node-pg-migrate';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newReference } from '../src/reference.js';
import { seed } from '../src/seed.js';

const TEST_DB = 'staybook_test';
const adminUrl = new URL(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5436/staybook');
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${TEST_DB}`;

const PASSWORD = 'test-only-password';
const TODAY = '2030-06-15';
let pool: pg.Pool;

const inTransaction = async <T>(fn: (client: pg.PoolClient) => Promise<T>) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
};

beforeAll(async () => {
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${TEST_DB}`);
  await admin.end();

  await runner({
    databaseUrl: testUrl.href,
    dir: fileURLToPath(new URL('../migrations', import.meta.url)),
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => {},
  });
  pool = new pg.Pool({ connectionString: testUrl.href });
}, 60_000);

afterAll(() => pool?.end());

// Бронь номера 101 отеля «Ала-Тоо» на даты, где в тестовых данных пусто.
const book = (checkIn: string, checkOut: string, status = 'confirmed') =>
  pool.query(
    `INSERT INTO bookings (reference, guest_id, room_id, check_in, check_out, guests, price_per_night, status)
     SELECT $1, u.id, r.id, $2, $3, 2, r.price_per_night, $4
     FROM users u, rooms r JOIN hotels h ON h.id = r.hotel_id
     WHERE u.email = 'guest@staybook.test' AND h.city = 'Бишкек' AND r.number = '101'
     RETURNING nights, total_price`,
    [newReference(), checkIn, checkOut, status],
  );

const count = async (table: string) => (await pool.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

describe('миграция и тестовые данные', () => {
  it('создаёт семь таблиц', async () => {
    const { rows } = await pool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name <> 'pgmigrations' ORDER BY 1`,
    );
    expect(rows.map((row) => row.table_name)).toEqual([
      'bookings', 'hotel_managers', 'hotels', 'reviews', 'room_closures', 'rooms', 'users',
    ]);
  });

  it('seed заполняет пустую базу один раз', async () => {
    expect(await inTransaction((client) => seed(client, PASSWORD, TODAY))).toBe(true);
    expect(await inTransaction((client) => seed(client, PASSWORD, TODAY))).toBe(false);
    expect([await count('users'), await count('hotels'), await count('rooms'), await count('bookings')]).toEqual([4, 3, 7, 5]);
  });

  it('хранит пароль только в виде хэша', async () => {
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = 'guest@staybook.test'");
    expect(rows[0].password_hash).not.toContain(PASSWORD);
    expect(await bcrypt.compare(PASSWORD, rows[0].password_hash)).toBe(true);
  });

  it('делает брони: прошедшую, текущую, две предстоящие и отменённую', async () => {
    const { rows } = await pool.query(
      `SELECT CASE WHEN status = 'cancelled' THEN 'cancelled'
                   WHEN check_out <= $1::date THEN 'past'
                   WHEN check_in > $1::date THEN 'upcoming'
                   ELSE 'current' END AS phase, count(*)::int AS n
       FROM bookings GROUP BY 1 ORDER BY 1`,
      [TODAY],
    );
    expect(rows).toEqual([
      { phase: 'cancelled', n: 1 },
      { phase: 'current', n: 1 },
      { phase: 'past', n: 1 },
      { phase: 'upcoming', n: 2 },
    ]);
  });

  it('отдаёт текст на трёх языках, а без перевода — русский', async () => {
    const { rows } = await pool.query("SELECT name, name_ky, name_en FROM hotels WHERE city = 'Чолпон-Ата'");
    expect(rows[0]).toEqual({ name: 'Иссык-Куль Резорт', name_ky: 'Ысык-Көл Резорт', name_en: 'Issyk-Kul Resort' });

    await pool.query("INSERT INTO hotels (name, city, address, short_description) VALUES ('Нарын', 'Нарын', 'ул. 1', 'Только по-русски')");
    const fallback = await pool.query("SELECT COALESCE(name_en, name) AS name FROM hotels WHERE city = 'Нарын'");
    expect(fallback.rows[0].name).toBe('Нарын');
  });

  it('проверяет длину перевода так же, как русского текста', async () => {
    await expect(pool.query("UPDATE hotels SET short_description_ky = repeat('а', 201)")).rejects.toMatchObject({ code: '23514' });
  });
});

describe('правила, которые гарантирует база', () => {
  it('сама считает ночи и итог', async () => {
    const { rows } = await book('2031-06-01', '2031-06-05');
    expect(rows[0]).toEqual({ nights: 4, total_price: 14000 });
  });

  it('не даёт забронировать пересекающиеся ночи', async () => {
    await expect(book('2031-06-04', '2031-06-06')).rejects.toMatchObject({ code: '23P01', constraint: 'bookings_no_overlap' });
  });

  it('разрешает заезд в день выезда предыдущего гостя', async () => {
    await expect(book('2031-06-05', '2031-06-08')).resolves.toBeDefined();
  });

  it('отменённая бронь не занимает номер', async () => {
    await book('2031-07-01', '2031-07-05', 'cancelled');
    await expect(book('2031-07-01', '2031-07-05')).resolves.toBeDefined();
  });

  it('из 20 одновременных броней на одни ночи проходит одна', async () => {
    const results = await Promise.allSettled(Array.from({ length: 20 }, () => book('2031-08-01', '2031-08-03')));
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  }, 30_000);

  it('не принимает выезд раньше заезда', async () => {
    await expect(book('2031-09-05', '2031-09-05')).rejects.toThrow();
  });

  it('не даёт пересечь два закрытия одного номера', async () => {
    const close = (period: string) =>
      pool.query(
        `INSERT INTO room_closures (room_id, period, created_by)
         SELECT (SELECT min(id) FROM rooms), $1::daterange, (SELECT min(id) FROM users)`,
        [period],
      );
    await close('[2031-10-01,2031-10-05)');
    await expect(close('[2031-10-04,2031-10-08)')).rejects.toMatchObject({ constraint: 'room_closures_no_overlap' });
  });

  it('разрешает только один отзыв на бронь', async () => {
    const review = () => pool.query('INSERT INTO reviews (booking_id, rating) SELECT min(id), 5 FROM bookings');
    await review();
    await expect(review()).rejects.toMatchObject({ constraint: 'reviews_booking_id_key' });
  });
});
