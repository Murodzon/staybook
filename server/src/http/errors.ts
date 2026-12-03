// Общий обработчик ошибок (раздел 13.1): наружу только code, message и подсказки по полям.
import type { ErrorRequestHandler, Response } from 'express';
import { z, ZodError } from 'zod';
import { AppError, ERRORS, type ErrorCode } from '../lib/errors.js';

// Подсказки zod по полям — на русском.
z.config(z.locales.ru());

const send = (res: Response, code: ErrorCode, details?: Record<string, unknown>) => {
  const [status, message] = ERRORS[code];
  res.status(status).json({ code, message, ...details });
};

const fieldsOf = (error: ZodError) => {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    fields[key] ??= issue.message;
  }
  return fields;
};

// Ошибки разбора запроса от Express (например, неверный JSON или слишком большое тело).
const isClientError = (err: unknown): boolean => {
  const status = (err as { status?: unknown })?.status;
  return typeof status === 'number' && status >= 400 && status < 500;
};

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof ZodError) return send(res, 'VALIDATION_FAILED', { fields: fieldsOf(err) });
  if (err instanceof AppError) return send(res, err.code, err.details);
  if (isClientError(err)) return send(res, 'VALIDATION_FAILED');
  req.log.error({ err }, 'необработанная ошибка');
  send(res, 'INTERNAL');
};
