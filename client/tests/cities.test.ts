import { describe, expect, it } from 'vitest';
import { matchCities } from '../src/lib/cities';

const names = (text: string) => matchCities(text).map((city) => city.value);

describe('список городов', () => {
  it('пустое поле — все города', () => expect(names('')).toEqual(['Бишкек', 'Чолпон-Ата', 'Ош']));
  it('сужается по мере набора', () => expect(names('чол')).toEqual(['Чолпон-Ата']));
  it('понимает название на другом языке', () => expect(names('bish')).toEqual(['Бишкек']));
  it('выбранный город не прячет остальные', () => expect(names('Ош')).toHaveLength(3));
  it('незнакомый город — пустой список', () => expect(names('Париж')).toEqual([]));
});
