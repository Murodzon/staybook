// Каталог открыт всем, вход не нужен (раздел 4.2).
import { Router } from 'express';
import { idParam, langQuery, quoteQuery, reviewsQuery, roomsQuery, searchQuery } from './catalog.schemas.js';
import * as catalog from './catalog.service.js';

export const hotelRoutes = Router();

hotelRoutes.get('/', async (req, res) => {
  res.json({ items: await catalog.searchHotels(searchQuery.parse(req.query)) });
});

hotelRoutes.get('/:hotelId', async (req, res) => {
  const hotelId = idParam(req.params.hotelId);
  res.json(await catalog.getHotel(hotelId, langQuery.parse(req.query).lang));
});

hotelRoutes.get('/:hotelId/rooms', async (req, res) => {
  const hotelId = idParam(req.params.hotelId);
  res.json({ items: await catalog.getRoomsForStay(hotelId, roomsQuery.parse(req.query)) });
});

hotelRoutes.get('/:hotelId/reviews', async (req, res) => {
  const hotelId = idParam(req.params.hotelId);
  const { page, pageSize } = reviewsQuery.parse(req.query);
  res.json(await catalog.getReviews(hotelId, page, pageSize));
});

export const roomRoutes = Router();

roomRoutes.get('/:roomId/quote', async (req, res) => {
  const roomId = idParam(req.params.roomId);
  res.json(await catalog.quote(roomId, quoteQuery.parse(req.query)));
});
