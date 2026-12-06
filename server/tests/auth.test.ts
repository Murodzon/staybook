// API учётных записей на настоящем PostgreSQL (база staybook_test_auth).
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createTestDatabase } from './helpers/testDb.js';

process.env.DATABASE_URL = await createTestDatabase('staybook_test_auth');
process.env.LOG_LEVEL = 'silent';
const { app } = await import('../src/app.js');
const { pool } = await import('../src/db.js');
const { config } = await import('../src/config.js');
const { errorHandler } = await import('../src/http/errors.js');
const { requireAuth, requireRole } = await import('../src/modules/auth/auth.middleware.js');
afterAll(() => pool.end());

const anna = { fullName: 'Анна Нова', email: 'anna@example.com', password: 'secret123' };
const signup = (body: object) => request(app).post('/api/auth/signup').send(body);
const signin = (body: object) => request(app).post('/api/auth/signin').send(body);
const cookieOf = (res: request.Response) => String((res.headers['set-cookie'] as unknown as string[] | undefined)?.[0] ?? '');
const tokenCookie = (token: string) => `token=${token}`;

describe('POST /api/auth/signup', () => {
  it('создаёт гостя, ставит cookie и возвращает профиль без пароля', async () => {
    const res = await signup({ ...anna, email: 'Anna@Example.com' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: expect.any(Number), fullName: 'Анна Нова', email: 'anna@example.com', role: 'guest' });
    const cookie = cookieOf(res);
    expect(cookie).toMatch(/^token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(JSON.stringify(res.body)).not.toContain('secret123');
  });

  it('хранит только хэш bcrypt, а не пароль', async () => {
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE email = $1', [anna.email]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$12\$/);
    expect(rows[0].password_hash).not.toContain('secret123');
  });

  it('isHotelManager: true даёт роль manager', async () => {
    const res = await signup({ fullName: 'Бек Ибраев', email: 'bek@example.com', password: 'secret123', isHotelManager: true });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('manager');
  });

  it('роль из тела запроса не принимается', async () => {
    const res = await signup({ fullName: 'Хакер Тест', email: 'hack@example.com', password: 'secret123', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe('guest');
  });

  it('повторный email (в любом регистре) — 409 EMAIL_IN_USE', async () => {
    const res = await signup({ ...anna, email: 'ANNA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('EMAIL_IN_USE');
  });

  it('одновременная регистрация одного email проходит ровно один раз', async () => {
    const body = { fullName: 'Гонка Тест', email: 'race@example.com', password: 'secret123' };
    const results = await Promise.all(Array.from({ length: 5 }, () => signup(body)));
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    expect(results.filter((res) => res.status === 409 && res.body.code === 'EMAIL_IN_USE')).toHaveLength(4);
  });

  it.each([
    ['короткое имя', { fullName: 'А' }, 'fullName'],
    ['неверный email', { email: 'not-an-email' }, 'email'],
    ['короткий пароль', { password: 'abc123' }, 'password'],
    ['пароль без цифры', { password: 'onlyletters' }, 'password'],
    ['пароль без буквы', { password: '12345678' }, 'password'],
  ])('%s — 400 VALIDATION_FAILED с подсказкой по полю', async (_name, patch, field) => {
    const res = await signup({ fullName: 'Нормал Имя', email: 'v@example.com', password: 'secret123', ...patch });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_FAILED');
    expect(res.body.fields).toHaveProperty(field);
  });

  it('пустое тело — 400', async () => {
    expect((await request(app).post('/api/auth/signup')).body.code).toBe('VALIDATION_FAILED');
  });
});

describe('POST /api/auth/signin', () => {
  it('верные данные: профиль и cookie, email без учёта регистра', async () => {
    const res = await signin({ email: 'ANNA@example.com', password: anna.password });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ fullName: 'Анна Нова', email: 'anna@example.com', role: 'guest' });
    expect(cookieOf(res)).toMatch(/^token=/);
  });

  it('неверный пароль и неизвестный email дают одинаковый ответ', async () => {
    const wrongPassword = await signin({ email: anna.email, password: 'wrong-pass1' });
    const unknownEmail = await signin({ email: 'nobody@example.com', password: 'wrong-pass1' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.code).toBe('BAD_CREDENTIALS');
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(cookieOf(wrongPassword)).toBe('');
  });
});

describe('GET /api/auth/profile и выход', () => {
  it('с cookie после входа отдаёт профиль и дату регистрации', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/signin').send({ email: anna.email, password: anna.password }).expect(200);
    const res = await agent.get('/api/auth/profile');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ email: anna.email, role: 'guest' });
    expect(new Date(res.body.createdAt).getTime()).not.toBeNaN();
  });

  it('без cookie — 401 UNAUTHORIZED', async () => {
    const res = await request(app).get('/api/auth/profile');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('подделанный токен, чужая подпись и просроченный токен — 401', async () => {
    const { rows } = await pool.query('SELECT id FROM users WHERE email = $1', [anna.email]);
    const payload = { sub: String(rows[0].id), role: 'guest' };
    const tokens = [
      'garbage',
      jwt.sign(payload, 'другой-секрет-другой-секрет-другой-секрет'),
      jwt.sign(payload, config.jwtSecret, { expiresIn: -10 }),
      jwt.sign({ sub: String(rows[0].id), role: 'admin' }, config.jwtSecret),
    ];
    for (const token of tokens) {
      const res = await request(app).get('/api/auth/profile').set('Cookie', tokenCookie(token));
      expect(res.status, token).toBe(401);
    }
  });

  it('токен удалённого пользователя — 401', async () => {
    const res = await signup({ fullName: 'Удалён Скоро', email: 'gone@example.com', password: 'secret123' });
    const cookie = cookieOf(res).split(';')[0];
    await pool.query('DELETE FROM users WHERE email = $1', ['gone@example.com']);
    expect((await request(app).get('/api/auth/profile').set('Cookie', cookie)).status).toBe(401);
  });

  it('выход удаляет cookie, после него профиль недоступен', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/signin').send({ email: anna.email, password: anna.password }).expect(200);
    const out = await agent.post('/api/auth/signout');
    expect(out.status).toBe(204);
    expect(cookieOf(out)).toMatch(/^token=;/);
    expect((await agent.get('/api/auth/profile')).status).toBe(401);
  });
});

describe('защита запросов', () => {
  it('изменяющий запрос с чужого сайта (Origin) — 403 FORBIDDEN', async () => {
    const res = await signin({ email: anna.email, password: anna.password }).set('Origin', 'https://evil.example');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('запрос с того же сайта проходит', async () => {
    const res = await signin({ email: anna.email, password: anna.password }).set('Host', 'staybook.test').set('Origin', 'http://staybook.test');
    expect(res.status).toBe(200);
  });

  it('requireRole пускает нужную роль и отказывает остальным', async () => {
    const mini = express();
    mini.get('/only-manager', requireAuth, requireRole('manager'), (_req, res) => void res.json({ ok: true }));
    mini.use(errorHandler);

    const guest = cookieOf(await signup({ fullName: 'Гость Гостев', email: 'g@example.com', password: 'secret123' })).split(';')[0];
    const manager = cookieOf(
      await signup({ fullName: 'Менеджер М', email: 'm@example.com', password: 'secret123', isHotelManager: true }),
    ).split(';')[0];

    expect((await request(mini).get('/only-manager')).status).toBe(401);
    expect((await request(mini).get('/only-manager').set('Cookie', guest)).status).toBe(403);
    expect((await request(mini).get('/only-manager').set('Cookie', manager)).status).toBe(200);
  });
});
