// Кабинет менеджера на настоящем PostgreSQL (база staybook_test_manage, данные из seed).
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { addDays, todayInAppTz } from '../src/lib/dates.js';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_manage');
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
type User = { id: number; role: 'guest' | 'manager' };
const userByEmail = async (email: string) => (await sql('SELECT id, role FROM users WHERE email = $1', [email])).rows[0] as User;
const manager = await userByEmail('manager@staybook.test'); // «Ала-Тоо»
const other = await userByEmail('manager2@staybook.test');
const guest = await userByEmail('guest@staybook.test');

const call = (user: User | null, method: 'get' | 'post' | 'patch' | 'delete', url: string, body?: object) => {
  const req = request(app)[method](`/api/manage${url}`);
  if (user) req.set('Cookie', `token=${createToken(user)}`);
  return body ? req.send(body) : req;
};
const ALA_TOO = 1;
const ROOM_101 = 1; // предстоящая бронь +30…+34 на 2 гостей

const hotel = {
  name: 'Новый отель', city: 'Каракол', address: 'ул. Ленина, 1', shortDescription: 'Тихий отель', nameEn: 'New Hotel', nameKy: '',
  amenities: ['wifi'],
};

describe('доступ', () => {
  it('без входа — 401, гостю — 403', async () => {
    expect((await call(null, 'get', '/hotels')).status).toBe(401);
    expect((await call(guest, 'get', '/hotels')).status).toBe(403);
    expect((await call(guest, 'post', '/hotels', hotel)).status).toBe(403);
  });

  it('чужие отель, номер и бронирования неотличимы от несуществующих — 404', async () => {
    for (const res of [
      await call(other, 'patch', `/hotels/${ALA_TOO}`, { name: 'Захват' }),
      await call(other, 'get', `/hotels/${ALA_TOO}/rooms`),
      await call(other, 'post', `/hotels/${ALA_TOO}/rooms`, { number: '999', roomType: 'X', capacity: 1, pricePerNight: 1 }),
      await call(other, 'get', `/hotels/${ALA_TOO}/bookings`),
      await call(other, 'get', `/rooms/${ROOM_101}`),
      await call(other, 'patch', `/rooms/${ROOM_101}`, { pricePerNight: 1 }),
      await call(other, 'post', `/rooms/${ROOM_101}/closures`, { from: at(200), to: at(201) }),
      await call(manager, 'get', '/hotels/999999/rooms'),
    ]) {
      expect(res.status).toBe(404);
    }
  });
});

describe('отели', () => {
  let id = 0;

  it('новый отель сразу виден своему менеджеру и в поиске после добавления номера', async () => {
    const res = await call(manager, 'post', '/hotels', hotel);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Новый отель', nameEn: 'New Hotel', nameKy: '', isPublished: true, amenities: ['wifi'] });
    id = res.body.id;
    expect((await call(manager, 'get', '/hotels')).body.items.map((h: { id: number }) => h.id)).toContain(id);
    expect((await call(other, 'get', '/hotels')).body.items.map((h: { id: number }) => h.id)).not.toContain(id);

    await call(manager, 'post', `/hotels/${id}/rooms`, { number: '1', roomType: 'Standard', capacity: 2, pricePerNight: 1000 });
    const found = await request(app).get('/api/hotels').query({ city: 'Каракол', checkIn: at(10), checkOut: at(11), guests: 2, lang: 'en' });
    expect(found.body.items[0]).toMatchObject({ id, name: 'New Hotel', fromPrice: 1000 });
  });

  it('контакты отеля сохраняются очищенными и видны посетителю', async () => {
    const res = await call(manager, 'patch', `/hotels/${id}`, { phone: '+996 (555) 00-00-00', whatsapp: '', telegram: '@test_hotel' });
    expect(res.body).toMatchObject({ phone: '+996555000000', whatsapp: '', telegram: 'test_hotel' });
    const page = await request(app).get(`/api/hotels/${id}`);
    expect(page.body).toMatchObject({ phone: '+996555000000', whatsapp: '', telegram: 'test_hotel' });
    expect((await call(manager, 'patch', `/hotels/${id}`, { telegram: 'https://evil.example' })).status).toBe(400);
    expect((await call(manager, 'patch', `/hotels/${id}`, { phone: '12345' })).status).toBe(400);
  });

  it('скрытый отель пропадает из поиска, остальные поля не меняются', async () => {
    const res = await call(manager, 'patch', `/hotels/${id}`, { isPublished: false });
    expect(res.body).toMatchObject({ name: 'Новый отель', isPublished: false });
    expect((await request(app).get(`/api/hotels/${id}`)).status).toBe(404);
  });

  it('неверные поля — 400', async () => {
    expect((await call(manager, 'post', '/hotels', { ...hotel, name: 'А' })).body.fields).toHaveProperty('name');
    expect((await call(manager, 'post', '/hotels', { ...hotel, amenities: ['бассейн'] })).status).toBe(400);
    expect((await call(manager, 'patch', `/hotels/${id}`, { shortDescription: 'a'.repeat(201) })).status).toBe(400);
  });
});

describe('номера', () => {
  it('повтор обозначения в отеле — ROOM_NUMBER_TAKEN', async () => {
    const res = await call(manager, 'post', `/hotels/${ALA_TOO}/rooms`, { number: '101', roomType: 'X', capacity: 1, pricePerNight: 1 });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('ROOM_NUMBER_TAKEN');
  });

  it('новая цена не меняет уже оформленную бронь; обозначение не меняется', async () => {
    const before = (await sql('SELECT total_price FROM bookings WHERE room_id = $1 ORDER BY id', [ROOM_101])).rows;
    const res = await call(manager, 'patch', `/rooms/${ROOM_101}`, { pricePerNight: 9000, number: '777' });
    expect(res.body).toMatchObject({ pricePerNight: 9000, number: '101' });
    expect((await sql('SELECT total_price FROM bookings WHERE room_id = $1 ORDER BY id', [ROOM_101])).rows).toEqual(before);
  });

  it('нельзя выключить номер и уменьшить вместимость ниже будущей брони', async () => {
    for (const patch of [{ isActive: false }, { capacity: 1 }]) {
      const res = await call(manager, 'patch', `/rooms/${ROOM_101}`, patch);
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('ROOM_HAS_BOOKINGS');
      expect(res.body.bookings).toHaveLength(1);
    }
    expect((await call(manager, 'patch', `/rooms/${ROOM_101}`, { capacity: 3 })).status).toBe(200);
  });
});

describe('закрытия номера', () => {
  it('пересечение с бронью — ROOM_HAS_BOOKINGS со списком, неверные даты — DATES_INVALID', async () => {
    const busy = await call(manager, 'post', `/rooms/${ROOM_101}/closures`, { from: at(32), to: at(40) });
    expect(busy.body).toMatchObject({ code: 'ROOM_HAS_BOOKINGS' });
    expect(busy.body.bookings[0]).toMatch(/^SB-/);
    for (const [from, to] of [[-1, 2], [50, 50]]) {
      expect((await call(manager, 'post', `/rooms/${ROOM_101}/closures`, { from: at(from), to: at(to) })).body.code).toBe('DATES_INVALID');
    }
  });

  it('закрытие убирает номер из свободных, пересечение — CLOSURE_OVERLAP, снятие возвращает', async () => {
    const created = await call(manager, 'post', `/rooms/${ROOM_101}/closures`, { from: at(34), to: at(37), reason: 'Ремонт' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ from: at(34), to: at(37), reason: 'Ремонт' });
    const free = async () =>
      (await request(app).get(`/api/hotels/${ALA_TOO}/rooms`).query({ checkIn: at(35), checkOut: at(36), guests: 2 })).body.items.map(
        (room: { number: string }) => room.number,
      );
    expect(await free()).not.toContain('101');
    expect((await call(manager, 'post', `/rooms/${ROOM_101}/closures`, { from: at(36), to: at(38) })).body.code).toBe('CLOSURE_OVERLAP');
    expect((await call(other, 'delete', `/closures/${created.body.id}`)).status).toBe(404);
    expect((await call(manager, 'get', `/rooms/${ROOM_101}/closures`)).body.items).toHaveLength(1);
    expect((await call(manager, 'delete', `/closures/${created.body.id}`)).status).toBe(204);
    expect(await free()).toContain('101');
  });

  it('одновременно бронь и закрытие тех же ночей: проходит только одно', async () => {
    const results = await Promise.all([
      request(app).post('/api/bookings').set('Cookie', `token=${createToken(guest)}`)
        .send({ roomId: ROOM_101, checkIn: at(100), checkOut: at(103), guests: 2 }),
      call(manager, 'post', `/rooms/${ROOM_101}/closures`, { from: at(100), to: at(103) }),
    ]);
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    expect(results.filter((res) => res.status === 409)).toHaveLength(1);
  });
});

describe('брони отеля', () => {
  const list = async (query: object = {}) => (await call(manager, 'get', `/hotels/${ALA_TOO}/bookings`).query(query)).body;

  it('показывает гостя и фильтрует по статусу, номеру, датам и поиску', async () => {
    const all = await list();
    expect(all.total).toBeGreaterThanOrEqual(4);
    expect(all.items[0]).toHaveProperty('guestEmail');
    expect((await list({ status: 'cancelled' })).items.every((row: { status: string }) => row.status === 'cancelled')).toBe(true);
    expect((await list({ roomId: ROOM_101 })).items.every((row: { roomId: number }) => row.roomId === ROOM_101)).toBe(true);
    expect((await list({ checkInFrom: at(30), checkInTo: at(30) })).total).toBe(1);
    expect((await list({ q: 'guest2@' })).items.every((row: { guestEmail: string }) => row.guestEmail.startsWith('guest2@'))).toBe(true);
    expect((await list({ q: '%' })).total).toBe(0); // % — обычный знак
  });

  it('постранично', async () => {
    const first = await list({ pageSize: 2 });
    expect(first.items).toHaveLength(2);
    expect((await list({ pageSize: 2, page: 2 })).items[0].id).not.toBe(first.items[0].id);
  });
});
