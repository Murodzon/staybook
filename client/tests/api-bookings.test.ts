// Клиент API броней: адреса, тело запроса и коды ошибок (fetch подменён).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cancelBooking, createBooking, createReview, getBooking, getQuote, listBookings } from '../src/lib/api/bookings';

const mockFetch = (status: number, body: unknown) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

const stay = { checkIn: '2027-02-01', checkOut: '2027-02-05', guests: 2 };

describe('запросы броней к API', () => {
  it('расчёт: номер, даты, гости и язык в адресе', async () => {
    const fetch = mockFetch(200, { totalPrice: 14000 });
    await getQuote(3, stay, 'ky');
    const url = new URL(String(fetch.mock.calls[0][0]), 'http://x');
    expect(url.pathname).toBe('/api/rooms/3/quote');
    expect(Object.fromEntries(url.searchParams)).toEqual({ checkIn: '2027-02-01', checkOut: '2027-02-05', guests: '2', lang: 'ky' });
  });

  it('создание: POST с телом и ожидаемым итогом', async () => {
    const fetch = mockFetch(201, { id: 7 });
    await createBooking({ roomId: 3, ...stay, expectedTotal: 14000 }, 'en');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/bookings?lang=en');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ roomId: 3, ...stay, expectedTotal: 14000 });
  });

  it('список по вкладке, одна бронь и отмена — по своим адресам', async () => {
    const fetch = mockFetch(200, { items: [{ id: 1 }] });
    expect(await listBookings('past', 'ru')).toEqual([{ id: 1 }]);
    await getBooking(5, 'ru');
    await cancelBooking(5, 'ru');
    expect(fetch.mock.calls.map((call) => [String(call[0]), call[1]?.method ?? 'GET'])).toEqual([
      ['/api/bookings?view=past&lang=ru', 'GET'],
      ['/api/bookings/5?lang=ru', 'GET'],
      ['/api/bookings/5/cancel?lang=ru', 'POST'],
    ]);
  });

  it.each(['ROOM_NOT_AVAILABLE', 'QUOTE_CHANGED', 'BOOKING_ALREADY_STARTED'])('ошибка %s приходит как код', async (code) => {
    mockFetch(409, { code, message: 'x' });
    await expect(createBooking({ roomId: 1, ...stay, expectedTotal: 1 }, 'ru')).rejects.toMatchObject({ code, status: 409 });
  });
});

describe('отзыв', () => {
  it('отправляет оценку и текст по адресу брони', async () => {
    const fetch = mockFetch(201, { id: 5 });
    await createReview(5, { rating: 4, comment: 'Тихо' }, 'ru');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/bookings/5/review?lang=ru');
    expect(JSON.parse(String(init?.body))).toEqual({ rating: 4, comment: 'Тихо' });
  });
});
