// /api/auth: регистрация, вход, выход, профиль (раздел 9.3 дизайна).
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../../lib/errors.js';
import { signinBody, signupBody } from './auth.schemas.js';
import * as auth from './auth.service.js';
import { COOKIE_NAME, cookieMaxAgeMs, cookieOptions, requireAuth } from './auth.middleware.js';

export const authRoutes = Router();

// Подбор пароля: 10 попыток входа за 15 минут с одного адреса (раздел 12.4).
const signinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: false,
  legacyHeaders: false,
  handler: (_req, _res, next) => next(new AppError('RATE_LIMITED')),
});

authRoutes.post('/signup', async (req, res) => {
  const profile = await auth.signup(signupBody.parse(req.body));
  res.cookie(COOKIE_NAME, auth.createToken(profile), { ...cookieOptions, maxAge: cookieMaxAgeMs });
  res.status(201).json(profile);
});

authRoutes.post('/signin', signinLimiter, async (req, res) => {
  const { email, password } = signinBody.parse(req.body);
  const profile = await auth.signin(email, password);
  res.cookie(COOKIE_NAME, auth.createToken(profile), { ...cookieOptions, maxAge: cookieMaxAgeMs });
  res.json(profile);
});

authRoutes.post('/signout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions);
  res.status(204).end();
});

authRoutes.get('/profile', requireAuth, async (req, res) => {
  res.json(await auth.getProfile(req.user!.id));
});
