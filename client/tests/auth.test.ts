import { describe, expect, it } from 'vitest';
import { safeNext, signInSchema, signUpSchema } from '../src/lib/authSchema';

const input = { fullName: 'Анна Нова', email: ' Anna@Example.com ', password: 'abc12345', isHotelManager: false };

describe('проверка полей', () => {
  it('принимает правильные данные и обрезает пробелы в email', () => {
    expect(signUpSchema.parse(input).email).toBe('Anna@Example.com');
  });

  it.each(['abc1234', 'abcdefgh', '12345678'])('не принимает пароль %s', (password) => {
    expect(signUpSchema.safeParse({ ...input, password }).success).toBe(false);
  });

  it('принимает кириллицу в пароле', () => {
    expect(signUpSchema.safeParse({ ...input, password: 'пароль123' }).success).toBe(true);
  });

  it('при входе требует email и пароль', () => {
    const result = signInSchema.safeParse({ email: 'нет', password: '' });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(['errEmail', 'errPasswordEmpty']);
  });
});

describe('возврат после входа', () => {
  it('разрешает только адрес внутри сайта', () => {
    expect(safeNext('/checkout?roomId=1')).toBe('/checkout?roomId=1');
    for (const bad of [null, '', 'https://example.com', '//example.com', '/\\example.com']) {
      expect(safeNext(bad)).toBeNull();
    }
  });
});
