// За прокси (TRUST_PROXY=1) лимит входа считается по адресу посетителя, а не по адресу прокси.
import request from 'supertest';
import { afterAll, expect, it } from 'vitest';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_trust_proxy');
process.env.LOG_LEVEL = 'silent';
process.env.TRUST_PROXY = '1';
const { app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
afterAll(() => pool.end());

it('у каждого посетителя за прокси свой лимит входа', async () => {
  const attempt = (address: string) =>
    request(app).post('/api/auth/signin').set('X-Forwarded-For', address).send({ email: 'x@example.com', password: 'wrong-pass1' });
  for (let i = 0; i < 10; i++) expect((await attempt('203.0.113.1')).status).toBe(401);
  expect((await attempt('203.0.113.1')).status).toBe(429);
  expect((await attempt('203.0.113.2')).status).toBe(401);
});
