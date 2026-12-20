// Ограничения полей совпадают с CHECK в базе (раздел 8.7). Сообщения — ключи словаря.
import { z } from 'zod';
import { findCity } from './cities';
import type { HotelInput } from './api/manage';
import type { TextKey } from './i18n';
import { AMENITIES, type Localized } from './types';

const key = (name: TextKey) => name;
const required = z.string().trim().min(1, key('errRequired'));
const name = z.string().trim().min(2, key('errHotelName')).max(150, key('errHotelName'));
const optionalName = z
  .string()
  .trim()
  .refine((value) => value === '' || (value.length >= 2 && value.length <= 150), key('errHotelName'));
const short = z.string().trim().max(200, key('errShort'));
const optional = z.string().trim();

// Пробелы, скобки и дефисы убираются; пустое поле — контакта нет.
const contact = (clean: RegExp, pattern: RegExp, message: TextKey) =>
  z
    .string()
    .transform((value) => value.replace(clean, ''))
    .refine((value) => value === '' || pattern.test(value), message);
const phoneNumber = contact(/[\s()-]/g, /^\+\d{9,15}$/, 'errPhone');

export const hotelSchema = z.object({
  phone: phoneNumber,
  whatsapp: phoneNumber,
  telegram: contact(/^\s*@|\s/g, /^[A-Za-z]\w{4,31}$/, 'errTelegram'),
  city: required,
  name,
  name_ky: optionalName,
  name_en: optionalName,
  address: required,
  address_ky: optional,
  address_en: optional,
  shortDescription: short.min(1, key('errRequired')),
  shortDescription_ky: short,
  shortDescription_en: short,
  description: optional,
  description_ky: optional,
  description_en: optional,
  amenities: z.array(z.enum(AMENITIES)),
  isPublished: z.boolean(),
});

export type HotelForm = z.input<typeof hotelSchema>;

const FIELDS = ['name', 'address', 'shortDescription', 'description'] as const;

// Пустой перевод не сохраняется: вместо него покажется русский текст.
const localized = (ru: string, ky: string, en: string): Localized => ({
  ru,
  ...(ky && { ky }),
  ...(en && { en }),
});

export function toHotelInput(form: z.output<typeof hotelSchema>): HotelInput {
  return {
    // «Osh» и «ош» сохраняются как «Ош», чтобы поиск находил отель.
    city: findCity(form.city)?.value ?? form.city,
    amenities: form.amenities,
    isPublished: form.isPublished,
    phone: form.phone,
    whatsapp: form.whatsapp,
    telegram: form.telegram,
    name: localized(form.name, form.name_ky, form.name_en),
    address: localized(form.address, form.address_ky, form.address_en),
    shortDescription: localized(form.shortDescription, form.shortDescription_ky, form.shortDescription_en),
    description: localized(form.description, form.description_ky, form.description_en),
  };
}

export function toHotelForm(hotel?: HotelInput): HotelForm {
  const values = Object.fromEntries(
    FIELDS.flatMap((field) => [
      [field, hotel?.[field].ru ?? ''],
      [`${field}_ky`, hotel?.[field].ky ?? ''],
      [`${field}_en`, hotel?.[field].en ?? ''],
    ]),
  );
  return {
    ...(values as Omit<HotelForm, 'city' | 'amenities' | 'isPublished' | 'phone' | 'whatsapp' | 'telegram'>),
    phone: hotel?.phone ?? '',
    whatsapp: hotel?.whatsapp ?? '',
    telegram: hotel?.telegram ?? '',
    city: hotel?.city ?? '',
    amenities: hotel?.amenities ?? [],
    isPublished: hotel?.isPublished ?? true,
  };
}

const whole = (min: number, max: number, message: TextKey) =>
  z.coerce.number(message).int(message).min(min, message).max(max, message);

export const roomSchema = z.object({
  number: required,
  roomType: required,
  capacity: whole(1, 20, 'errCapacity'),
  // Пустое поле не должно превращаться в цену 0.
  pricePerNight: z.preprocess((value) => (value === '' ? undefined : value), whole(0, 1_000_000, 'errPrice')),
  isActive: z.boolean(),
});
