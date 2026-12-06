// Кто делает запрос: идентификатор и роль берутся только из токена в cookie (раздел 12.3 дизайна).
import type { Request, RequestHandler } from 'express';
import { config } from '../../config.js';
import { AppError } from '../../lib/errors.js';
import { readToken, TOKEN_DAYS, type Role } from './auth.service.js';

export const COOKIE_NAME = 'token';

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.nodeEnv === 'production',
  path: '/',
} as const;

export const cookieMaxAgeMs = TOKEN_DAYS * 24 * 60 * 60 * 1000;

function cookieValue(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: { id: number; role: Role };
  }
}

export const requireAuth: RequestHandler = (req, _res, next) => {
  const token = cookieValue(req, COOKIE_NAME);
  const user = token ? readToken(token) : null;
  if (!user) return next(new AppError('UNAUTHORIZED'));
  req.user = user;
  next();
};

export const requireRole =
  (role: Role): RequestHandler =>
  (req, _res, next) => {
    if (req.user?.role !== role) return next(new AppError('FORBIDDEN'));
    next();
  };
