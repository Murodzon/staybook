import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import express, { type Express } from 'express';

// В собранном проекте Express раздаёт сайт и API с одного адреса (раздел 16.3 дизайна).
// При разработке папки нет: сайт отдаёт Vite.
export function serveClient(app: Express, dir: string) {
  const index = join(dir, 'index.html');
  if (!existsSync(index)) return;

  app.use(express.static(dir));
  // Адреса страниц (/hotels, /hotels/1) разбирает React, поэтому отдаётся index.html.
  // Для отсутствующих файлов (/assets/нет.js) остаётся обычный 404.
  app.use((req, res, next) => {
    if (req.method !== 'GET' || extname(req.path) || !req.accepts('html')) return next();
    res.sendFile(index);
  });
}
