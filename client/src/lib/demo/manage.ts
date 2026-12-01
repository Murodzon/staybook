// Кабинет менеджера в демо-режиме: правила из разделов 10.8 и 10.9 дизайна.
import { overlaps } from './catalog';
import { AppError, currentUser, type Booking, type Hotel, type State, type User } from './model';

const requireManager = (state: State): User => {
  const user = currentUser(state);
  if (!user) throw new AppError('UNAUTHORIZED');
  if (user.role !== 'manager') throw new AppError('FORBIDDEN');
  return user;
};

export function myHotels(state: State) {
  const user = requireManager(state);
  return state.hotels.filter((hotel) => hotel.managerIds.includes(user.id));
}

// Чужой отель неотличим от несуществующего.
export function ownHotel(state: State, hotelId: number): Hotel {
  const hotel = myHotels(state).find((item) => item.id === hotelId);
  if (!hotel) throw new AppError('NOT_FOUND');
  return hotel;
}

export function ownRoom(state: State, roomId: number) {
  const room = state.rooms.find((item) => item.id === roomId);
  if (!room) throw new AppError('NOT_FOUND');
  ownHotel(state, room.hotelId);
  return room;
}

export type HotelInput = Omit<Hotel, 'id' | 'managerIds'>;

export function createHotel(state: State, input: HotelInput): Hotel {
  const user = requireManager(state);
  const hotel: Hotel = { ...input, id: state.nextId++, managerIds: [user.id] };
  state.hotels.push(hotel);
  return hotel;
}

export function updateHotel(state: State, hotelId: number, input: HotelInput) {
  Object.assign(ownHotel(state, hotelId), input);
}

export type RoomInput = {
  number: string;
  roomType: string;
  capacity: number;
  pricePerNight: number;
  isActive: boolean;
};

const assertFreeNumber = (state: State, hotelId: number, number: string, exceptId?: number) => {
  const taken = state.rooms.some(
    (room) => room.hotelId === hotelId && room.id !== exceptId && room.number === number,
  );
  if (taken) throw new AppError('ROOM_NUMBER_TAKEN');
};

export function createRoom(state: State, hotelId: number, input: RoomInput) {
  ownHotel(state, hotelId);
  assertFreeNumber(state, hotelId, input.number);
  const room = { ...input, id: state.nextId++, hotelId };
  state.rooms.push(room);
  return room;
}

// Подтверждённые брони, которые ещё не закончились.
const activeBookings = (state: State, roomId: number, today: string): Booking[] =>
  state.bookings.filter(
    (booking) => booking.roomId === roomId && booking.status === 'confirmed' && booking.checkOut > today,
  );

// Менеджер не может «тихо» сломать подтверждённую бронь. Новая цена действует только на новые брони.
export function updateRoom(state: State, roomId: number, input: RoomInput, today: string) {
  const room = ownRoom(state, roomId);
  assertFreeNumber(state, room.hotelId, input.number, room.id);
  const active = activeBookings(state, roomId, today);
  const breaking = active.filter(
    (booking) => !input.isActive || (input.capacity < room.capacity && booking.guests > input.capacity),
  );
  if (breaking.length) throw new AppError('ROOM_HAS_BOOKINGS', breaking.map((booking) => booking.reference));
  Object.assign(room, input);
}

export function addClosure(
  state: State,
  roomId: number,
  input: { from: string; to: string; reason: string },
  today: string,
) {
  ownRoom(state, roomId);
  if (!input.from || !input.to || input.from < today || input.to <= input.from) throw new AppError('DATES_INVALID');
  const conflicts = activeBookings(state, roomId, today).filter((booking) =>
    overlaps(booking.checkIn, booking.checkOut, input.from, input.to),
  );
  if (conflicts.length) throw new AppError('ROOM_HAS_BOOKINGS', conflicts.map((booking) => booking.reference));
  if (state.closures.some((item) => item.roomId === roomId && overlaps(item.from, item.to, input.from, input.to))) {
    throw new AppError('CLOSURE_OVERLAP');
  }
  state.closures.push({ ...input, reason: input.reason.trim(), id: state.nextId++, roomId });
}

export function removeClosure(state: State, closureId: number) {
  const closure = state.closures.find((item) => item.id === closureId);
  if (!closure) throw new AppError('NOT_FOUND');
  ownRoom(state, closure.roomId);
  state.closures = state.closures.filter((item) => item.id !== closureId);
}

export type BookingFilters = {
  status?: string;
  roomId?: string;
  checkInFrom?: string;
  checkInTo?: string;
  q?: string;
};

export function hotelBookings(state: State, hotelId: number, filters: BookingFilters) {
  ownHotel(state, hotelId);
  const q = filters.q?.trim().toLowerCase();
  return state.bookings
    .flatMap((booking) => {
      const room = state.rooms.find((item) => item.id === booking.roomId);
      if (room?.hotelId !== hotelId) return [];
      const guest = state.users.find((user) => user.id === booking.guestId)!;
      return [{ ...booking, roomNumber: room.number, guestName: guest.fullName, guestEmail: guest.email }];
    })
    .filter(
      (row) =>
        (!filters.status || row.status === filters.status) &&
        (!filters.roomId || row.roomId === Number(filters.roomId)) &&
        (!filters.checkInFrom || row.checkIn >= filters.checkInFrom) &&
        (!filters.checkInTo || row.checkIn <= filters.checkInTo) &&
        (!q || [row.reference, row.guestName, row.guestEmail].some((text) => text.toLowerCase().includes(q))),
    )
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
}
