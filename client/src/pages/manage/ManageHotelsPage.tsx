import { Link } from 'react-router';
import { ApiStatus } from '../../components/ApiStatus';
import { muted, page, panel, primaryButton, secondaryButton, title } from '../../components/ui';
import { useApi } from '../../lib/api/catalog';
import { myHotels } from '../../lib/api/manage';
import { usePreferences } from '../../lib/preferences';
import { pick } from '../../lib/types';
import { useFormat } from '../../lib/useFormat';

export function ManageHotelsPage() {
  const { t, lang } = usePreferences();
  const { city } = useFormat();
  const result = useApi(myHotels, []);
  const hotels = result.status === 'done' ? result.data : [];

  return (
    <div className={page}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className={title}>{t('myHotels')}</h1>
        <Link to="/manage/hotels/new" className={primaryButton}>{t('addHotel')}</Link>
      </div>
      {result.status !== 'done' && <ApiStatus result={result} />}
      {result.status === 'done' && hotels.length === 0 && <p className={`mt-4 ${panel}`}>{t('noOwnHotels')}</p>}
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
    </div>
  );
}
