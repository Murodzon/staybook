// Бронирование в демо-режиме: правила из разделов 10.3, 10.5 и 10.7 дизайна.
// Это только подсказка интерфейса: в настоящей системе всё проверяют сервер и база.
import { nightsBetween } from '../dates';
import type { Lang } from '../i18n';
import { assertStay, unavailableReason, type Stay } from './catalog';
import { AppError, currentUser, pick, type Booking, type State, type User } from './model';

export type Phase = 'upcoming' | 'current' | 'past' | 'cancelled';
export const PHASES: Phase[] = ['upcoming', 'current', 'past', 'cancelled'];

export function phaseOf(booking: Booking, today: string): Phase {
  if (booking.status === 'cancelled') return 'cancelled';
  if (booking.checkIn > today) return 'upcoming';
  return booking.checkOut >= today ? 'current' : 'past';
}

const requireGuest = (state: State): User => {
  const user = currentUser(state);
  if (!user) throw new AppError('UNAUTHORIZED');
  if (user.role !== 'guest') throw new AppError('FORBIDDEN');
  return user;
};

const roomWithHotel = (state: State, roomId: number) => {
  const room = state.rooms.find((item) => item.id === roomId);
  const hotel = state.hotels.find((item) => item.id === room?.hotelId);
  return room && hotel ? { room, hotel } : undefined;
};

export function quote(state: State, roomId: number, stay: Stay, lang: Lang) {
  const found = roomWithHotel(state, roomId);
  if (!found?.room.isActive || !found.hotel.isPublished) throw new AppError('NOT_FOUND');
  const { room, hotel } = found;
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  return {
    hotelId: hotel.id,
    hotelName: pick(hotel.name, lang),
    city: hotel.city,
    roomNumber: room.number,
    roomType: room.roomType,
    nights,
    pricePerNight: room.pricePerNight,
    totalPrice: room.pricePerNight * nights,
    unavailableReason: unavailableReason(state, room, stay),
  };
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newReference = (state: State): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const reference = 'SB-' + Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('');
  return state.bookings.some((booking) => booking.reference === reference) ? newReference(state) : reference;
};

export function createBooking(
  state: State,
  input: Stay & { roomId: number; expectedTotal: number },
  today: string,
): Booking {
  const user = requireGuest(state);
  assertStay(input, today);
  const current = quote(state, input.roomId, input, 'ru');
  if (current.unavailableReason === 'CAPACITY') throw new AppError('GUESTS_OVER_CAPACITY');
  if (current.unavailableReason) throw new AppError('ROOM_NOT_AVAILABLE');
  if (current.totalPrice !== input.expectedTotal) throw new AppError('QUOTE_CHANGED');

  const booking: Booking = {
    id: state.nextId++,
    reference: newReference(state),
    guestId: user.id,
    roomId: input.roomId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    pricePerNight: current.pricePerNight,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };
  state.bookings.push(booking);
  return booking;
}

export function bookingView(state: State, booking: Booking, today: string, lang: Lang) {
  const { room, hotel } = roomWithHotel(state, booking.roomId)!;
  const phase = phaseOf(booking, today);
  const review = state.reviews.find((item) => item.bookingId === booking.id);
  const nights = nightsBetween(booking.checkIn, booking.checkOut);
  return {
    ...booking,
    phase,
    nights,
    totalPrice: booking.pricePerNight * nights,
    hotelId: hotel.id,
    hotelName: pick(hotel.name, lang),
    city: hotel.city,
    roomNumber: room.number,
    roomType: room.roomType,
    canCancel: phase === 'upcoming',
    canReview: booking.status === 'confirmed' && booking.checkOut < today && !review,
    review,
  };
}

export type BookingView = ReturnType<typeof bookingView>;

// Предстоящие — по дате заезда, остальные — от новых к старым.
export function myBookings(state: State, phase: Phase, today: string, lang: Lang): BookingView[] {
  const user = requireGuest(state);
  return state.bookings
    .filter((booking) => booking.guestId === user.id && phaseOf(booking, today) === phase)
    .sort((a, b) =>
      phase === 'upcoming' ? a.checkIn.localeCompare(b.checkIn) : b.checkIn.localeCompare(a.checkIn),
    )
    .map((booking) => bookingView(state, booking, today, lang));
}

// Чужая бронь неотличима от несуществующей.
export function ownBooking(state: State, id: number): Booking {
  const user = requireGuest(state);
  const booking = state.bookings.find((item) => item.id === id && item.guestId === user.id);
  if (!booking) throw new AppError('NOT_FOUND');
  return booking;
}

export function cancelBooking(state: State, id: number, today: string) {
  const booking = ownBooking(state, id);
  if (booking.status === 'cancelled') throw new AppError('BOOKING_ALREADY_CANCELLED');
  if (booking.checkIn <= today) throw new AppError('BOOKING_ALREADY_STARTED');
  booking.status = 'cancelled';
}
