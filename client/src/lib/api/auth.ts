// Вход и регистрация через API (раздел 9.3 дизайна). Токен лежит в httpOnly cookie, сайт его не видит.
import type { User } from '../session';
import { callJson } from './catalog';

export const apiSignUp = (input: { fullName: string; email: string; password: string; isHotelManager: boolean }) =>
  callJson<User>('/api/auth/signup', { method: 'POST', body: input });

export const apiSignIn = (email: string, password: string) =>
  callJson<User>('/api/auth/signin', { method: 'POST', body: { email, password } });

export const apiSignOut = () => callJson<null>('/api/auth/signout', { method: 'POST' });

export const apiProfile = (signal?: AbortSignal) => callJson<User>('/api/auth/profile', { signal });
