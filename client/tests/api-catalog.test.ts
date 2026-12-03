// Клиент API каталога: адреса запросов и разбор ошибок (fetch подменён).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getHotel, getRooms, searchHotels } from '../src/lib/api/catalog';
import { bookedInDemo } from '../src/lib/demo/catalog';
import { createDemoState } from '../src/lib/demo/seed';

const stay = { checkIn: '2027-02-01', checkOut: '2027-02-05', guests: 2 };

const mockFetch = (status: number, body: unknown) => {
  const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

afterEach(() => vi.unstubAllGlobals());

describe('запросы к API каталога', () => {
  it('поиск передаёт город, даты, гостей, язык и сортировку', async () => {
    const fetch = mockFetch(200, { items: [{ id: 1, name: 'Ala-Too' }] });
    const items = await searchHotels('Бишкек', stay, 'en', 'rating');
    expect(items).toEqual([{ id: 1, name: 'Ala-Too' }]);
    const url = new URL(String(fetch.mock.calls[0][0]), 'http://x');
    expect(url.pathname).toBe('/api/hotels');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      city: 'Бишкек', checkIn: '2027-02-01', checkOut: '2027-02-05', guests: '2', lang: 'en', sort: 'rating',
    });
  });

  it('номера и отель — по своим адресам', async () => {
    const fetch = mockFetch(200, { items: [] });
    await getRooms(3, stay, 'ky');
    await getHotel(3, 'ru');
    expect(fetch.mock.calls.map((call) => String(call[0]).split('?')[0])).toEqual(['/api/hotels/3/rooms', '/api/hotels/3']);
  });

  it('ошибка API отдаёт код из ответа', async () => {
    mockFetch(404, { code: 'NOT_FOUND', message: 'Не найдено' });
    await expect(getHotel(999, 'ru')).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });

  it('ответ без кода — INTERNAL, сервер недоступен — NETWORK', async () => {
    mockFetch(502, 'Bad Gateway');
    await expect(getHotel(1, 'ru')).rejects.toMatchObject({ code: 'INTERNAL' });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(getHotel(1, 'ru')).rejects.toEqual(new ApiError('NETWORK'));
  });
});

describe('брони демо-режима поверх номеров из API', () => {
  const today = '2030-06-15';
  const state = createDemoState(today);
  const booking = state.bookings.find((item) => item.status === 'confirmed' && item.checkIn > today)!;

  it('номер с бронью в браузере считается занятым на эти ночи', () => {
    expect(bookedInDemo(state, booking.roomId, booking)).toBe(true);
  });

  it('стык дат и отменённая бронь номер не занимают', () => {
    expect(bookedInDemo(state, booking.roomId, { checkIn: booking.checkOut, checkOut: '2031-01-01' })).toBe(false);
    const cancelled = state.bookings.find((item) => item.status === 'cancelled')!;
    expect(bookedInDemo(state, cancelled.roomId, cancelled)).toBe(false);
  });
});
