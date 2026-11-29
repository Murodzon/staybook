import { Link, useSearchParams } from 'react-router';
import { HotelCard } from '../components/HotelCard';
import { Icon, type IconName } from '../components/Icon';
import { Notice } from '../components/Notice';
import { findCity } from '../lib/cities';
import { searchHotels } from '../lib/hotels';
import { formatDate, type TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { makeSearchSchema } from '../lib/searchSchema';

export function ResultsPage() {
  const [params] = useSearchParams();
  const { t, lang } = usePreferences();
  const city = params.get('city') ?? '';
  const known = findCity(city);
  const cityName = known ? t(known.label) : city || '—';
  // Адрес можно изменить руками или открыть старую ссылку, поэтому параметры проверяются снова.
  const search = makeSearchSchema().safeParse(Object.fromEntries(params));
  const hotels = search.success ? searchHotels(known?.value ?? search.data.city, search.data.guests, lang) : [];
  const chips: { icon: IconName; text: string }[] = [
    { icon: 'calendar', text: `${formatDate(params.get('checkIn'), lang)} — ${formatDate(params.get('checkOut'), lang)}` },
    { icon: 'users', text: `${t('guests')}: ${params.get('guests') ?? '—'}` },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link to="/" className="inline-flex min-h-11 items-center gap-2 font-bold text-brand-700 hover:underline dark:text-teal-300">
        <Icon name="arrowLeft" />
        {t('newSearch')}
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight break-words">
        {t('hotels')}: {cityName}
      </h1>
      <ul className="mt-4 flex flex-wrap gap-2">
        {chips.map(({ icon, text }) => (
          <li key={icon} className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold dark:border-white/10 dark:bg-[#101c1b]">
            <Icon name={icon} className="size-4 text-brand-600 dark:text-teal-300" />
            {text}
          </li>
        ))}
      </ul>

      {!search.success ? (
        // Текст ошибки из схемы — это ключ словаря.
        <Notice title={t('badSearchTitle')} text={t(search.error.issues[0].message as TextKey)} />
      ) : hotels.length === 0 ? (
        <Notice title={t('noHotelsTitle')} text={t('noHotelsText')} />
      ) : (
        <>
          <p className="mt-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
            {t('found')}: {hotels.length}. {t('demoNote')}
          </p>
          <ul className="mt-3 space-y-4">
            {hotels.map((hotel) => (
              <li key={hotel.id}>
                <HotelCard hotel={hotel} cityName={cityName} to={`/hotels/${hotel.id}?${params}`} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
