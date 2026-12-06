// Ограничение попыток входа: 10 за 15 минут с одного адреса (отдельный файл, чтобы не влиять на другие тесты).
import request from 'supertest';
import { afterAll, expect, it } from 'vitest';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_auth_rate');
process.env.LOG_LEVEL = 'silent';
const { app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
afterAll(() => pool.end());

it('одиннадцатая попытка входа подряд — 429 RATE_LIMITED', async () => {
  const attempt = () => request(app).post('/api/auth/signin').send({ email: 'x@example.com', password: 'wrong-pass1' });
  for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);
  const res = await attempt();
  expect(res.status).toBe(429);
  expect(res.body.code).toBe('RATE_LIMITED');
});
