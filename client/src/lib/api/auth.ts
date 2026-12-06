// Вход и регистрация через настоящий API (раздел 9.3 дизайна). Токен лежит в httpOnly cookie, сайт его не видит.
import type { Role, State, User } from '../demo/model';
import { callJson } from './catalog';

export type Profile = { id: number; fullName: string; email: string; role: Role };
export type FullProfile = Profile & { createdAt: string };

export const apiSignUp = (input: { fullName: string; email: string; password: string; isHotelManager: boolean }) =>
  callJson<Profile>('/api/auth/signup', { method: 'POST', body: input });

export const apiSignIn = (email: string, password: string) =>
  callJson<Profile>('/api/auth/signin', { method: 'POST', body: { email, password } });

export const apiSignOut = () => callJson<null>('/api/auth/signout', { method: 'POST' });

export const apiProfile = (signal?: AbortSignal) => callJson<FullProfile>('/api/auth/profile', { signal });

// Брони и кабинет менеджера пока в демо-режиме и привязаны к пользователю из демо-данных.
// Поэтому вошедший через API пользователь записывается и в демо-состояние (тот же id, что в базе:
// у тестовых аккаунтов id совпадают, и их демо-брони остаются видны).
export function adoptUser(state: State, profile: Profile & { createdAt?: string }): User {
  const old = state.users.find((user) => user.id === profile.id || user.email === profile.email);
  const user: User = {
    id: profile.id,
    fullName: profile.fullName,
    email: profile.email,
    role: profile.role,
    createdAt: profile.createdAt ?? old?.createdAt ?? new Date().toISOString(),
  };
  state.users = [...state.users.filter((item) => item !== old), user];
  state.nextId = Math.max(state.nextId, user.id + 1);
  state.sessionUserId = user.id;
  return user;
}
