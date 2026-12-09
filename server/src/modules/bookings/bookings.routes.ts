// /api/bookings: только вошедший гость; id гостя берётся из токена, а не из запроса.
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { idParam, langQuery } from '../catalog/catalog.schemas.js';
import { createBookingBody, reviewBody } from './bookings.schemas.js';
import * as bookings from './bookings.service.js';

export const bookingRoutes = Router();
bookingRoutes.use(requireAuth, requireRole('guest'));

const listQuery = z.object({ view: z.enum(bookings.VIEWS).optional() });

bookingRoutes.post('/', async (req, res) => {
  const input = createBookingBody.parse(req.body);
  const { lang } = langQuery.parse(req.query);
  res.status(201).json(await bookings.createBooking(req.user!.id, input, lang));
});

bookingRoutes.get('/', async (req, res) => {
  const { view } = listQuery.parse(req.query);
  const { lang } = langQuery.parse(req.query);
  res.json({ items: await bookings.listBookings(req.user!.id, view, lang) });
});

bookingRoutes.get('/:bookingId', async (req, res) => {
  const id = idParam(req.params.bookingId);
  res.json(await bookings.getOwnBooking(req.user!.id, id, langQuery.parse(req.query).lang));
});

bookingRoutes.post('/:bookingId/cancel', async (req, res) => {
  const id = idParam(req.params.bookingId);
  res.json(await bookings.cancelBooking(req.user!.id, id, langQuery.parse(req.query).lang));
});

bookingRoutes.post('/:bookingId/review', async (req, res) => {
  const id = idParam(req.params.bookingId);
  const input = reviewBody.parse(req.body);
  res.status(201).json(await bookings.createReview(req.user!.id, id, input, langQuery.parse(req.query).lang));
});
