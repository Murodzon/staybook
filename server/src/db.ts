import pg from 'pg';
import { config } from './config.js';

// bigint (идентификаторы, count) — обычным числом: значения в проекте далеко от предела.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

export const pool = new pg.Pool({
  connectionString: config.databaseUrl,
  connectionTimeoutMillis: 3000,
});

// Обрыв простаивающего соединения не должен ронять сервер.
pool.on('error', (err) => console.error('Ошибка соединения с БД:', err.message));

export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
