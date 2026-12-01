import { describe, expect, it } from 'vitest';
import { signIn } from '../src/lib/demo/auth';
import { cancelBooking, createBooking, myBookings, ownBooking, PHASES, quote } from '../src/lib/demo/bookings';
import { findRooms } from '../src/lib/demo/catalog';
import { createDemoState } from '../src/lib/demo/seed';

const TODAY = '2030-06-15';
const order = { roomId: 1, checkIn: '2030-09-01', checkOut: '2030-09-05', guests: 2, expectedTotal: 14000 };
const asGuest = (email = 'guest@staybook.test') => {
  const state = createDemoState(TODAY);
  signIn(state, email);
  return state;
};

describe('создание брони', () => {
  it('создаёт бронь с номером SB- и снимком цены', () => {
    const state = asGuest();
    const booking = createBooking(state, order, TODAY);
    expect(booking.reference).toMatch(/^SB-[A-HJ-NP-Z2-9]{6}$/);
    state.rooms[0].pricePerNight = 9999;
    expect(myBookings(state, 'upcoming', TODAY, 'ru').find((item) => item.id === booking.id)?.totalPrice).toBe(14000);
  });

  it('не даёт забронировать те же ночи, но разрешает стык', () => {
    const state = asGuest();
    createBooking(state, order, TODAY);
    expect(() => createBooking(state, { ...order, checkIn: '2030-09-04', checkOut: '2030-09-06', expectedTotal: 7000 }, TODAY))
      .toThrowError('ROOM_NOT_AVAILABLE');
    expect(() => createBooking(state, { ...order, checkIn: '2030-09-05', checkOut: '2030-09-08', expectedTotal: 10500 }, TODAY))
      .not.toThrow();
  });

  it.each([
    ['заезд вчера', { checkIn: '2030-06-14', checkOut: '2030-06-16' }, 'DATES_INVALID'],
    ['выезд в день заезда', { checkOut: '2030-09-01' }, 'DATES_INVALID'],
    ['больше 30 ночей', { checkOut: '2030-10-02' }, 'DATES_INVALID'],
    ['слишком много гостей', { guests: 3 }, 'GUESTS_OVER_CAPACITY'],
    ['изменившаяся цена', { expectedTotal: 1 }, 'QUOTE_CHANGED'],
    ['несуществующий номер', { roomId: 99 }, 'NOT_FOUND'],
  ])('отклоняет: %s', (_name, change, code) => {
    expect(() => createBooking(asGuest(), { ...order, ...change }, TODAY)).toThrowError(code);
  });

  it('требует входа гостем', () => {
    expect(() => createBooking(createDemoState(TODAY), order, TODAY)).toThrowError('UNAUTHORIZED');
    expect(() => createBooking(asGuest('manager@staybook.test'), order, TODAY)).toThrowError('FORBIDDEN');
  });
});

describe('мои бронирования', () => {
  it('раскладывает брони по вкладкам', () => {
    const state = asGuest();
    expect(PHASES.map((phase) => myBookings(state, phase, TODAY, 'ru').length)).toEqual([1, 0, 1, 1]);
  });

  it('чужую бронь не показывает', () => {
    expect(() => ownBooking(asGuest(), 2)).toThrowError('NOT_FOUND');
  });

  it('отменяет будущую бронь один раз и освобождает номер', () => {
    const state = asGuest();
    const dates = { checkIn: '2030-07-16', checkOut: '2030-07-17', guests: 2 };
    expect(findRooms(state, 1, dates).map((room) => room.number)).not.toContain('101');
    cancelBooking(state, 3, TODAY);
    expect(findRooms(state, 1, dates).map((room) => room.number)).toContain('101');
    expect(() => cancelBooking(state, 3, TODAY)).toThrowError('BOOKING_ALREADY_CANCELLED');
  });

  it('не отменяет бронь, когда заезд наступил', () => {
    const state = asGuest('guest2@staybook.test');
    expect(() => cancelBooking(state, 2, TODAY)).toThrowError('BOOKING_ALREADY_STARTED');
  });

  it('расчёт объясняет, почему номер недоступен', () => {
    const state = asGuest();
    expect(quote(state, 1, { checkIn: '2030-07-16', checkOut: '2030-07-17', guests: 2 }, 'ru').unavailableReason).toBe('BOOKED');
  });
});
