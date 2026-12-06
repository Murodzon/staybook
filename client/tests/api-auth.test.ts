// Клиент API входа: запросы к серверу и перенос вошедшего пользователя в демо-состояние (fetch подменён).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { adoptUser, apiProfile, apiSignIn, apiSignOut, apiSignUp } from '../src/lib/api/auth';
import { ApiError } from '../src/lib/api/catalog';
import { currentUser } from '../src/lib/demo/model';
import { createDemoState } from '../src/lib/demo/seed';

const mockFetch = (status: number, body: unknown) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(body === null ? null : JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

describe('запросы входа к API', () => {
  it('вход отправляет email и пароль в теле запроса, а не в адресе', async () => {
    const fetch = mockFetch(200, { id: 3, fullName: 'Анна', email: 'guest@staybook.test', role: 'guest' });
    const profile = await apiSignIn('guest@staybook.test', 'secret123');
    expect(profile.role).toBe('guest');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/auth/signin');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ email: 'guest@staybook.test', password: 'secret123' });
  });

  it('регистрация отправляет поля формы', async () => {
    const fetch = mockFetch(201, { id: 9, fullName: 'Новый', email: 'n@example.com', role: 'manager' });
    await apiSignUp({ fullName: 'Новый', email: 'n@example.com', password: 'secret123', isHotelManager: true });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({ isHotelManager: true });
  });

  it('выход (204 без тела) и профиль — по своим адресам', async () => {
    const fetch = mockFetch(204, null);
    await apiSignOut();
    expect(fetch.mock.calls[0][0]).toBe('/api/auth/signout');
    mockFetch(200, { id: 1, createdAt: '2026-01-01T00:00:00.000Z' });
    expect((await apiProfile()).id).toBe(1);
  });

  it('ошибки: неверный пароль, занятый email, лимит попыток', async () => {
    for (const code of ['BAD_CREDENTIALS', 'EMAIL_IN_USE', 'RATE_LIMITED']) {
      mockFetch(code === 'RATE_LIMITED' ? 429 : 401, { code });
      await expect(apiSignIn('a@b.co', 'x')).rejects.toMatchObject({ code });
    }
  });

  it('сервер недоступен — NETWORK', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(apiSignIn('a@b.co', 'x')).rejects.toEqual(new ApiError('NETWORK'));
  });
});

describe('перенос вошедшего пользователя в демо-состояние', () => {
  const profile = { id: 3, fullName: 'Анна', email: 'guest@staybook.test', role: 'guest' as const };

  it('тестовый аккаунт совпадает по id: его демо-брони остаются видны', () => {
    const state = createDemoState('2030-06-15');
    const bookings = state.bookings.filter((item) => item.guestId === 3).length;
    adoptUser(state, profile);
    expect(currentUser(state)?.email).toBe('guest@staybook.test');
    expect(state.users.filter((user) => user.email === profile.email)).toHaveLength(1);
    expect(state.bookings.filter((item) => item.guestId === currentUser(state)!.id)).toHaveLength(bookings);
  });

  it('новый пользователь добавляется и не пересекается со следующими id демо-данных', () => {
    const state = createDemoState('2030-06-15');
    const user = adoptUser(state, { id: 57, fullName: 'Новый Гость', email: 'new@example.com', role: 'guest' });
    expect(state.sessionUserId).toBe(57);
    expect(user.id).toBe(57);
    expect(state.nextId).toBeGreaterThan(57);
  });

  it('повторный вход не плодит копий и берёт роль и имя с сервера', () => {
    const state = createDemoState('2030-06-15');
    adoptUser(state, { id: 60, fullName: 'Имя Старое', email: 'x@example.com', role: 'guest' });
    adoptUser(state, { id: 60, fullName: 'Имя Новое', email: 'x@example.com', role: 'manager' });
    expect(state.users.filter((user) => user.id === 60)).toEqual([expect.objectContaining({ fullName: 'Имя Новое', role: 'manager' })]);
  });
});
