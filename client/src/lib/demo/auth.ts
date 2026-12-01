// Пароль сюда не передаётся: форма проверяет только его вид, демо-режим его не хранит.
import { AppError, type State, type User } from './model';

export function signUp(
  state: State,
  input: { fullName: string; email: string; isHotelManager: boolean },
): User {
  const email = input.email.trim().toLowerCase();
  if (state.users.some((user) => user.email === email)) throw new AppError('EMAIL_IN_USE');
  const user: User = {
    id: state.nextId++,
    fullName: input.fullName.trim(),
    email,
    role: input.isHotelManager ? 'manager' : 'guest',
    createdAt: new Date().toISOString(),
  };
  state.users.push(user);
  state.sessionUserId = user.id;
  return user;
}

export function signIn(state: State, email: string): User {
  const user = state.users.find((item) => item.email === email.trim().toLowerCase());
  if (!user) throw new AppError('BAD_CREDENTIALS');
  state.sessionUserId = user.id;
  return user;
}

export function signOut(state: State) {
  state.sessionUserId = null;
}
