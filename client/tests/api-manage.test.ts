// Кабинет менеджера на сайте: проверка форм и запросы к API (fetch подменён).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addClosure, createHotel, fromRow, hotelBookings, toPayload, updateRoom } from '../src/lib/api/manage';
import { hotelSchema, roomSchema, toHotelForm, toHotelInput } from '../src/lib/manageSchema';

const mockFetch = (status: number, body: unknown) => {
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
afterEach(() => vi.unstubAllGlobals());

const form = { ...toHotelForm(), city: 'osh', name: 'Новый', address: 'ул. 1', shortDescription: 'Кратко' };
const input = toHotelInput(hotelSchema.parse(form));
const room = { number: '101', roomType: 'Standard', capacity: 2, pricePerNight: 3500, isActive: true };

describe('формы', () => {
  it('город приводится к русскому, пустые переводы уходят пустыми строками', () => {
    expect(toPayload(input)).toMatchObject({ city: 'Ош', name: 'Новый', nameKy: '', nameEn: '', description: '' });
  });

  it('ответ сервера превращается обратно в тексты по языкам', () => {
    const hotel = fromRow({ id: 5, ...toPayload(input), nameEn: 'New' });
    expect(hotel.name).toEqual({ ru: 'Новый', en: 'New' });
    expect(hotel.address).toEqual({ ru: 'ул. 1' });
  });

  it('не принимает пустую цену и вместимость вне 1–20', () => {
    expect(roomSchema.safeParse({ ...room, pricePerNight: '' }).success).toBe(false);
    expect(roomSchema.safeParse({ ...room, capacity: '21' }).success).toBe(false);
  });
});

describe('запросы', () => {
  it('новый отель отправляется на свой адрес', async () => {
    const fetch = mockFetch(201, { id: 5, ...toPayload(input) });
    expect((await createHotel(input)).id).toBe(5);
    expect(fetch.mock.calls[0][0]).toBe('/api/manage/hotels');
  });

  it('обозначение номера при изменении не отправляется', async () => {
    const fetch = mockFetch(200, {});
    await updateRoom(1, room);
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).not.toHaveProperty('number');
  });

  it('отказ из-за броней несёт их номера', async () => {
    mockFetch(409, { code: 'ROOM_HAS_BOOKINGS', bookings: ['SB-1'] });
    await expect(addClosure(1, { from: '2030-01-01', to: '2030-01-02', reason: '' })).rejects.toMatchObject({
      code: 'ROOM_HAS_BOOKINGS',
      bookings: ['SB-1'],
    });
  });

  it('пустые фильтры броней не попадают в адрес', async () => {
    const fetch = mockFetch(200, { items: [], total: 0 });
    await hotelBookings(1, { status: '', q: 'анна' });
    const url = new URL(String(fetch.mock.calls[0][0]), 'http://x');
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: 'анна', pageSize: '100' });
  });
});
