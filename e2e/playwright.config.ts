// Тесты в браузере идут против запущенного приложения (docker compose) с тестовыми данными.
// Берётся установленный на компьютере браузер, поэтому ничего скачивать не нужно.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: process.env.E2E_URL ?? 'http://localhost:3000',
    channel: process.env.E2E_BROWSER ?? (process.platform === 'win32' ? 'msedge' : 'chrome'),
    locale: 'ru-RU',
    trace: 'retain-on-failure',
  },
});
