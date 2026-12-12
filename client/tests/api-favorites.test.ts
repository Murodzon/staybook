// Клиент API избранного: адреса и методы запросов (fetch подменён).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addFavorite, listFavorites, removeFavorite } from '../src/lib/api/favorites';

const mockFetch = (status: number, body?: unknown) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) =>
    status === 204 ? new Response(null, { status }) : new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

describe('запросы к API избранного', () => {
  it('список берёт items и передаёт язык', async () => {
    const fetch = mockFetch(200, { items: [{ id: 2, name: 'Ош Плаза' }] });
    expect(await listFavorites('ky')).toEqual([{ id: 2, name: 'Ош Плаза' }]);
    expect(String(fetch.mock.calls[0][0])).toBe('/api/favorites?lang=ky');
  });

  it('добавить — PUT, убрать — DELETE', async () => {
    const fetch = mockFetch(204);
    await addFavorite(3);
    await removeFavorite(3);
    expect(fetch.mock.calls.map(([url, init]) => [String(url), init?.method])).toEqual([
      ['/api/favorites/3', 'PUT'],
      ['/api/favorites/3', 'DELETE'],
    ]);
  });

  it('ошибка API отдаёт код', async () => {
    mockFetch(404, { code: 'NOT_FOUND' });
    await expect(addFavorite(999)).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });
});
