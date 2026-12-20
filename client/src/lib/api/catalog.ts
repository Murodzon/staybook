// Каталог из API (раздел 9.4 дизайна) и общий разбор ответов и ошибок.
import { useEffect, useState } from 'react';
import type { Lang } from '../i18n';
import type { Amenity } from '../types';

export type Stay = { checkIn: string; checkOut: string; guests: number };
export type SortOrder = 'price' | 'rating';

export type HotelSummary = {
  id: number;
  name: string;
  city: string;
  shortDescription: string;
  fromPrice: number;
  currency: string;
  avgRating: number | null;
  reviewsCount: number;
};

export type ReviewItem = { id: number; rating: number; comment: string; author: string; createdAt: string };

export type HotelDetails = {
  id: number;
  name: string;
  city: string;
  address: string;
  description: string;
  amenities: Amenity[];
  phone: string;
  whatsapp: string;
  telegram: string;
  avgRating: number | null;
  reviewsCount: number;
  reviews: ReviewItem[];
};

export type RoomOffer = {
  id: number;
  number: string;
  roomType: string;
  capacity: number;
  description: string;
  pricePerNight: number;
  currency: string;
  nights: number;
  totalPrice: number;
};

// Ошибка API: code из ответа ({ code, message }), для сбоя сети — NETWORK.
export class ApiError extends Error {
  // bookings — номера броней, из-за которых менеджеру отказано (ROOM_HAS_BOOKINGS).
  constructor(readonly code: string, readonly status = 0, readonly bookings?: string[]) {
    super(code);
  }
}

const query = (values: Record<string, string | number>) =>
  new URLSearchParams(Object.entries(values).map(([key, value]) => [key, String(value)])).toString();

// Общий запрос к API: cookie входа отправляется сама (тот же адрес сайта).
export async function callJson<T>(url: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const { method = 'GET', body, signal } = options;
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      signal,
      headers: body === undefined ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ApiError('NETWORK');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.code ?? 'INTERNAL', res.status, data?.bookings);
  return data as T;
}

const getJson = <T>(url: string, signal?: AbortSignal) => callJson<T>(url, { signal });

export const searchHotels = (city: string, stay: Stay, lang: Lang, sort: SortOrder, signal?: AbortSignal, amenities: Amenity[] = []) =>
  getJson<{ items: HotelSummary[] }>(
    `/api/hotels?${query({ city, ...stay, lang, sort, ...(amenities.length > 0 && { amenities: amenities.join(',') }) })}`,
    signal,
  ).then((r) => r.items);

export const getHotel = (id: number, lang: Lang, signal?: AbortSignal) =>
  getJson<HotelDetails>(`/api/hotels/${id}?${query({ lang })}`, signal);

export const getRooms = (hotelId: number, stay: Stay, lang: Lang, signal?: AbortSignal) =>
  getJson<{ items: RoomOffer[] }>(`/api/hotels/${hotelId}/rooms?${query({ ...stay, lang })}`, signal).then((r) => r.items);

export type Loaded<T> =
  | { status: 'loading' }
  | { status: 'error'; code: string }
  | { status: 'done'; data: T };

// Загрузка с отменой старого запроса, когда меняются параметры (язык, даты, сортировка).
export function useApi<T>(load: ((signal: AbortSignal) => Promise<T>) | null, deps: unknown[]): Loaded<T> {
  const [result, setResult] = useState<Loaded<T>>({ status: 'loading' });
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    setResult({ status: 'loading' });
    load(controller.signal).then(
      (data) => setResult({ status: 'done', data }),
      (err) => {
        if (controller.signal.aborted) return;
        setResult({ status: 'error', code: err instanceof ApiError ? err.code : 'INTERNAL' });
      },
    );
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return result;
}
