// Проверка полей входа и регистрации (раздел 9.3 дизайна).
import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const signupBody = z.object({
  fullName: z.string().trim().min(2).max(100),
  email,
  password: z
    .string()
    .min(8)
    .max(72) // bcrypt учитывает только первые 72 байта
    .regex(/\p{L}/u, 'Нужна хотя бы одна буква')
    .regex(/\d/, 'Нужна хотя бы одна цифра'),
  isHotelManager: z.boolean().optional(),
});

// При входе пароль не проверяем на сложность: только что он есть.
export const signinBody = z.object({
  email,
  password: z.string().min(1).max(72),
});
