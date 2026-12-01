// ДЕМО-РЕЖИМ: пока нет backend, данные живут в браузере. Поля и коды ошибок взяты из дизайна,
// чтобы позже заменить демо-логику запросами к API.
import type { Lang } from '../i18n';

// Как в базе: русский текст обязателен, переводы — нет.
export type Localized = { ru: string; ky?: string; en?: string };
export const pick = (text: Localized, lang: Lang): string => text[lang]?.trim() || text.ru;

export const AMENITIES = ['wifi', 'parking', 'breakfast'] as const;
export type Amenity = (typeof AMENITIES)[number];
export type Role = 'guest' | 'manager';

export type User = { id: number; fullName: string; email: string; role: Role; createdAt: string };

export type Hotel = {
  id: number;
  city: string;
  name: Localized;
  address: Localized;
  shortDescription: Localized;
  description: Localized;
  amenities: Amenity[];
  isPublished: boolean;
  managerIds: number[];
};

export type Room = {
  id: number;
  hotelId: number;
  number: string;
  roomType: string;
  capacity: number;
  pricePerNight: number;
  isActive: boolean;
};

// Закрытые ночи [from, to).
export type Closure = { id: number; roomId: number; from: string; to: string; reason: string };

export type Booking = {
  id: number;
  reference: string;
  guestId: number;
  roomId: number;
  checkIn: string;
  checkOut: string;
  guests: number;
  pricePerNight: number; // снимок цены на момент брони
  status: 'confirmed' | 'cancelled';
  createdAt: string;
};

export type Review = { id: number; bookingId: number; rating: number; comment: string; createdAt: string };

export type State = {
  version: 1;
  nextId: number;
  sessionUserId: number | null;
  users: User[];
  hotels: Hotel[];
  rooms: Room[];
  closures: Closure[];
  bookings: Booking[];
  reviews: Review[];
};

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'DATES_INVALID'
  | 'GUESTS_OVER_CAPACITY'
  | 'UNAUTHORIZED'
  | 'BAD_CREDENTIALS'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMAIL_IN_USE'
  | 'ROOM_NOT_AVAILABLE'
  | 'QUOTE_CHANGED'
  | 'BOOKING_ALREADY_CANCELLED'
  | 'BOOKING_ALREADY_STARTED'
  | 'REVIEW_NOT_ALLOWED'
  | 'REVIEW_DUPLICATE'
  | 'ROOM_NUMBER_TAKEN'
  | 'ROOM_HAS_BOOKINGS'
  | 'CLOSURE_OVERLAP';

export class AppError extends Error {
  constructor(public code: ErrorCode, public details?: string[]) {
    super(code);
  }
}

export const currentUser = (state: State): User | undefined =>
  state.users.find((user) => user.id === state.sessionUserId);
