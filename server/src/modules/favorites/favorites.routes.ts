// /api/favorites: избранные отели вошедшего гостя; id гостя берётся из токена.
import { Router } from 'express';
import { pool } from '../../db.js';
import { AppError } from '../../lib/errors.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { idParam, langQuery } from '../catalog/catalog.schemas.js';
import * as SQL from './favorites.sql.js';

export const favoriteRoutes = Router();
favoriteRoutes.use(requireAuth, requireRole('guest'));

favoriteRoutes.get('/', async (req, res) => {
  const { lang } = langQuery.parse(req.query);
  const { rows } = await pool.query(SQL.LIST, [req.user!.id, lang]);
  res.json({
    items: rows.map((row) => ({
      id: row.id,
      name: row.name,
      city: row.city,
      shortDescription: row.short_description,
      avgRating: row.avg_rating ?? null,
      reviewsCount: row.reviews_count ?? 0,
    })),
  });
});

// Повторное добавление не ошибка: после него отель всё равно в избранном.
favoriteRoutes.put('/:hotelId', async (req, res) => {
  const hotelId = idParam(req.params.hotelId);
  const { rowCount } = await pool.query(SQL.ADD, [req.user!.id, hotelId]);
  if (rowCount === 0) throw new AppError('NOT_FOUND');
  res.status(204).end();
});

favoriteRoutes.delete('/:hotelId', async (req, res) => {
  await pool.query(SQL.REMOVE, [req.user!.id, idParam(req.params.hotelId)]);
  res.status(204).end();
});
