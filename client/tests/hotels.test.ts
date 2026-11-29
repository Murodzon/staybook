import { describe, expect, it } from 'vitest';
import { findCity } from '../src/lib/cities';
import { findHotel, findRooms, searchHotels } from '../src/lib/hotels';
import { makeSearchSchema } from '../src/lib/searchSchema';

describe('поиск по временным данным', () => {
  it('находит отель по городу без учёта регистра', () => {
    expect(searchHotels(' бишкек ', 2, 'ru').map((hotel) => hotel.name)).toEqual(['Ала-Тоо']);
  });

  it('цена «от» учитывает только номера, вмещающие всех гостей', () => {
    expect(searchHotels('Бишкек', 2, 'ru')[0].fromPrice).toBe(3500);
    expect(searchHotels('Бишкек', 3, 'ru')[0].fromPrice).toBe(7200);
  });

  it('не показывает отель, если гостей больше, чем вмещает любой номер', () => {
    expect(searchHotels('Бишкек', 5, 'ru')).toEqual([]);
  });

  it('для неизвестного города возвращает пустой список', () => {
    expect(searchHotels('Нарын', 1, 'ru')).toEqual([]);
  });

  it('переводит название отеля', () => {
    expect(searchHotels('Чолпон-Ата', 2, 'ky')[0].name).toBe('Ысык-Көл Резорт');
    expect(searchHotels('Чолпон-Ата', 2, 'en')[0].name).toBe('Issyk-Kul Resort');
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

describe('страница отеля', () => {
  it('считает итог: ночи × цена за ночь', () => {
    expect(findRooms(1, 2, 4).map((room) => [room.number, room.totalPrice])).toEqual([
      ['101', 14000],
      ['102', 14000],
      ['201', 28800],
    ]);
  });

  it('показывает только номера, вмещающие всех гостей', () => {
    expect(findRooms(1, 3, 1).map((room) => room.number)).toEqual(['201']);
    expect(findRooms(1, 5, 1)).toEqual([]);
  });

  it('цена «от» в списке равна самой дешёвой цене номера', () => {
    expect(searchHotels('Ош', 3, 'ru')[0].fromPrice).toBe(findRooms(3, 3, 1)[0].pricePerNight);
  });

  it('отдаёт отель на выбранном языке, а для неизвестного id — ничего', () => {
    expect(findHotel(1, 'en')?.address).toBe('100 Chuy Avenue');
    expect(findHotel(99, 'ru')).toBeUndefined();
    expect(findHotel(Number('abc'), 'ru')).toBeUndefined();
  });
});
