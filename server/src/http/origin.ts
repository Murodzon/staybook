// Защита от CSRF (раздел 12.4): запрос, который что-то меняет, должен прийти с того же сайта.
// Браузер сам добавляет заголовок Origin; если его нет (curl, тесты), запрос пропускаем:
// чужой сайт без Origin изменяющий запрос из браузера отправить не может.
import type { RequestHandler } from 'express';
import { AppError } from '../lib/errors.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export const sameOriginOnly: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (SAFE.has(req.method) || !origin) return next();
  try {
    if (new URL(origin).host === req.headers.host) return next();
  } catch {
    // неверный Origin — отказ ниже
  }
  next(new AppError('FORBIDDEN'));
};
