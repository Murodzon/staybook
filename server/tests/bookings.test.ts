// API бронирования на настоящем PostgreSQL (база staybook_test_bookings) с тестовыми данными из seed.
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { addDays, todayInAppTz } from '../src/lib/dates.js';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_bookings');
process.env.LOG_LEVEL = 'silent';
const { app } = await import('../src/app.js');
const { pool, withTransaction } = await import('../src/db.js');
const { seed } = await import('../src/seed.js');
const { createToken } = await import('../src/modules/auth/auth.service.js');

const today = todayInAppTz('Asia/Bishkek');
await withTransaction((client) => seed(client, 'test-only-password', today));
afterAll(() => pool.end());

const at = (days: number) => addDays(today, days);
const sql = (text: string, values: unknown[] = []) => pool.query(text, values);

const userByEmail = async (email: string) => {
  const { rows } = await sql('SELECT id, role FROM users WHERE email = $1', [email]);
  return rows[0] as { id: number; role: 'guest' | 'manager' };
};
const cookieFor = (user: { id: number; role: 'guest' | 'manager' }) => `token=${createToken(user)}`;
const anna = await userByEmail('guest@staybook.test');
const boris = await userByEmail('guest2@staybook.test');
const manager = await userByEmail('manager@staybook.test');

const roomId = async (city: string, number: string) =>
  (await sql('SELECT r.id FROM rooms r JOIN hotels h ON h.id = r.hotel_id WHERE h.city = $1 AND r.number = $2', [city, number]))
    .rows[0].id as number;
const ROOM_101 = await roomId('Бишкек', '101'); // 3500 за ночь, 2 гостя
const ROOM_102 = await roomId('Бишкек', '102');
const ROOM_201 = await roomId('Бишкек', '201'); // отменённая бронь на +14…+17

const book = (user: { id: number; role: 'guest' | 'manager' } | null, body: object) => {
  const req = request(app).post('/api/bookings');
  return (user ? req.set('Cookie', cookieFor(user)) : req).send(body);
};
const order = (room: number, from: number, to: number, extra: object = {}) => ({
  roomId: room, checkIn: at(from), checkOut: at(to), guests: 2, ...extra,
});
const confirmedCount = async (room: number, from: number, to: number) =>
  Number(
    (await sql(
      `SELECT count(*) FROM bookings WHERE room_id = $1 AND status = 'confirmed' AND stay && daterange($2::date, $3::date, '[)')`,
      [room, at(from), at(to)],
    )).rows[0].count,
  );

describe('POST /api/bookings — успешная бронь', () => {
  it('создаёт бронь, считает итог на сервере и отдаёт её описание', async () => {
    const res = await book(anna, order(ROOM_101, 100, 104, { expectedTotal: 14000 }));
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status: 'confirmed', phase: 'upcoming',
      hotel: { name: 'Ала-Тоо', city: 'Бишкек' },
      room: { id: ROOM_101, number: '101' },
      checkIn: at(100), checkOut: at(104), nights: 4, guests: 2,
      pricePerNight: 3500, totalPrice: 14000, currency: 'KGS', canCancel: true,
    });
    expect(res.body.reference).toMatch(/^SB-[A-HJ-NP-Z2-9]{6}$/);
  });

  it('гость берётся из токена, а не из тела запроса', async () => {
    const res = await book(boris, order(ROOM_102, 100, 102, { guestId: anna.id }));
    expect(res.status).toBe(201);
    const { rows } = await sql('SELECT guest_id FROM bookings WHERE id = $1', [res.body.id]);
    expect(rows[0].guest_id).toBe(boris.id);
  });

  it('цена в брони — снимок: смена цены номера её не меняет', async () => {
    const res = await book(anna, order(ROOM_102, 110, 112));
    expect(res.body.totalPrice).toBe(res.body.pricePerNight * 2);
    const before = res.body.pricePerNight;
    await sql('UPDATE rooms SET price_per_night = price_per_night + 500 WHERE id = $1', [ROOM_102]);
    const { rows } = await sql('SELECT price_per_night, total_price FROM bookings WHERE id = $1', [res.body.id]);
    expect(rows[0]).toEqual({ price_per_night: before, total_price: before * 2 });
    await sql('UPDATE rooms SET price_per_night = price_per_night - 500 WHERE id = $1', [ROOM_102]);
  });

  it('expectedTotal необязателен', async () => {
    expect((await book(anna, order(ROOM_102, 120, 121))).status).toBe(201);
  });

  it('язык ответа: название отеля на выбранном языке', async () => {
    const { rows } = await sql('SELECT name_en FROM hotels WHERE id = 1');
    const res = await request(app)
      .post('/api/bookings')
      .query({ lang: 'en' })
      .set('Cookie', cookieFor(anna))
      .send(order(ROOM_102, 125, 126));
    expect(res.status).toBe(201);
    expect(res.body.hotel.name).toBe(rows[0].name_en ?? 'Ала-Тоо');
  });
});

describe('POST /api/bookings — доступ и проверка данных', () => {
  it('без входа — 401, менеджеру нельзя — 403', async () => {
    expect((await book(null, order(ROOM_101, 140, 142))).body.code).toBe('UNAUTHORIZED');
    const res = await book(manager, order(ROOM_101, 140, 142));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it.each([
    ['нет номера', { roomId: undefined }],
    ['гостей 0', { guests: 0 }],
    ['гостей дробное число', { guests: 1.5 }],
    ['неверная дата', { checkIn: '2030-13-45' }],
    ['номер строкой', { roomId: '1' }],
    ['отрицательный итог', { expectedTotal: -1 }],
  ])('%s — 400 VALIDATION_FAILED', async (_name, patch) => {
    const res = await book(anna, { ...order(ROOM_101, 140, 142), ...patch });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it.each([
    ['заезд в прошлом', order(ROOM_101, -1, 2)],
    ['выезд не позже заезда', order(ROOM_101, 140, 140)],
    ['больше 30 ночей', order(ROOM_101, 140, 171)],
    ['заезд дальше чем через год', order(ROOM_101, 400, 402)],
  ])('%s — 400 DATES_INVALID', async (_name, body) => {
    const res = await book(anna, body);
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('DATES_INVALID');
  });

  it('несуществующий и отключённый номер — 404', async () => {
    expect((await book(anna, order(999_999, 140, 142))).body.code).toBe('NOT_FOUND');
    await sql('UPDATE rooms SET is_active = false WHERE id = $1', [ROOM_102]);
    const res = await book(anna, order(ROOM_102, 140, 142));
    await sql('UPDATE rooms SET is_active = true WHERE id = $1', [ROOM_102]);
    expect(res.status).toBe(404);
  });

  it('гостей больше вместимости — GUESTS_OVER_CAPACITY', async () => {
    const res = await book(anna, order(ROOM_101, 140, 142, { guests: 3 }));
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('GUESTS_OVER_CAPACITY');
  });

  it('цена изменилась — 409 QUOTE_CHANGED с новым итогом, брони нет', async () => {
    const res = await book(anna, order(ROOM_101, 140, 142, { expectedTotal: 1 }));
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'QUOTE_CHANGED', newTotal: 7000 });
    expect(await confirmedCount(ROOM_101, 140, 142)).toBe(0);
  });
});

describe('POST /api/bookings — занятость номера', () => {
  it('пересекающиеся ночи — 409 ROOM_NOT_AVAILABLE', async () => {
    expect((await book(anna, order(ROOM_101, 150, 154))).status).toBe(201);
    for (const [from, to] of [[150, 154], [152, 156], [148, 151], [151, 153], [147, 160]]) {
      const res = await book(boris, order(ROOM_101, from, to));
      expect(res.status, `${from}…${to}`).toBe(409);
      expect(res.body.code).toBe('ROOM_NOT_AVAILABLE');
    }
  });

  it('стык дат разрешён: выезд одного в день заезда другого', async () => {
    expect((await book(boris, order(ROOM_101, 154, 156))).status).toBe(201);
    expect((await book(boris, order(ROOM_101, 148, 150))).status).toBe(201);
  });

  it('отменённая бронь номер не занимает', async () => {
    // В seed у номера 201 отменённая бронь на +14…+17 (4 гостя).
    const res = await book(boris, order(ROOM_201, 14, 17, { guests: 4 }));
    expect(res.status).toBe(201);
  });

  it('закрытие номера на ремонт — ROOM_NOT_AVAILABLE', async () => {
    await sql(`INSERT INTO room_closures (room_id, period, reason, created_by) VALUES ($1, daterange($2::date, $3::date, '[)'), 'Ремонт', $4)`, [
      ROOM_101, at(200), at(203), manager.id,
    ]);
    const res = await book(anna, order(ROOM_101, 201, 205));
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROOM_NOT_AVAILABLE');
    expect((await book(anna, order(ROOM_101, 203, 205))).status).toBe(201); // после закрытия — можно
  });
});

describe('POST /api/bookings — одновременные запросы (раздел 14.6)', () => {
  it('из 20 одновременных броней одного номера на одни ночи подтверждается ровно одна', async () => {
    const guests: { id: number; role: 'guest' }[] = [];
    for (let i = 0; i < 20; i++) {
      const { rows } = await sql(
        `INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, 'не-пароль') RETURNING id`,
        [`Гость ${i}`, `race${i}@example.com`],
      );
      guests.push({ id: rows[0].id, role: 'guest' });
    }
    const results = await Promise.all(guests.map((guest) => book(guest, order(ROOM_102, 300, 304))));
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    const rejected = results.filter((res) => res.status === 409);
    expect(rejected).toHaveLength(19);
    expect(rejected.every((res) => res.body.code === 'ROOM_NOT_AVAILABLE')).toBe(true);
    expect(await confirmedCount(ROOM_102, 300, 304)).toBe(1);
  });

  it('двойное нажатие: два одинаковых запроса одного гостя дают одну бронь', async () => {
    const results = await Promise.all([1, 2, 3].map(() => book(anna, order(ROOM_102, 320, 322))));
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    expect(results.filter((res) => res.body.code === 'ROOM_NOT_AVAILABLE')).toHaveLength(2);
  });

  it('одновременные брони на разные ночи одного номера проходят все', async () => {
    const results = await Promise.all([0, 2, 4, 6].map((shift) => book(boris, order(ROOM_102, 340 + shift, 342 + shift))));
    expect(results.map((res) => res.status)).toEqual([201, 201, 201, 201]);
  });
});
