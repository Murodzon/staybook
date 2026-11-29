import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { serveClient } from '../src/static.js';

const dir = mkdtempSync(join(tmpdir(), 'staybook-'));
writeFileSync(join(dir, 'index.html'), '<!doctype html><title>StayBook</title>');
writeFileSync(join(dir, 'app.js'), 'console.log(1)');
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const app = express();
serveClient(app, dir);

describe('раздача собранного сайта', () => {
  it.each(['/', '/hotels?city=%D0%9E%D1%88', '/hotels/1'])('%s отдаёт index.html', async (url) => {
    const res = await request(app).get(url).set('Accept', 'text/html');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>StayBook</title>');
  });

  it('отдаёт файлы сборки', async () => {
    const res = await request(app).get('/app.js');
    expect(res.text).toBe('console.log(1)');
  });

  it('для отсутствующего файла отвечает 404, а не страницей', async () => {
    expect((await request(app).get('/assets/missing.js')).status).toBe(404);
  });

  it('не отвечает страницей на POST', async () => {
    expect((await request(app).post('/hotels')).status).toBe(404);
  });

  it('без собранного сайта ничего не подключает', async () => {
    const empty = express();
    serveClient(empty, join(dir, 'нет'));
    expect((await request(empty).get('/')).status).toBe(404);
  });
});
