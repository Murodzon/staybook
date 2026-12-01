// Правила полей из раздела 9.3. Сообщения — ключи словаря.
import { z } from 'zod';
import type { TextKey } from './i18n';

const key = (name: TextKey) => name;

const email = z.string().trim().pipe(z.email(key('errEmail')));

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, key('errFullName')).max(100, key('errFullName')),
  email,
  password: z
    .string()
    .min(8, key('errPassword'))
    .regex(/\p{L}/u, key('errPassword'))
    .regex(/\d/, key('errPassword')),
  isHotelManager: z.boolean(),
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, key('errPasswordEmpty')),
});

// Куда вернуться после входа: только адрес внутри сайта, чужие адреса отбрасываются.
export const safeNext = (next: string | null): string | null =>
  next && /^\/(?![/\\])/.test(next) ? next : null;
