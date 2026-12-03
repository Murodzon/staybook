// Отдельная тестовая база на каждый файл тестов: файлы идут параллельно и не мешают друг другу.
// База пересоздаётся перед тестами, рабочую базу staybook тесты не трогают.
import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import pg from 'pg';

export async function createTestDatabase(name: string): Promise<string> {
  if (!/^staybook_test\w*$/.test(name)) throw new Error('Имя тестовой базы должно начинаться с staybook_test');
  const adminUrl = new URL(process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5436/staybook');
  const testUrl = new URL(adminUrl);
  testUrl.pathname = `/${name}`;

  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();

  await runner({
    databaseUrl: testUrl.href,
    dir: fileURLToPath(new URL('../../migrations', import.meta.url)),
    direction: 'up',
    migrationsTable: 'pgmigrations',
    log: () => {},
  });
  return testUrl.href;
}
