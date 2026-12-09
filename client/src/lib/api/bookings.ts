// Брони гостя через настоящий API (разделы 9.4 и 9.5 дизайна).
import type { Lang } from '../i18n';
import { callJson, type Stay } from './catalog';

export type Phase = 'upcoming' | 'current' | 'past' | 'cancelled';
export const PHASES: Phase[] = ['upcoming', 'current', 'past', 'cancelled'];

export type Quote = {
  roomId: number;
  hotelId: number;
  hotelName: string;
  city: string;
  roomNumber: string;
  roomType: string;
  nights: number;
  pricePerNight: number;
  totalPrice: number;
  available: boolean;
  unavailableReason: 'CAPACITY' | 'BOOKED' | 'CLOSED' | null;
};

export type ApiBooking = {
  id: number;
  reference: string;
  status: 'confirmed' | 'cancelled';
  phase: Phase;
  hotel: { id: number; name: string; city: string };
  room: { id: number; number: string; type: string };
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  pricePerNight: number;
  totalPrice: number;
  canCancel: boolean;
  canReview: boolean;
  review: { rating: number; comment: string; createdAt: string } | null;
  createdAt: string;
};

const q = (lang: Lang) => `lang=${lang}`;

export const getQuote = (roomId: number, stay: Stay, lang: Lang, signal?: AbortSignal) =>
  callJson<Quote>(
    `/api/rooms/${roomId}/quote?${new URLSearchParams({ checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(stay.guests), lang })}`,
    { signal },
  );

export const createBooking = (input: Stay & { roomId: number; expectedTotal: number }, lang: Lang) =>
  callJson<ApiBooking>(`/api/bookings?${q(lang)}`, { method: 'POST', body: input });

export const listBookings = (view: Phase, lang: Lang, signal?: AbortSignal) =>
  callJson<{ items: ApiBooking[] }>(`/api/bookings?view=${view}&${q(lang)}`, { signal }).then((r) => r.items);

export const getBooking = (id: number, lang: Lang, signal?: AbortSignal) =>
  callJson<ApiBooking>(`/api/bookings/${id}?${q(lang)}`, { signal });

export const createReview = (id: number, review: { rating: number; comment: string }, lang: Lang) =>
  callJson<ApiBooking>(`/api/bookings/${id}/review?${q(lang)}`, { method: 'POST', body: review });

export const cancelBooking = (id: number, lang: Lang) =>
  callJson<ApiBooking>(`/api/bookings/${id}/cancel?${q(lang)}`, { method: 'POST' });
