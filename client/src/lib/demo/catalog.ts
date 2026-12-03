// Каталог в демо-режиме: те же правила, что у будущего API (разделы 9.4 и 11 дизайна).
import { addDays, nightsBetween } from '../dates';
import type { Lang } from '../i18n';
import { AppError, pick, type Amenity, type Room, type State } from './model';

export type Stay = { checkIn: string; checkOut: string; guests: number };
export type UnavailableReason = 'CAPACITY' | 'BOOKED' | 'CLOSED';

export function assertStay({ checkIn, checkOut }: Stay, today: string) {
  const valid =
    checkIn >= today &&
    checkIn <= addDays(today, 365) &&
    checkOut > checkIn &&
    nightsBetween(checkIn, checkOut) <= 30;
  if (!valid) throw new AppError('DATES_INVALID');
}

// Полуоткрытые интервалы [заезд, выезд): в день выезда номер уже свободен.
export const overlaps = (aFrom: string, aTo: string, bFrom: string, bTo: string) => aFrom < bTo && bFrom < aTo;

export function unavailableReason(state: State, room: Room, stay: Stay): UnavailableReason | null {
  if (stay.guests > room.capacity) return 'CAPACITY';
  if (bookedInDemo(state, room.id, stay)) return 'BOOKED';
  const closed = state.closures.some(
    (closure) => closure.roomId === room.id && overlaps(closure.from, closure.to, stay.checkIn, stay.checkOut),
  );
  return closed ? 'CLOSED' : null;
}

// Сайт берёт номера из API, а брони пока живут в браузере: API о них не знает,
// поэтому занятые в демо-режиме номера страница отеля убирает сама.
export const bookedInDemo = (state: State, roomId: number, stay: Pick<Stay, 'checkIn' | 'checkOut'>) =>
  state.bookings.some(
    (booking) =>
      booking.roomId === roomId &&
      booking.status === 'confirmed' &&
      overlaps(booking.checkIn, booking.checkOut, stay.checkIn, stay.checkOut),
  );

export function hotelReviews(state: State, hotelId: number) {
  return state.reviews
    .flatMap((review) => {
      const booking = state.bookings.find((item) => item.id === review.bookingId);
      const room = state.rooms.find((item) => item.id === booking?.roomId);
      if (!booking || room?.hotelId !== hotelId) return [];
      const author = state.users.find((user) => user.id === booking.guestId)?.fullName ?? '—';
      return [{ ...review, author }];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function hotelRating(state: State, hotelId: number) {
  const reviews = hotelReviews(state, hotelId);
  const sum = reviews.reduce((total, review) => total + review.rating, 0);
  return {
    reviewsCount: reviews.length,
    avgRating: reviews.length ? Math.round((sum / reviews.length) * 10) / 10 : null,
  };
}

// Свободные и вмещающие всех гостей номера, от дешёвых к дорогим.
export function findRooms(state: State, hotelId: number, stay: Stay) {
  const nights = nightsBetween(stay.checkIn, stay.checkOut);
  return state.rooms
    .filter((room) => room.hotelId === hotelId && room.isActive && !unavailableReason(state, room, stay))
    .map((room) => ({ ...room, totalPrice: room.pricePerNight * nights }))
    .sort((a, b) => a.pricePerNight - b.pricePerNight);
}

export type SortOrder = 'price' | 'rating';

export function searchHotels(state: State, city: string, stay: Stay, lang: Lang, sort: SortOrder = 'price') {
  const wanted = city.trim().toLowerCase();
  const items = state.hotels
    .filter((hotel) => hotel.isPublished && hotel.city.toLowerCase() === wanted)
    .flatMap((hotel) => {
      const rooms = findRooms(state, hotel.id, stay);
      if (rooms.length === 0) return [];
      return [
        {
          id: hotel.id,
          name: pick(hotel.name, lang),
          city: hotel.city,
          shortDescription: pick(hotel.shortDescription, lang),
          fromPrice: rooms[0].pricePerNight,
          ...hotelRating(state, hotel.id),
        },
      ];
    });
  return items.sort((a, b) =>
    sort === 'rating' ? (b.avgRating ?? 0) - (a.avgRating ?? 0) : a.fromPrice - b.fromPrice,
  );
}

export type HotelSummary = ReturnType<typeof searchHotels>[number];

export function findHotel(state: State, id: number, lang: Lang) {
  const hotel = state.hotels.find((item) => item.id === id && item.isPublished);
  if (!hotel) return undefined;
  return {
    id: hotel.id,
    city: hotel.city,
    name: pick(hotel.name, lang),
    address: pick(hotel.address, lang),
    description: pick(hotel.description, lang),
    amenities: hotel.amenities as Amenity[],
    ...hotelRating(state, hotel.id),
  };
}
