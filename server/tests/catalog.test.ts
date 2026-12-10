// API каталога на настоящем PostgreSQL (база staybook_test_catalog) с тестовыми данными из seed.
import pg from 'pg';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { addDays, todayInAppTz } from '../src/lib/dates.js';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_catalog');
process.env.LOG_LEVEL = 'silent';
const { app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
const { withTransaction } = await import('../src/db.js');
const { seed } = await import('../src/seed.js');

// Брони seed считаются от «сегодня»: номер 101 «Ала-Тоо» занят на +30…+34, 201 отменён на +14…+17.
const today = todayInAppTz('Asia/Bishkek');
await withTransaction((client) => seed(client, 'test-only-password', today));
afterAll(() => pool.end());

const at = (days: number) => addDays(today, days);
const stay = (from: number, to: number, guests = 2) => ({ checkIn: at(from), checkOut: at(to), guests });
const search = (query: Record<string, unknown>) => request(app).get('/api/hotels').query(query);
const sql = (text: string, values: unknown[] = []) => pool.query(text, values);
const roomId = async (city: string, number: string) =>
  (await sql('SELECT r.id FROM rooms r JOIN hotels h ON h.id = r.hotel_id WHERE h.city = $1 AND r.number = $2', [city, number]))
    .rows[0].id as number;
const ALA_TOO = 1;
const freeNumbers = async (from: number, to: number, guests = 2) =>
  (await request(app).get(`/api/hotels/${ALA_TOO}/rooms`).query(stay(from, to, guests))).body.items.map(
    (room: { number: string }) => room.number,
  );

describe('GET /api/hotels — поиск', () => {
  it('находит отель по городу без учёта регистра и считает цену «от»', async () => {
    const res = await search({ city: 'бишкек', ...stay(60, 64) });
    expect(res.status).toBe(200);
    expect(res.body.items).toEqual([
      {
        id: ALA_TOO, name: 'Ала-Тоо', city: 'Бишкек', shortDescription: 'Отель рядом с площадью Ала-Тоо',
        fromPrice: 3500, currency: 'KGS', avgRating: null, reviewsCount: 0,
      },
    ]);
  });

  it('цена «от» учитывает только номера, вмещающие всех гостей', async () => {
    expect((await search({ city: 'Бишкек', ...stay(60, 64, 3) })).body.items[0].fromPrice).toBe(7200);
    expect((await search({ city: 'Бишкек', ...stay(60, 64, 5) })).body.items).toEqual([]);
  });

  it('отдаёт тексты на выбранном языке', async () => {
    const [en] = (await search({ city: 'Бишкек', ...stay(60, 64), lang: 'en' })).body.items;
    const [ky] = (await search({ city: 'Чолпон-Ата', ...stay(60, 64), lang: 'ky' })).body.items;
    expect([en.name, en.shortDescription, ky.name]).toEqual(['Ala-Too', 'A hotel next to Ala-Too Square', 'Ысык-Көл Резорт']);
  });

  it('без перевода показывает русский текст', async () => {
    await sql("UPDATE hotels SET name_en = NULL WHERE city = 'Ош'");
    expect((await search({ city: 'Ош', ...stay(60, 64), lang: 'en' })).body.items[0].name).toBe('Ош Плаза');
  });

  it('скрывает отель, где все подходящие номера заняты (BR-6)', async () => {
    const osh = await roomId('Ош', '204');
    // На +45…+47 гостю на 3 человек подходит только номер 204, а он занят.
    expect((await search({ city: 'Ош', ...stay(45, 47, 3) })).body.items).toEqual([]);
    expect((await search({ city: 'Ош', ...stay(47, 49, 3) })).body.items.map((h: { id: number }) => h.id)).toHaveLength(1);
    expect(osh).toBeGreaterThan(0);
  });

  it('фильтр по удобствам оставляет отели, где есть все выбранные', async () => {
    const found = async (city: string, amenities: string) =>
      (await search({ city, ...stay(60, 64), amenities })).body.items.length;
    // У «Ош Плаза» есть wifi и завтрак, парковки нет.
    expect(await found('Ош', 'wifi,breakfast')).toBe(1);
    expect(await found('Ош', 'parking')).toBe(0);
    expect(await found('Ош', 'wifi,parking')).toBe(0);
    expect(await found('Бишкек', 'wifi,parking,breakfast')).toBe(1);
    expect(await found('Ош', '')).toBe(1);
  });

  it('неизвестное удобство — ошибка проверки', async () => {
    const res = await search({ city: 'Ош', ...stay(60, 64), amenities: 'pool' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
  });

  it('скрытый отель не ищется и не открывается', async () => {
    await sql("UPDATE hotels SET is_published = false WHERE city = 'Чолпон-Ата'");
    const hidden = (await sql("SELECT id FROM hotels WHERE city = 'Чолпон-Ата'")).rows[0].id;
    expect((await search({ city: 'Чолпон-Ата', ...stay(60, 64) })).body.items).toEqual([]);
    expect((await request(app).get(`/api/hotels/${hidden}`)).status).toBe(404);
    await sql("UPDATE hotels SET is_published = true WHERE city = 'Чолпон-Ата'");
  });
});

describe('свободные номера на даты (раздел 11)', () => {
  it('занятый номер не показывается', async () => {
    expect(await freeNumbers(31, 32)).toEqual(['102', '201']);
  });

  it('стык разрешён: заезд в день выезда и выезд в день заезда', async () => {
    expect(await freeNumbers(34, 36)).toContain('101');
    expect(await freeNumbers(28, 30)).toContain('101');
  });

  it('отменённая бронь не занимает номер', async () => {
    expect(await freeNumbers(14, 17)).toContain('201');
  });

  it('закрытый номер не показывается и объясняет причину', async () => {
    await sql(
      "INSERT INTO room_closures (room_id, period, created_by) VALUES ($1, daterange($2::date, $3::date, '[)'), (SELECT min(id) FROM users))",
      [await roomId('Бишкек', '102'), at(40), at(42)],
    );
    expect(await freeNumbers(41, 43)).toEqual(['101', '201']);
    const res = await request(app).get(`/api/hotels/${ALA_TOO}/rooms`).query({ ...stay(41, 43), includeUnavailable: 'true' });
    expect(res.body.items.map((r: { number: string; unavailableReason: string | null }) => [r.number, r.unavailableReason])).toEqual([
      ['101', null], ['102', 'CLOSED'], ['201', null],
    ]);
  });

  it('считает итог: ночи × цена за ночь', async () => {
    const res = await request(app).get(`/api/hotels/${ALA_TOO}/rooms`).query(stay(60, 64));
    expect(res.body.items[0]).toMatchObject({ number: '101', nights: 4, pricePerNight: 3500, totalPrice: 14000, available: true });
  });
});

describe('GET /api/rooms/:roomId/quote', () => {
  it('считает цену до подтверждения', async () => {
    const res = await request(app).get(`/api/rooms/${await roomId('Бишкек', '101')}/quote`).query(stay(60, 64));
    expect(res.body).toMatchObject({
      hotelName: 'Ала-Тоо', roomNumber: '101', nights: 4, pricePerNight: 3500, totalPrice: 14000,
      currency: 'KGS', available: true, unavailableReason: null,
    });
  });

  it.each([
    ['BOOKED', stay(31, 32)],
    ['CAPACITY', stay(60, 64, 3)],
  ])('объясняет, почему номер недоступен: %s', async (reason, query) => {
    const res = await request(app).get(`/api/rooms/${await roomId('Бишкек', '101')}/quote`).query(query);
    expect(res.body).toMatchObject({ available: false, unavailableReason: reason });
  });

  it('выключенный номер не найден', async () => {
    const id = await roomId('Бишкек', '102');
    await sql('UPDATE rooms SET is_active = false WHERE id = $1', [id]);
    expect((await request(app).get(`/api/rooms/${id}/quote`).query(stay(60, 64))).status).toBe(404);
    await sql('UPDATE rooms SET is_active = true WHERE id = $1', [id]);
  });
});

describe('страница отеля и отзывы', () => {
  it('отдаёт отель с номерами, удобствами и пустым рейтингом', async () => {
    const res = await request(app).get(`/api/hotels/${ALA_TOO}`).query({ lang: 'ky' });
    expect(res.body).toMatchObject({
      name: 'Ала-Тоо', address: 'Чүй проспектиси, 100', amenities: ['wifi', 'parking', 'breakfast'],
      avgRating: null, reviewsCount: 0, reviews: [],
    });
    expect(res.body.rooms.map((r: { number: string }) => r.number)).toEqual(['101', '102', '201']);
  });

  it('после отзыва считает рейтинг, автор — только имя', async () => {
    await sql("UPDATE users SET full_name = 'Анна Нова' WHERE email = 'guest@staybook.test'");
    const past = (await sql('SELECT id FROM bookings WHERE check_out < $1::date ORDER BY id LIMIT 1', [today])).rows[0].id;
    await sql("INSERT INTO reviews (booking_id, rating, comment) VALUES ($1, 4, 'Чисто и тихо')", [past]);
    const hotel = (await request(app).get(`/api/hotels/${ALA_TOO}`)).body;
    expect(hotel).toMatchObject({ avgRating: 4, reviewsCount: 1 });
    expect(hotel.reviews[0]).toMatchObject({ rating: 4, comment: 'Чисто и тихо', author: 'Анна' });
    const page = await request(app).get(`/api/hotels/${ALA_TOO}/reviews`).query({ page: 2, pageSize: 1 });
    expect(page.body).toEqual({ items: [], total: 1, page: 2, pageSize: 1 });
  });

  it('сортирует по рейтингу', async () => {
    // Второй отель в Бишкеке: дороже, но с оценкой 5.
    const hotel = (await sql("INSERT INTO hotels (name, city, address, short_description) VALUES ('Бета', 'Бишкек', 'ул. 2', 'Тест') RETURNING id")).rows[0].id;
    const room = (await sql("INSERT INTO rooms (hotel_id, number, room_type, capacity, price_per_night) VALUES ($1, '1', 'Suite', 2, 9000) RETURNING id", [hotel])).rows[0].id;
    const booking = (await sql(
      "INSERT INTO bookings (reference, guest_id, room_id, check_in, check_out, guests, price_per_night) VALUES ('SB-TEST22', (SELECT min(id) FROM users), $1, $2, $3, 2, 9000) RETURNING id",
      [room, at(-10), at(-8)],
    )).rows[0].id;
    await sql('INSERT INTO reviews (booking_id, rating) VALUES ($1, 5)', [booking]);
    const names = async (sort: string) =>
      (await search({ city: 'Бишкек', ...stay(60, 64), sort })).body.items.map((h: { name: string }) => h.name);
    expect(await names('price')).toEqual(['Ала-Тоо', 'Бета']);
    expect(await names('rating')).toEqual(['Бета', 'Ала-Тоо']);
  });
});

describe('ошибки', () => {
  it.each([
    ['нет города', { ...stay(60, 64) }, 'VALIDATION_FAILED'],
    ['гостей 0', { city: 'Бишкек', ...stay(60, 64, 0) }, 'VALIDATION_FAILED'],
    ['дробное число гостей', { city: 'Бишкек', ...stay(60, 64), guests: '2.5' }, 'VALIDATION_FAILED'],
    ['неизвестный язык', { city: 'Бишкек', ...stay(60, 64), lang: 'de' }, 'VALIDATION_FAILED'],
    ['дата не по формату', { city: 'Бишкек', ...stay(60, 64), checkIn: '01.02.2027' }, 'VALIDATION_FAILED'],
    ['заезд вчера', { city: 'Бишкек', ...stay(-1, 2) }, 'DATES_INVALID'],
    ['выезд в день заезда', { city: 'Бишкек', ...stay(60, 60) }, 'DATES_INVALID'],
    ['31 ночь', { city: 'Бишкек', ...stay(60, 91) }, 'DATES_INVALID'],
    ['заезд дальше 365 дней', { city: 'Бишкек', ...stay(366, 368) }, 'DATES_INVALID'],
  ])('поиск: %s → 400 %s', async (_name, query, code) => {
    const res = await search(query);
    expect([res.status, res.body.code]).toEqual([400, code]);
    expect(res.body.message).toBeTruthy();
  });

  it('объясняет, какое поле неверно', async () => {
    const res = await search({ ...stay(60, 64) });
    expect(Object.keys(res.body.fields)).toEqual(['city']);
  });

  it.each(['/api/hotels/abc', '/api/hotels/999', '/api/hotels/0/rooms', '/api/rooms/1.5/quote', '/api/nope'])(
    '%s → 404 NOT_FOUND',
    async (url) => {
      const res = await request(app).get(url).query(stay(60, 64));
      expect([res.status, res.body.code]).toEqual([404, 'NOT_FOUND']);
    },
  );
});
