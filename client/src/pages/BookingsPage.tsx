import { Link, useSearchParams } from 'react-router';
import { ApiStatus } from '../components/ApiStatus';
import { PhaseBadge } from '../components/PhaseBadge';
import { muted, page, panel, primaryButton, secondaryButton, title } from '../components/ui';
import { listBookings, PHASES } from '../lib/api/bookings';
import { useApi } from '../lib/api/catalog';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';

export function BookingsPage() {
  const { t, lang } = usePreferences();
  const { money, period, city } = useFormat();
  const [params] = useSearchParams();
  // Вкладка хранится в адресе: страница переживает обновление.
  const view = PHASES.find((phase) => phase === params.get('view')) ?? 'upcoming';
  const result = useApi((signal) => listBookings(view, lang, signal), [view, lang]);

  return (
    <div className={page}>
      <h1 className={title}>{t('myBookings')}</h1>
      <nav aria-label={t('myBookings')} className="mt-5 flex flex-wrap gap-2">
        {PHASES.map((phase) => (
          <Link
            key={phase}
            to={`/bookings?view=${phase}`}
            replace
            aria-current={phase === view ? 'page' : undefined}
            className={`${secondaryButton} aria-[current=page]:border-brand-600 aria-[current=page]:bg-brand-600 aria-[current=page]:text-white`}
          >
            {t(`tab_${phase}`)}
          </Link>
        ))}
      </nav>

      {result.status !== 'done' ? (
        <ApiStatus result={result} />
      ) : result.data.length === 0 ? (
        <div className={`mt-4 text-center ${panel}`}>
          <p className="text-lg font-extrabold">{t('noBookings')}</p>
          <Link to="/" className={`mt-4 ${primaryButton}`}>{t('findHotel')}</Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {result.data.map((booking) => (
            <li key={booking.id}>
              <article className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${panel}`}>
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold break-words">
                    {booking.hotel.name} · {t('roomName').replace('{number}', booking.room.number)}
                  </h2>
                  <p className={`mt-1 ${muted}`}>{city(booking.hotel.city)} · {period(booking.checkIn, booking.checkOut)}</p>
                  <p className={muted}>{t('nights')}: {booking.nights} · {money(booking.totalPrice)}</p>
                  <p className="mt-1 text-sm font-bold text-slate-500 dark:text-slate-400">{booking.reference}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <PhaseBadge phase={booking.phase} />
                  <Link to={`/bookings/${booking.id}`} className={secondaryButton} aria-label={`${t('open')}: ${booking.reference}`}>
                    {t('open')}
                  </Link>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{t('bookingSavedNote')}</p>
    </div>
  );
}
