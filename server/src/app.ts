import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { pino } from 'pino';
import { pinoHttp } from 'pino-http';
import { config } from './config.js';
import { pool } from './db.js';
import { errorHandler } from './http/errors.js';
import { sameOriginOnly } from './http/origin.js';
import { AppError } from './lib/errors.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { bookingRoutes } from './modules/bookings/bookings.routes.js';
import { favoriteRoutes } from './modules/favorites/favorites.routes.js';
import { manageRoutes } from './modules/manage/manage.routes.js';
import { hotelRoutes, roomRoutes } from './modules/catalog/catalog.routes.js';
import { serveClient } from './static.js';

export const logger = pino({
  level: config.logLevel,
  redact: ['req.headers.cookie', 'req.headers.authorization'],
});

export const app = express();

// Без этого за прокси все посетители имели бы один адрес и делили общий лимит попыток входа.
app.set('trust proxy', config.trustProxy);

app.use(helmet());
app.use(pinoHttp({ logger }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'ok' });
  } catch (err) {
    req.log.error({ err }, 'health: база недоступна');
    res.status(503).json({ status: 'error', db: 'unavailable' });
  }
});

app.use('/api', sameOriginOnly);
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use('/api/manage', manageRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/rooms', roomRoutes);

app.use('/api', (_req, _res, next) => next(new AppError('NOT_FOUND')));

// Собранный сайт лежит в папке public рядом с dist (см. Dockerfile). Подключается после /api.
serveClient(app, fileURLToPath(new URL('../public', import.meta.url)));

app.use(errorHandler); // последним
