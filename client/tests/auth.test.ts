import { describe, expect, it } from 'vitest';
import { safeNext, signInSchema, signUpSchema } from '../src/lib/authSchema';
import { signIn, signOut, signUp } from '../src/lib/demo/auth';
import { currentUser } from '../src/lib/demo/model';
import { createDemoState } from '../src/lib/demo/seed';

const TODAY = '2030-06-15';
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

describe('демо-аккаунты', () => {
  it('регистрирует, приводит email к нижнему регистру и входит', () => {
    const state = createDemoState(TODAY);
    const user = signUp(state, input);
    expect([user.email, user.role, currentUser(state)?.id]).toEqual(['anna@example.com', 'guest', user.id]);
    expect(JSON.stringify(state)).not.toContain(input.password);
  });

  it('делает менеджера по отметке и не даёт занять email дважды', () => {
    const state = createDemoState(TODAY);
    expect(signUp(state, { ...input, isHotelManager: true }).role).toBe('manager');
    expect(() => signUp(state, input)).toThrowError('EMAIL_IN_USE');
  });

  it('входит по email и выходит', () => {
    const state = createDemoState(TODAY);
    expect(signIn(state, 'GUEST@staybook.test').fullName).toBe('Анна');
    signOut(state);
    expect(currentUser(state)).toBeUndefined();
    expect(() => signIn(state, 'nobody@staybook.test')).toThrowError('BAD_CREDENTIALS');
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
