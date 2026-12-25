import { describe, expect, it } from 'vitest';
import { logStats } from '../src/lib/logStats.js';

const line = (url: string, statusCode: number, time: string, responseTime = 10) =>
  JSON.stringify({ time: Date.parse(time), req: { url }, res: { statusCode }, responseTime });

describe('статистика по логам', () => {
  it('считает запросы, ошибки и часы по Бишкеку', () => {
    const stats = logStats(
      [
        'Тестовые данные пропущены',
        '{"level":30,"msg":"запуск"}',
        line('/api/health', 200, '2026-12-25T10:00:00Z'),
        line('/api/hotels', 200, '2026-12-25T10:05:00Z', 20),
        line('/api/auth/signin', 401, '2026-12-25T10:40:00Z', 40),
        line('/api/bookings', 500, '2026-12-25T11:00:00Z', 30),
      ],
      'Asia/Bishkek',
    );
    expect(stats).toEqual({
      requests: 3,
      clientErrors: 1,
      serverErrors: 1,
      averageMs: 30,
      byHour: [['2026-12-25 16:00', 2], ['2026-12-25 17:00', 1]],
    });
  });

  it('пустой журнал', () => expect(logStats([], 'Asia/Bishkek')).toMatchObject({ requests: 0, averageMs: 0 }));
});
