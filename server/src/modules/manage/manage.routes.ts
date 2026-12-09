// /api/manage: только вошедший менеджер; права на конкретный отель проверяет сервис.
import { Router } from 'express';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { idParam } from '../catalog/catalog.schemas.js';
import * as schemas from './manage.schemas.js';
import * as manage from './manage.service.js';

export const manageRoutes = Router();
manageRoutes.use(requireAuth, requireRole('manager'));

manageRoutes.get('/hotels', async (req, res) => {
  res.json({ items: await manage.myHotels(req.user!.id) });
});

manageRoutes.post('/hotels', async (req, res) => {
  res.status(201).json(await manage.createHotel(req.user!.id, schemas.createHotelBody.parse(req.body)));
});

manageRoutes.patch('/hotels/:hotelId', async (req, res) => {
  const id = idParam(req.params.hotelId);
  res.json(await manage.updateHotel(req.user!.id, id, schemas.updateHotelBody.parse(req.body)));
});

manageRoutes.get('/hotels/:hotelId/rooms', async (req, res) => {
  res.json({ items: await manage.hotelRooms(req.user!.id, idParam(req.params.hotelId)) });
});

manageRoutes.post('/hotels/:hotelId/rooms', async (req, res) => {
  const id = idParam(req.params.hotelId);
  res.status(201).json(await manage.createRoom(req.user!.id, id, schemas.createRoomBody.parse(req.body)));
});

manageRoutes.get('/hotels/:hotelId/bookings', async (req, res) => {
  const id = idParam(req.params.hotelId);
  res.json(await manage.hotelBookings(req.user!.id, id, schemas.bookingsQuery.parse(req.query)));
});

manageRoutes.get('/rooms/:roomId', async (req, res) => {
  res.json(await manage.getRoom(req.user!.id, idParam(req.params.roomId)));
});

manageRoutes.patch('/rooms/:roomId', async (req, res) => {
  const id = idParam(req.params.roomId);
  res.json(await manage.updateRoom(req.user!.id, id, schemas.updateRoomBody.parse(req.body)));
});

manageRoutes.get('/rooms/:roomId/closures', async (req, res) => {
  res.json({ items: await manage.closures(req.user!.id, idParam(req.params.roomId)) });
});

manageRoutes.post('/rooms/:roomId/closures', async (req, res) => {
  const id = idParam(req.params.roomId);
  res.status(201).json(await manage.addClosure(req.user!.id, id, schemas.closureBody.parse(req.body)));
});

manageRoutes.delete('/closures/:closureId', async (req, res) => {
  await manage.removeClosure(req.user!.id, idParam(req.params.closureId));
  res.status(204).end();
});
