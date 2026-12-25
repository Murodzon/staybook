// Статистика для владельца сервера: journalctl ... | node dist/stats-cli.js (см. stats.sh).
import { createInterface } from 'node:readline';
import { config } from './config.js';
import { pool } from './db.js';
import { logStats } from './lib/logStats.js';

const lines: string[] = [];
if (!process.stdin.isTTY) {
  for await (const line of createInterface({ input: process.stdin })) lines.push(line);
}
const stats = logStats(lines, config.timezone);

const { rows } = await pool.query(`
  SELECT (SELECT count(*) FROM users)::int AS users,
         (SELECT count(*) FROM users WHERE role = 'manager')::int AS managers,
         (SELECT count(*) FROM users WHERE created_at > now() - interval '24 hours')::int AS new_users,
         (SELECT count(*) FROM hotels)::int AS hotels,
         (SELECT count(*) FROM bookings WHERE status = 'confirmed')::int AS confirmed,
         (SELECT count(*) FROM bookings WHERE status = 'cancelled')::int AS cancelled,
         (SELECT count(*) FROM reviews)::int AS reviews`);
const db = rows[0];
await pool.end();

console.log(`
База данных (всего)
  Пользователей:          ${db.users} (менеджеров: ${db.managers})
  Новых за 24 часа:       ${db.new_users}
  Отелей:                 ${db.hotels}
  Броней действующих:     ${db.confirmed}
  Броней отменённых:      ${db.cancelled}
  Отзывов:                ${db.reviews}

Логи (за выбранный срок)
  Запросов:               ${stats.requests}
  Ошибок посетителя 4xx:  ${stats.clientErrors}
  Ошибок сервера 5xx:     ${stats.serverErrors}
  Средний ответ, мс:      ${stats.averageMs}
`);
if (stats.byHour.length > 0) {
  console.log('Запросы по часам (последние 24 часа с запросами)');
  for (const [hour, count] of stats.byHour.slice(-24)) console.log(`  ${hour}  ${count}`);
}
