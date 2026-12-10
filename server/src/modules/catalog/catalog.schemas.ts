import { z } from 'zod';
import { AppError } from '../../lib/errors.js';

export const LANGS = ['ru', 'ky', 'en'] as const;
export type Lang = (typeof LANGS)[number];

const lang = z.enum(LANGS).default('ru');
const date = z.iso.date();
const stay = {
  checkIn: date,
  checkOut: date,
  guests: z.coerce.number().int().min(1).max(20),
};

export const searchQuery = z.object({
  city: z.string().trim().min(1).max(100),
  ...stay,
  sort: z.enum(['price', 'rating']).default('price'),
  // Список через запятую: amenities=wifi,parking. Пусто — без фильтра.
  amenities: z
    .string()
    .default('')
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.enum(['wifi', 'parking', 'breakfast'])).max(3)),
  lang,
});

export const langQuery = z.object({ lang });

export const roomsQuery = z.object({
  ...stay,
  lang,
  includeUnavailable: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export const quoteQuery = z.object({ ...stay, lang });

export const reviewsQuery = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

// Неверный идентификатор в адресе — это «не найдено», а не ошибка формы.
export const idParam = (value: unknown): number => {
  if (typeof value === 'string' && /^[1-9]\d{0,15}$/.test(value)) return Number(value);
  throw new AppError('NOT_FOUND');
};
