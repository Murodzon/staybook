import { describe, expect, it } from 'vitest';
import { findCity } from '../src/lib/cities';
import { findHotel, findRooms, searchHotels } from '../src/lib/demo/catalog';
import { createDemoState } from '../src/lib/demo/seed';
import { makeSearchSchema } from '../src/lib/searchSchema';

const TODAY = '2030-06-15';
const state = createDemoState(TODAY);
// Даты, на которые в демо-данных нет броней.
const stay = (guests: number) => ({ checkIn: '2030-09-01', checkOut: '2030-09-05', guests });

describe('поиск по демо-данным', () => {
  it('находит отель по городу без учёта регистра', () => {
    expect(searchHotels(state, ' бишкек ', stay(2), 'ru').map((hotel) => hotel.name)).toEqual(['Ала-Тоо']);
  });

  it('цена «от» учитывает только номера, вмещающие всех гостей', () => {
    expect(searchHotels(state, 'Бишкек', stay(2), 'ru')[0].fromPrice).toBe(3500);
    expect(searchHotels(state, 'Бишкек', stay(3), 'ru')[0].fromPrice).toBe(7200);
  });

  it('не показывает отель без подходящего номера и скрытый отель', () => {
    expect(searchHotels(state, 'Бишкек', stay(5), 'ru')).toEqual([]);
    const hidden = createDemoState(TODAY);
    hidden.hotels[0].isPublished = false;
    expect(searchHotels(hidden, 'Бишкек', stay(2), 'ru')).toEqual([]);
    expect(findHotel(hidden, 1, 'ru')).toBeUndefined();
  });

  it('берёт перевод, а без него — русский текст', () => {
    expect(searchHotels(state, 'Чолпон-Ата', stay(2), 'ky')[0].name).toBe('Ысык-Көл Резорт');
    const draft = createDemoState(TODAY);
    draft.hotels[1].name = { ru: 'Только по-русски', en: '  ' };
    expect(findHotel(draft, 2, 'en')?.name).toBe('Только по-русски');
  });

  it('считает рейтинг по отзывам', () => {
    expect(findHotel(state, 1, 'ru')).toMatchObject({ avgRating: 5, reviewsCount: 1 });
    expect(findHotel(state, 3, 'ru')).toMatchObject({ avgRating: null, reviewsCount: 0 });
  });
});

describe('свободные номера', () => {
  const numbers = (checkIn: string, checkOut: string) =>
    findRooms(state, 1, { checkIn, checkOut, guests: 2 }).map((room) => room.number);

  // В демо-данных номер 101 занят с 15 по 19 июля 2030 (через 30–34 дня).
  it('скрывает занятый номер', () => {
    expect(numbers('2030-07-16', '2030-07-17')).toEqual(['102', '201']);
  });

  it('разрешает заезд в день выезда и выезд в день заезда', () => {
    expect(numbers('2030-07-19', '2030-07-20')).toContain('101');
    expect(numbers('2030-07-14', '2030-07-15')).toContain('101');
  });

  it('отменённая бронь не занимает номер', () => {
    expect(numbers('2030-06-29', '2030-07-02')).toContain('201');
  });

  it('скрывает закрытый и выключенный номер', () => {
    const draft = createDemoState(TODAY);
    draft.closures.push({ id: 1, roomId: 1, from: '2030-09-02', to: '2030-09-03', reason: '' });
    draft.rooms[1].isActive = false;
    expect(findRooms(draft, 1, stay(2)).map((room) => room.number)).toEqual(['201']);
  });

  it('считает итог: ночи × цена за ночь', () => {
    expect(findRooms(state, 1, stay(2)).map((room) => room.totalPrice)).toEqual([14000, 14000, 28800]);
  });
});

describe('название города на разных языках', () => {
  it.each([
    ['Osh', 'Ош'],
    ['bishkek', 'Бишкек'],
    ['Cholpon-Ata', 'Чолпон-Ата'],
    ['  ОШ ', 'Ош'],
  ])('%s → %s', (typed, expected) => {
    expect(findCity(typed)?.value).toBe(expected);
  });

  it('не угадывает незнакомый город', () => {
    expect(findCity('Нарын')).toBeUndefined();
  });
});

describe('адрес без параметров', () => {
  it('даёт ключ перевода, а не служебный текст библиотеки', () => {
    const result = makeSearchSchema().safeParse({});
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['errCity', 'errDate', 'errDate', 'errGuests']);
  });
});
