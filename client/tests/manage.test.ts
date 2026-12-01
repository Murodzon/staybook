import { describe, expect, it } from 'vitest';
import { signIn } from '../src/lib/demo/auth';
import { findRooms, searchHotels } from '../src/lib/demo/catalog';
import {
  addClosure, createHotel, createRoom, hotelBookings, myHotels, ownHotel, removeClosure, updateRoom,
} from '../src/lib/demo/manage';
import { createDemoState } from '../src/lib/demo/seed';
import { hotelSchema, roomSchema, toHotelForm, toHotelInput } from '../src/lib/manageSchema';

const TODAY = '2030-06-15';
const asManager = (email = 'manager@staybook.test') => {
  const state = createDemoState(TODAY);
  signIn(state, email);
  return state;
};
const room101 = { number: '101', roomType: 'Standard', capacity: 2, pricePerNight: 3500, isActive: true };
const stay = { checkIn: '2030-09-01', checkOut: '2030-09-05', guests: 2 };

describe('доступ менеджера', () => {
  it('видит только свои отели, а чужой «не найден»', () => {
    const state = asManager();
    expect(myHotels(state).map((hotel) => hotel.id)).toEqual([1]);
    expect(() => ownHotel(state, 3)).toThrowError('NOT_FOUND');
    expect(() => updateRoom(state, 7, room101, TODAY)).toThrowError('NOT_FOUND');
    expect(() => hotelBookings(state, 3, {})).toThrowError('NOT_FOUND');
  });

  it('гостя в кабинет не пускает', () => {
    expect(() => myHotels(asManager('guest@staybook.test'))).toThrowError('FORBIDDEN');
  });
});

describe('отель и номера', () => {
  it('новый отель с номером появляется в поиске, город приводится к русскому', () => {
    const state = asManager();
    const form = { ...toHotelForm(), city: 'osh', name: 'Новый', address: 'ул. 1', shortDescription: 'Кратко' };
    const hotel = createHotel(state, toHotelInput(hotelSchema.parse(form)));
    createRoom(state, hotel.id, room101);
    expect(hotel.city).toBe('Ош');
    expect(hotel.name).toEqual({ ru: 'Новый' });
    expect(searchHotels(state, 'Ош', stay, 'en').map((item) => item.name)).toContain('Новый');
  });

  it('не принимает пустую цену и вместимость вне 1–20', () => {
    expect(roomSchema.safeParse({ ...room101, pricePerNight: '' }).success).toBe(false);
    expect(roomSchema.safeParse({ ...room101, capacity: '21' }).success).toBe(false);
  });

  it('не даёт повторить обозначение номера', () => {
    expect(() => createRoom(asManager(), 1, room101)).toThrowError('ROOM_NUMBER_TAKEN');
  });

  it('новая цена не меняет старые брони', () => {
    const state = asManager();
    updateRoom(state, 1, { ...room101, pricePerNight: 5000 }, TODAY);
    expect(hotelBookings(state, 1, { roomId: '1' }).every((row) => row.pricePerNight === 3500)).toBe(true);
    expect(findRooms(state, 1, stay).find((room) => room.id === 1)?.totalPrice).toBe(20000);
  });

  it('не выключает номер и не уменьшает вместимость, если это сломает бронь', () => {
    const state = asManager();
    expect(() => updateRoom(state, 1, { ...room101, isActive: false }, TODAY)).toThrowError('ROOM_HAS_BOOKINGS');
    expect(() => updateRoom(state, 1, { ...room101, capacity: 1 }, TODAY)).toThrowError('ROOM_HAS_BOOKINGS');
  });
});

describe('закрытия номера', () => {
  const closure = { from: '2030-09-01', to: '2030-09-03', reason: 'Ремонт' };

  it('закрывает номер и снимает закрытие', () => {
    const state = asManager();
    addClosure(state, 1, closure, TODAY);
    expect(findRooms(state, 1, stay).map((room) => room.number)).not.toContain('101');
    removeClosure(state, state.closures[0].id);
    expect(findRooms(state, 1, stay).map((room) => room.number)).toContain('101');
  });

  it('не пересекает другое закрытие и бронь, называя мешающие брони', () => {
    const state = asManager();
    addClosure(state, 1, closure, TODAY);
    expect(() => addClosure(state, 1, closure, TODAY)).toThrowError('CLOSURE_OVERLAP');
    try {
      addClosure(state, 1, { from: '2030-07-16', to: '2030-07-18', reason: '' }, TODAY);
      expect.unreachable();
    } catch (err) {
      expect(err).toMatchObject({ code: 'ROOM_HAS_BOOKINGS', details: ['SB-DEMC44'] });
    }
  });

  it('не принимает прошедшие и перевёрнутые даты', () => {
    const state = asManager();
    expect(() => addClosure(state, 1, { ...closure, from: '2030-06-01' }, TODAY)).toThrowError('DATES_INVALID');
    expect(() => addClosure(state, 1, { ...closure, to: closure.from }, TODAY)).toThrowError('DATES_INVALID');
  });
});

describe('брони отеля', () => {
  it('фильтрует по статусу и гостю', () => {
    const state = asManager();
    expect(hotelBookings(state, 1, { status: 'cancelled' }).map((row) => row.reference)).toEqual(['SB-DEME66']);
    expect(hotelBookings(state, 1, { q: 'борис' }).every((row) => row.guestName === 'Борис')).toBe(true);
  });
});
