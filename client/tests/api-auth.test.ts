// Клиент API входа: запросы к серверу (fetch подменён).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiProfile, apiSignIn, apiSignOut, apiSignUp } from '../src/lib/api/auth';
import { ApiError } from '../src/lib/api/catalog';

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
