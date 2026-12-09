// Проверка тела запроса на бронь (раздел 9.5 дизайна).
import { z } from 'zod';

export const createBookingBody = z.object({
  roomId: z.number().int().positive(),
  checkIn: z.iso.date(),
  checkOut: z.iso.date(),
  guests: z.number().int().min(1).max(20),
  // Итог, который гость видел на экране. Если цена с тех пор изменилась — QUOTE_CHANGED.
  expectedTotal: z.number().int().min(0).optional(),
});

export const reviewBody = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).default(''),
});

export type CreateBookingInput = z.infer<typeof createBookingBody>;
