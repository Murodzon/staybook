import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  // Сколько прокси стоит перед приложением (на сервере 1 — Caddy). 0 — запросы приходят напрямую.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  APP_TIMEZONE: z.string().default('Asia/Bishkek'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug', 'silent']).default('info'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET: не короче 32 символов').optional(),
});

// Пустое значение (docker compose передаёт его, если в .env ничего не задано) считается «не задано».
const env = schema.parse({ ...process.env, JWT_SECRET: process.env.JWT_SECRET || undefined });

// В продакшене секрет обязателен. Для разработки и тестов есть запасной, он нигде не используется всерьёз.
if (env.NODE_ENV === 'production' && !env.JWT_SECRET) {
  throw new Error('Задайте JWT_SECRET (не короче 32 символов) в файле .env');
}


export const config = {
  nodeEnv: env.NODE_ENV,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  timezone: env.APP_TIMEZONE,
  trustProxy: env.TRUST_PROXY,
  logLevel: env.LOG_LEVEL,
  jwtSecret: env.JWT_SECRET ?? 'dev-only-secret-not-for-production-0123456789',
};
