// Избранные отели (база staybook_test_favorites, данные из seed).
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { todayInAppTz } from '../src/lib/dates.js';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_favorites');
process.env.LOG_LEVEL = 'silent';
const { app } = await import('../src/app.js');
const { pool, withTransaction } = await import('../src/db.js');
const { seed } = await import('../src/seed.js');
const { createToken } = await import('../src/modules/auth/auth.service.js');

await withTransaction((client) => seed(client, 'test-only-password', todayInAppTz('Asia/Bishkek')));
afterAll(() => pool.end());

const userByEmail = async (email: string) =>
  (await pool.query('SELECT id, role FROM users WHERE email = $1', [email])).rows[0] as { id: number; role: 'guest' | 'manager' };
const as = (user: { id: number; role: 'guest' | 'manager' }) => ({ Cookie: `token=${createToken(user)}` });
const anna = await userByEmail('guest@staybook.test');
const boris = await userByEmail('guest2@staybook.test');
const manager = await userByEmail('manager@staybook.test');

const list = async (user: typeof anna, lang = 'ru') =>
  (await request(app).get('/api/favorites').query({ lang }).set(as(user))).body.items as { id: number; name: string }[];
const ALA_TOO = 1;
const OSH = (await pool.query("SELECT id FROM hotels WHERE city = 'Ош'")).rows[0].id as number;

describe('/api/favorites', () => {
  it('без входа — 401, менеджеру — 403', async () => {
    expect((await request(app).get('/api/favorites')).status).toBe(401);
    expect((await request(app).get('/api/favorites').set(as(manager))).status).toBe(403);
    expect((await request(app).put(`/api/favorites/${ALA_TOO}`).set(as(manager))).status).toBe(403);
  });

  it('сначала список пуст', async () => {
    expect(await list(anna)).toEqual([]);
  });

  it('добавление, повтор и список с рейтингом и языком', async () => {
    expect((await request(app).put(`/api/favorites/${ALA_TOO}`).set(as(anna))).status).toBe(204);
    expect((await request(app).put(`/api/favorites/${ALA_TOO}`).set(as(anna))).status).toBe(204);
    expect((await request(app).put(`/api/favorites/${OSH}`).set(as(anna))).status).toBe(204);
    expect((await list(anna)).map((hotel) => hotel.id)).toEqual([OSH, ALA_TOO]);
    expect((await list(anna, 'en')).map((hotel) => hotel.name)).toContain('Ala-Too');
    const [first] = (await request(app).get('/api/favorites').set(as(anna))).body.items;
    expect(first).toMatchObject({ id: OSH, avgRating: null, reviewsCount: 0 });
  });

  it('у каждого гостя свой список', async () => {
    expect(await list(boris)).toEqual([]);
  });

  it('несуществующий, скрытый и неверный отель — 404', async () => {
    expect((await request(app).put('/api/favorites/99999').set(as(anna))).status).toBe(404);
    expect((await request(app).put('/api/favorites/abc').set(as(anna))).status).toBe(404);
    await pool.query('UPDATE hotels SET is_published = false WHERE id = $1', [ALA_TOO]);
    expect((await request(app).put(`/api/favorites/${ALA_TOO}`).set(as(boris))).status).toBe(404);
    // Уже добавленный скрытый отель в списке не показывается.
    expect((await list(anna)).map((hotel) => hotel.id)).toEqual([OSH]);
    await pool.query('UPDATE hotels SET is_published = true WHERE id = $1', [ALA_TOO]);
  });

  it('удаление: повторное тоже 204, чужой список не трогает', async () => {
    await request(app).put(`/api/favorites/${OSH}`).set(as(boris));
    expect((await request(app).delete(`/api/favorites/${OSH}`).set(as(anna))).status).toBe(204);
    expect((await request(app).delete(`/api/favorites/${OSH}`).set(as(anna))).status).toBe(204);
    expect((await list(anna)).map((hotel) => hotel.id)).toEqual([ALA_TOO]);
    expect((await list(boris)).map((hotel) => hotel.id)).toEqual([OSH]);
  });
});
