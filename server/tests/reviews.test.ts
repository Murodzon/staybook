// Отзывы о завершённом проживании и рейтинг отеля (база staybook_test_reviews, данные из seed).
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { addDays, todayInAppTz } from '../src/lib/dates.js';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_reviews');
process.env.LOG_LEVEL = 'silent';
const { app } = await import('../src/app.js');
const { pool, withTransaction } = await import('../src/db.js');
const { seed } = await import('../src/seed.js');
const { createToken } = await import('../src/modules/auth/auth.service.js');

const today = todayInAppTz('Asia/Bishkek');
await withTransaction((client) => seed(client, 'test-only-password', today));
afterAll(() => pool.end());

const sql = (text: string, values: unknown[] = []) => pool.query(text, values);
const userByEmail = async (email: string) =>
  (await sql('SELECT id, role FROM users WHERE email = $1', [email])).rows[0] as { id: number; role: 'guest' | 'manager' };
const anna = await userByEmail('guest@staybook.test');
const boris = await userByEmail('guest2@staybook.test');
const manager = await userByEmail('manager@staybook.test');
const as = (user: typeof anna) => ({ Cookie: `token=${createToken(user)}` });

const idOf = async (user: typeof anna, view: string) =>
  (await request(app).get('/api/bookings').query({ view }).set(as(user))).body.items[0].id as number;
const review = (user: typeof anna, id: number, body: object) => request(app).post(`/api/bookings/${id}/review`).set(as(user)).send(body);

// У Анны есть прошедшая, предстоящая и отменённая брони, у Бориса — текущая.
const past = await idOf(anna, 'past');

describe('POST /api/bookings/:id/review', () => {
  it('до отзыва бронь можно оценить, отзыва ещё нет', async () => {
    const res = await request(app).get(`/api/bookings/${past}`).set(as(anna));
    expect(res.body).toMatchObject({ canReview: true, review: null });
  });

  it.each([
    ['без оценки', {}],
    ['оценка 0', { rating: 0 }],
    ['оценка 6', { rating: 6 }],
    ['дробная оценка', { rating: 4.5 }],
    ['длинный текст', { rating: 5, comment: 'а'.repeat(1001) }],
  ])('%s — 400', async (_name, body) => {
    expect((await review(anna, past, body)).body.code).toBe('VALIDATION_FAILED');
  });

  it('чужая и несуществующая бронь — 404, менеджер — 403, без входа — 401', async () => {
    expect((await review(boris, past, { rating: 5 })).status).toBe(404);
    expect((await review(anna, 999_999, { rating: 5 })).status).toBe(404);
    expect((await review(manager, past, { rating: 5 })).status).toBe(403);
    expect((await request(app).post(`/api/bookings/${past}/review`).send({ rating: 5 })).status).toBe(401);
  });

  it('предстоящая, отменённая и текущая брони — REVIEW_NOT_ALLOWED', async () => {
    for (const [user, view] of [[anna, 'upcoming'], [anna, 'cancelled'], [boris, 'current']] as const) {
      const res = await review(user, await idOf(user, view), { rating: 5 });
      expect(res.status, view).toBe(409);
      expect(res.body.code).toBe('REVIEW_NOT_ALLOWED');
    }
  });

  it('выезд сегодня — проживание ещё не завершено', async () => {
    const { rows } = await sql(
      `INSERT INTO bookings (reference, guest_id, room_id, check_in, check_out, guests, price_per_night)
       VALUES ('SB-TDAY22', $1, 3, $2, $3, 2, 5000) RETURNING id`,
      [anna.id, addDays(today, -2), today],
    );
    expect((await review(anna, rows[0].id, { rating: 5 })).body.code).toBe('REVIEW_NOT_ALLOWED');
  });

  it('сохраняет отзыв, второй раз — REVIEW_DUPLICATE', async () => {
    const res = await review(anna, past, { rating: 4, comment: '  Чисто и тихо  ' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ canReview: false, review: { rating: 4, comment: 'Чисто и тихо' } });
    const again = await review(anna, past, { rating: 1 });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('REVIEW_DUPLICATE');
  });

  it('отзыв виден на странице отеля с именем без фамилии и меняет рейтинг', async () => {
    const hotel = await request(app).get('/api/hotels/1');
    expect(hotel.body).toMatchObject({ avgRating: 4, reviewsCount: 1 });
    expect(hotel.body.reviews[0]).toMatchObject({ rating: 4, comment: 'Чисто и тихо', author: 'Анна' });
  });
});
