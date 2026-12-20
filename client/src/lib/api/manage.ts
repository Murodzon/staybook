// Кабинет менеджера через API (раздел 9.6 дизайна).
import { useCallback, useEffect, useState } from 'react';
import type { Amenity, Localized } from '../types';
import { ApiError, callJson } from './catalog';

export type HotelInput = {
  city: string;
  name: Localized;
  address: Localized;
  shortDescription: Localized;
  description: Localized;
  amenities: Amenity[];
  isPublished: boolean;
  phone: string;
  whatsapp: string;
  telegram: string;
};
export type Hotel = HotelInput & { id: number };

export type RoomInput = { number: string; roomType: string; capacity: number; pricePerNight: number; isActive: boolean };
export type Room = RoomInput & { id: number; hotelId: number };

export type Closure = { id: number; roomId: number; from: string; to: string; reason: string };

export type HotelBooking = {
  id: number;
  reference: string;
  status: 'confirmed' | 'cancelled';
  guests: number;
  totalPrice: number;
  roomId: number;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  guestName: string;
  guestEmail: string;
};

const TEXTS = ['name', 'address', 'shortDescription', 'description'] as const;
type Flat = Record<string, any>;

// Сервер хранит переводы отдельными полями (nameKy, nameEn), формы — объектом { ru, ky, en }.
export const toPayload = (input: HotelInput) => ({
  city: input.city,
  amenities: input.amenities,
  isPublished: input.isPublished,
  phone: input.phone,
  whatsapp: input.whatsapp,
  telegram: input.telegram,
  ...Object.fromEntries(
    TEXTS.flatMap((field) => [
      [field, input[field].ru],
      [`${field}Ky`, input[field].ky ?? ''],
      [`${field}En`, input[field].en ?? ''],
    ]),
  ),
});

export const fromRow = (row: Flat): Hotel => ({
  id: row.id,
  city: row.city,
  amenities: row.amenities || [],
  isPublished: Boolean(row.isPublished),
  phone: row.phone ?? '',
  whatsapp: row.whatsapp ?? '',
  telegram: row.telegram ?? '',
  ...(Object.fromEntries(
    TEXTS.map((field) => [
      field,
      { ru: row[field], ...(row[`${field}Ky`] && { ky: row[`${field}Ky`] }), ...(row[`${field}En`] && { en: row[`${field}En`] }) },
    ]),
  ) as Pick<Hotel, (typeof TEXTS)[number]>),
});

const BASE = '/api/manage';
const items = <T>(url: string, signal?: AbortSignal) => callJson<{ items: T[] }>(url, { signal }).then((r) => r.items);

export const myHotels = (signal?: AbortSignal) => items<Flat>(`${BASE}/hotels`, signal).then((rows) => rows.map(fromRow));
export const createHotel = (input: HotelInput) =>
  callJson<Flat>(`${BASE}/hotels`, { method: 'POST', body: toPayload(input) }).then(fromRow);
export const updateHotel = (id: number, input: HotelInput) =>
  callJson<Flat>(`${BASE}/hotels/${id}`, { method: 'PATCH', body: toPayload(input) }).then(fromRow);

export const hotelRooms = (hotelId: number, signal?: AbortSignal) => items<Room>(`${BASE}/hotels/${hotelId}/rooms`, signal);
export const createRoom = (hotelId: number, input: RoomInput) =>
  callJson<Room>(`${BASE}/hotels/${hotelId}/rooms`, { method: 'POST', body: input });
export const getRoom = (id: number, signal?: AbortSignal) => callJson<Room>(`${BASE}/rooms/${id}`, { signal });
// Обозначение номера не меняется, поэтому не отправляется.
export const updateRoom = (id: number, { roomType, capacity, pricePerNight, isActive }: RoomInput) =>
  callJson<Room>(`${BASE}/rooms/${id}`, { method: 'PATCH', body: { roomType, capacity, pricePerNight, isActive } });

export const roomClosures = (roomId: number, signal?: AbortSignal) => items<Closure>(`${BASE}/rooms/${roomId}/closures`, signal);
export const addClosure = (roomId: number, input: { from: string; to: string; reason: string }) =>
  callJson<Closure>(`${BASE}/rooms/${roomId}/closures`, { method: 'POST', body: input });
export const removeClosure = (id: number) => callJson<null>(`${BASE}/closures/${id}`, { method: 'DELETE' });

export type BookingFilters = Partial<Record<'status' | 'roomId' | 'checkInFrom' | 'checkInTo' | 'q', string>>;

export const hotelBookings = (hotelId: number, filters: BookingFilters, signal?: AbortSignal) => {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  query.set('pageSize', '100');
  return callJson<{ items: HotelBooking[]; total: number }>(`${BASE}/hotels/${hotelId}/bookings?${query}`, { signal });
};

// Загрузка с повтором после изменения: прежние данные остаются на экране, формы не пересоздаются.
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string>();
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (next) => {
        setData(() => next);
        setError(undefined);
      },
      (err) => {
        if (!controller.signal.aborted) setError(err instanceof ApiError ? err.code : 'INTERNAL');
      },
    );
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);
  const reload = useCallback(() => setVersion((n) => n + 1), []);
  return { data, error, reload };
}
