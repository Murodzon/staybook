// /api/bookings: бронировать может только вошедший гость; id гостя берётся из токена.
import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { langQuery } from '../catalog/catalog.schemas.js';
import { createBookingBody } from './bookings.schemas.js';
import * as bookings from './bookings.service.js';

export const bookingRoutes = Router();

bookingRoutes.post('/', requireAuth, requireRole('guest'), async (req, res) => {
  const input = createBookingBody.parse(req.body);
  const { lang } = langQuery.parse(req.query);
  res.status(201).json(await bookings.createBooking(req.user!.id, input, lang));
});
