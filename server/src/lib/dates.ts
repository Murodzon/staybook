// Даты — строки YYYY-MM-DD. «Сегодня» считается в часовом поясе проекта (допущение A5).
import { AppError } from './errors.js';

export const todayInAppTz = (timeZone: string, now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);

export const addDays = (date: string, days: number): string =>
  new Date(toUtc(date) + days * 86_400_000).toISOString().slice(0, 10);

export const nightsBetween = (checkIn: string, checkOut: string): number =>
  Math.round((toUtc(checkOut) - toUtc(checkIn)) / 86_400_000);

// BR-2 и A7: заезд от сегодня до +365 дней, выезд позже заезда, не более 30 ночей.
export function assertStay(checkIn: string, checkOut: string, today: string) {
  const valid =
    checkIn >= today &&
    checkIn <= addDays(today, 365) &&
    checkOut > checkIn &&
    nightsBetween(checkIn, checkOut) <= 30;
  if (!valid) throw new AppError('DATES_INVALID');
}
