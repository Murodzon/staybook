// Поля кабинета менеджера (раздел 9.6). Ограничения совпадают с CHECK в базе.
import { z } from 'zod';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
// Пустой перевод хранится как NULL: тогда посетитель увидит русский текст.
const translation = (max: number, min = 1) =>
  z.union([z.literal(''), text(min, max)]).transform((value) => value || null);

// Пустое поле хранится как NULL. Пробелы, скобки и дефисы в номере и «@» в имени убираются.
const contact = (clean: RegExp, pattern: RegExp) =>
  z
    .string()
    .transform((value) => value.replace(clean, ''))
    .pipe(z.union([z.literal(''), z.string().regex(pattern)]))
    .transform((value) => value || null);
const phoneNumber = () => contact(/[\s()-]/g, /^\+\d{9,15}$/);

const hotelFields = {
  phone: phoneNumber(),
  whatsapp: phoneNumber(),
  telegram: contact(/^\s*@|\s/g, /^[A-Za-z]\w{4,31}$/),
  name: text(2, 150),
  nameKy: translation(150, 2),
  nameEn: translation(150, 2),
  city: text(2, 100),
  address: text(1, 300),
  addressKy: translation(300),
  addressEn: translation(300),
  shortDescription: text(1, 200),
  shortDescriptionKy: translation(200),
  shortDescriptionEn: translation(200),
  description: translation(5000),
  descriptionKy: translation(5000),
  descriptionEn: translation(5000),
  amenities: z.array(z.enum(['wifi', 'parking', 'breakfast'])).max(3),
  isPublished: z.boolean(),
};

export const createHotelBody = z.object(hotelFields).partial({
  phone: true, whatsapp: true, telegram: true, nameKy: true, nameEn: true, addressKy: true, addressEn: true, shortDescriptionKy: true, shortDescriptionEn: true,
  description: true, descriptionKy: true, descriptionEn: true, amenities: true, isPublished: true,
});
export const updateHotelBody = z.object(hotelFields).partial();

const roomFields = {
  roomType: text(1, 50),
  capacity: z.number().int().min(1).max(20),
  pricePerNight: z.number().int().min(0).max(1_000_000),
  description: translation(1000),
  isActive: z.boolean(),
};

export const createRoomBody = z.object({ number: text(1, 20), ...roomFields }).partial({ description: true, isActive: true });
// Обозначение номера не меняется (раздел 9.6).
export const updateRoomBody = z.object(roomFields).partial();

export const closureBody = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  reason: z.string().trim().max(200).default(''),
});

const optionalDate = z.iso.date().optional();
export const bookingsQuery = z.object({
  status: z.enum(['confirmed', 'cancelled']).optional(),
  roomId: z.coerce.number().int().positive().optional(),
  checkInFrom: optionalDate,
  checkInTo: optionalDate,
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
