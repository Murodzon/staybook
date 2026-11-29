// Запуск: npm run db:seed (в Docker выполняется при старте контейнера).
import { config } from './config.js';
import { pool, withTransaction } from './db.js';
import { seed } from './seed.js';

const password = process.env.SEED_PASSWORD ?? '';

if (config.nodeEnv === 'test') {
  throw new Error('Для тестов seed вызывается из самих тестов');
}

if (password.length < 8) {
  console.log('Тестовые данные пропущены: задайте SEED_PASSWORD (не короче 8 знаков) в файле .env.');
} else {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone }).format(new Date());
  const filled = await withTransaction((client) => seed(client, password, today));
  console.log(filled ? 'Тестовые данные добавлены.' : 'В базе уже есть данные: ничего не изменено.');
}
await pool.end();
