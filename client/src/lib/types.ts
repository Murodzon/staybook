// Общие типы сайта.
import type { Lang } from './i18n';

// Как в базе: русский текст обязателен, переводы — нет.
export type Localized = { ru: string; ky?: string; en?: string };
export const pick = (text: Localized, lang: Lang): string => text[lang]?.trim() || text.ru;

export const AMENITIES = ['wifi', 'parking', 'breakfast'] as const;
export type Amenity = (typeof AMENITIES)[number];
export type Role = 'guest' | 'manager';
