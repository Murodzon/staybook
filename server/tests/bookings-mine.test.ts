// Мои брони: список по вкладкам, одна бронь, отмена (база staybook_test_my_bookings, данные из seed).
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { addDays, todayInAppTz } from '../src/lib/dates.js';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_my_bookings');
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
const userByEmail = async (email: string) =>
  (await sql('SELECT id, role FROM users WHERE email = $1', [email])).rows[0] as { id: number; role: 'guest' | 'manager' };
const cookieFor = (user: { id: number; role: 'guest' | 'manager' }) => `token=${createToken(user)}`;
const anna = await userByEmail('guest@staybook.test');
const boris = await userByEmail('guest2@staybook.test');
const manager = await userByEmail('manager@staybook.test');

// seed: у Анны прошедшая (-20…-17), предстоящая (+30…+34) и отменённая (+14…+17) брони, у Бориса текущая (-1…+2) и предстоящая в Оше.
const as = (user: typeof anna) => ({ Cookie: cookieFor(user) });
const mine = (user: typeof anna, view?: string) => request(app).get('/api/bookings').query(view ? { view } : {}).set(as(user));
const bookingIdOf = async (user: typeof anna, view: string) => (await mine(user, view)).body.items[0].id as number;
const cancel = (user: typeof anna | null, id: number | string) => {
  const req = request(app).post(`/api/bookings/${id}/cancel`);
  return user ? req.set(as(user)) : req;
};

describe('GET /api/bookings — список по вкладкам', () => {
  it('у каждой вкладки свои брони с фазой и признаками', async () => {
    const phases = async (user: typeof anna, view: string) => (await mine(user, view)).body.items.map((item: { phase: string }) => item.phase);
    expect(await phases(anna, 'upcoming')).toEqual(['upcoming']);
    expect(await phases(anna, 'past')).toEqual(['past']);
    expect(await phases(anna, 'cancelled')).toEqual(['cancelled']);
    expect(await phases(anna, 'current')).toEqual([]);
    expect(await phases(boris, 'current')).toEqual(['current']);
  });

  it('описание брони: даты, отель, номер, цена, canCancel', async () => {
    const [item] = (await mine(anna, 'upcoming')).body.items;
    expect(item).toMatchObject({
      status: 'confirmed', checkIn: at(30), checkOut: at(34), nights: 4,
      hotel: { name: 'Ала-Тоо', city: 'Бишкек' }, room: { number: '101' },
      pricePerNight: 3500, totalPrice: 14000, canCancel: true,
    });
    expect((await mine(boris, 'current')).body.items[0].canCancel).toBe(false);
    expect((await mine(anna, 'past')).body.items[0].canCancel).toBe(false);
  });

  it('без вкладки — все свои брони, чужих нет', async () => {
    expect((await mine(anna)).body.items).toHaveLength(3);
    expect((await mine(boris)).body.items).toHaveLength(2);
  });

  it('предстоящие — по дате заезда, остальные — от новых к старым', async () => {
    const extra = async (user: typeof anna, room: number, from: number, to: number) => {
      const res = await request(app).post('/api/bookings').set(as(user)).send({ roomId: room, checkIn: at(from), checkOut: at(to), guests: 2 });
      expect(res.status).toBe(201);
    };
    const room = (await sql(`SELECT r.id FROM rooms r JOIN hotels h ON h.id = r.hotel_id WHERE h.city = 'Бишкек' AND r.number = '102'`)).rows[0].id;
    await extra(boris, room, 60, 62);
    await extra(boris, room, 50, 52);
    const dates = (await mine(boris, 'upcoming')).body.items.map((item: { checkIn: string }) => item.checkIn);
    expect(dates).toEqual([...dates].sort());
    expect(dates.length).toBeGreaterThanOrEqual(3);
  });

  it('неверная вкладка — 400; без входа — 401; менеджер — 403', async () => {
    expect((await mine(anna, 'всё')).body.code).toBe('VALIDATION_FAILED');
    expect((await request(app).get('/api/bookings')).status).toBe(401);
    expect((await request(app).get('/api/bookings').set(as(manager))).status).toBe(403);
  });
});

describe('GET /api/bookings/:id', () => {
  it('своя бронь — 200, чужая и несуществующая — одинаковый 404', async () => {
    const own = await bookingIdOf(anna, 'upcoming');
    expect((await request(app).get(`/api/bookings/${own}`).set(as(anna))).status).toBe(200);
    const foreign = await request(app).get(`/api/bookings/${own}`).set(as(boris));
    const missing = await request(app).get('/api/bookings/999999').set(as(boris));
    const garbage = await request(app).get('/api/bookings/abc').set(as(boris));
    for (const res of [foreign, missing, garbage]) {
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('NOT_FOUND');
    }
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('отменяет предстоящую бронь и освобождает номер для других', async () => {
    const id = await bookingIdOf(anna, 'upcoming');
    const res = await cancel(anna, id);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, status: 'cancelled', phase: 'cancelled', canCancel: false });
    const rooms = await request(app).get('/api/hotels/1/rooms').query({ checkIn: at(30), checkOut: at(34), guests: 2 });
    expect(rooms.body.items.map((room: { number: string }) => room.number)).toContain('101');
    const rebook = await request(app)
      .post('/api/bookings').set(as(boris)).send({ roomId: 1, checkIn: at(30), checkOut: at(34), guests: 2 });
    expect(rebook.status).toBe(201);
  });

  it('повторная отмена — 409 BOOKING_ALREADY_CANCELLED', async () => {
    const id = await bookingIdOf(anna, 'cancelled');
    const res = await cancel(anna, id);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('BOOKING_ALREADY_CANCELLED');
  });

  it('прошедшую и текущую отменить нельзя — BOOKING_ALREADY_STARTED', async () => {
    for (const [user, view] of [[anna, 'past'], [boris, 'current']] as const) {
      const res = await cancel(user, await bookingIdOf(user, view));
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('BOOKING_ALREADY_STARTED');
    }
  });

  it('бронь с заездом сегодня отменить нельзя', async () => {
    const { rows } = await sql(
      `INSERT INTO bookings (reference, guest_id, room_id, check_in, check_out, guests, price_per_night)
       VALUES ('SB-TODAY2', $1, 3, $2, $3, 2, 5000) RETURNING id`,
      [anna.id, today, at(2)],
    );
    const res = await cancel(anna, rows[0].id);
    expect(res.body.code).toBe('BOOKING_ALREADY_STARTED');
  });

  it('чужую бронь отменить нельзя: 404, бронь осталась подтверждённой', async () => {
    const id = await bookingIdOf(boris, 'upcoming');
    expect((await cancel(anna, id)).status).toBe(404);
    expect((await sql('SELECT status FROM bookings WHERE id = $1', [id])).rows[0].status).toBe('confirmed');
    expect((await cancel(anna, 999_999)).status).toBe(404);
    expect((await cancel(anna, 'abc')).status).toBe(404);
  });

  it('без входа — 401, менеджер — 403', async () => {
    expect((await cancel(null, 1)).status).toBe(401);
    expect((await cancel(manager, 1)).status).toBe(403);
  });

  it('двойное нажатие: одна отмена проходит, вторая — BOOKING_ALREADY_CANCELLED', async () => {
    const id = await bookingIdOf(boris, 'upcoming');
    const results = await Promise.all([cancel(boris, id), cancel(boris, id), cancel(boris, id)]);
    expect(results.filter((res) => res.status === 200)).toHaveLength(1);
    expect(results.filter((res) => res.body.code === 'BOOKING_ALREADY_CANCELLED')).toHaveLength(2);
  });
});
