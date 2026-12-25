// Подсчёт запросов и ошибок по строкам журнала (по одной записи pino на строку).

export type LogStats = {
  requests: number;
  clientErrors: number; // ответы 4xx
  serverErrors: number; // ответы 5xx
  averageMs: number;
  byHour: [hour: string, count: number][];
};

// Строки не из нашего сервера (миграции, seed) пропускаются, проверки /api/health не считаются.
export function logStats(lines: Iterable<string>, timeZone: string): LogStats {
  const hourOf = new Intl.DateTimeFormat('sv-SE', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
  });
  const hours = new Map<string, number>();
  let requests = 0;
  let clientErrors = 0;
  let serverErrors = 0;
  let totalMs = 0;

  for (const line of lines) {
    let entry: any;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    const status = entry?.res?.statusCode;
    if (typeof status !== 'number' || entry.req?.url === '/api/health') continue;

    requests += 1;
    totalMs += entry.responseTime ?? 0;
    if (status >= 500) serverErrors += 1;
    else if (status >= 400) clientErrors += 1;
    const hour = `${hourOf.format(new Date(entry.time))}:00`;
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }

  return {
    requests,
    clientErrors,
    serverErrors,
    averageMs: requests ? Math.round(totalMs / requests) : 0,
    byHour: [...hours].sort(([a], [b]) => a.localeCompare(b)),
  };
}
