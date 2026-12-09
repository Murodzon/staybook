import { describe, expect, it } from 'vitest';
import { findCity } from '../src/lib/cities';
import { makeSearchSchema } from '../src/lib/searchSchema';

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
