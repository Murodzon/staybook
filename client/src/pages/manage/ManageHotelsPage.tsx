import { Link } from 'react-router';
import { muted, page, panel, primaryButton, secondaryButton, title } from '../../components/ui';
import { myHotels } from '../../lib/demo/manage';
import { pick } from '../../lib/demo/model';
import { useDemo } from '../../lib/demo/store';
import { usePreferences } from '../../lib/preferences';
import { useFormat } from '../../lib/useFormat';

export function ManageHotelsPage() {
  const state = useDemo();
  const { t, lang } = usePreferences();
  const { city } = useFormat();
  const hotels = myHotels(state);

  return (
    <div className={page}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={title}>{t('myHotels')}</h1>
        <Link to="/manage/hotels/new" className={primaryButton}>{t('addHotel')}</Link>
      </div>
      {hotels.length === 0 && <p className={`mt-4 ${panel}`}>{t('noOwnHotels')}</p>}
      <ul className="mt-4 space-y-3">
        {hotels.map((hotel) => (
          <li key={hotel.id} className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${panel}`}>
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold break-words">{pick(hotel.name, lang)}</h2>
              <p className={muted}>
                {city(hotel.city)} · {t(hotel.isPublished ? 'visible' : 'hidden')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/manage/hotels/${hotel.id}`} className={secondaryButton}>{t('edit')}</Link>
              <Link to={`/manage/hotels/${hotel.id}/bookings`} className={secondaryButton}>{t('hotelBookings')}</Link>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{t('demoDataNote')}</p>
    </div>
  );
}
