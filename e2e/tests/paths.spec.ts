// Два главных пути (раздел 21.2 дизайна): гость бронирует и отменяет, менеджер управляет своим отелем.
// Тесты добавляют записи в базу, поэтому запускать их лучше на отдельной копии приложения (см. README).
import { expect, test } from '@playwright/test';

const password = process.env.SEED_PASSWORD;
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const run = Date.now();
// Каждый запуск берёт свои даты, чтобы повторный запуск не наткнулся на прежние записи.
const start = 150 + (Math.floor(run / 1000) % 150);

test('гость: регистрация → поиск → бронь → отмена', async ({ page }) => {
  await page.goto('/signup');
  await page.getByLabel('Имя и фамилия').fill('Тест Гость');
  await page.getByLabel('Email').fill(`e2e-${run}@example.com`);
  await page.getByLabel('Пароль').fill(`E2e-${run}`);
  await page.getByRole('button', { name: 'Создать аккаунт' }).click();
  await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible();

  await page.goto('/');
  await page.getByRole('combobox', { name: 'Город' }).fill('Бишкек');
  await page.getByLabel('Заезд').fill(day(start));
  await page.getByLabel('Выезд').fill(day(start + 2));
  await page.getByRole('button', { name: 'Найти' }).click();
  await page.getByRole('link', { name: /Подробнее: Ала-Тоо/ }).click();
  await page.getByRole('link', { name: /Выбрать:/ }).first().click();

  await page.getByRole('button', { name: 'Подтвердить бронирование' }).click();
  await expect(page.getByText('Бронирование подтверждено.')).toBeVisible();
  await expect(page.getByText(/SB-[A-Z0-9]{6}/).first()).toBeVisible();

  await page.getByRole('button', { name: 'Отменить бронирование' }).click();
  await page.getByRole('button', { name: 'Да, отменить' }).click();
  await expect(page.getByText('Бронирование отменено.')).toBeVisible();
});

test('менеджер: вход → свой отель → закрытие номера и снятие', async ({ page }) => {
  test.skip(!password, 'Задайте SEED_PASSWORD (пароль тестовых аккаунтов из .env)');

  await page.goto('/signin');
  await page.getByLabel('Email').fill('manager@staybook.test');
  await page.getByLabel('Пароль').fill(password!);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(page.getByRole('heading', { name: 'Мои отели' })).toBeVisible();

  await page.getByRole('link', { name: 'Изменить' }).first().click();
  await page.getByRole('link', { name: 'Изменить: 102' }).click();
  await page.getByLabel('С даты (первая закрытая ночь)').fill(day(start));
  await page.getByLabel('По дату (в этот день уже свободен)').fill(day(start + 2));
  await page.getByLabel('Причина (необязательно)').fill(`Проверка ${run}`);
  await page.getByRole('button', { name: 'Закрыть на период' }).click();

  const row = page.getByRole('listitem').filter({ hasText: `Проверка ${run}` });
  await row.getByRole('button', { name: 'Снять закрытие' }).click();
  await expect(row).toHaveCount(0);
});
