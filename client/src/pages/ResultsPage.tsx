import { Link, useSearchParams } from 'react-router';
import { HotelCard } from '../components/HotelCard';
import { Icon, type IconName } from '../components/Icon';
import { Notice } from '../components/Notice';
import { findCity } from '../lib/cities';
import { ApiStatus } from '../components/ApiStatus';
import { searchHotels, useApi, type SortOrder } from '../lib/api/catalog';
import { formatDate, type TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { makeSearchSchema } from '../lib/searchSchema';
import { AMENITIES, AMENITY_LABELS, type Amenity } from '../lib/types';

export function ResultsPage() {
  const [params, setParams] = useSearchParams();
  const sort: SortOrder = params.get('sort') === 'rating' ? 'rating' : 'price';
  // Выбранные удобства живут в адресе, поэтому ссылка и кнопка «назад» их сохраняют.
  const chosen = AMENITIES.filter((amenity) => params.get('amenities')?.split(',').includes(amenity));
  const { t, lang } = usePreferences();
  const city = params.get('city') ?? '';
  const known = findCity(city);
  const cityName = known ? t(known.label) : city || '—';
  // Адрес можно изменить руками или открыть старую ссылку, поэтому параметры проверяются снова.
  const search = makeSearchSchema().safeParse(Object.fromEntries(params));
  const wanted = search.success ? { ...search.data, city: known?.value ?? search.data.city } : null;
  const result = useApi(
    wanted && ((signal) => searchHotels(wanted.city, wanted, lang, sort, signal, chosen)),
    [wanted?.city, wanted?.checkIn, wanted?.checkOut, wanted?.guests, lang, sort, chosen.join()],
  );
  const hotels = result.status === 'done' ? result.data : [];
  const chips: { icon: IconName; text: string }[] = [
    { icon: 'calendar', text: `${formatDate(params.get('checkIn'), lang)} — ${formatDate(params.get('checkOut'), lang)}` },
    { icon: 'users', text: `${t('guests')}: ${params.get('guests') ?? '—'}` },
  ];
  const setParam = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };
  const toggle = (amenity: Amenity) =>
    setParam('amenities', AMENITIES.filter((item) => (item === amenity) !== chosen.includes(item)).join());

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

      {search.success && (
        <fieldset className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
          <legend className="float-left mr-5 text-sm font-extrabold">{t('amenitiesTitle')}</legend>
          {AMENITIES.map((amenity) => (
            <label key={amenity} className="flex min-h-11 items-center gap-2 text-sm font-semibold">
              <input type="checkbox" checked={chosen.includes(amenity)} onChange={() => toggle(amenity)} className="size-5 accent-brand-600" />
              {t(AMENITY_LABELS[amenity])}
            </label>
          ))}
        </fieldset>
      )}

      {!search.success ? (
        // Текст ошибки из схемы — это ключ словаря.
        <Notice title={t('badSearchTitle')} text={t(search.error.issues[0].message as TextKey)} />
      ) : result.status !== 'done' ? (
        <ApiStatus result={result} />
      ) : hotels.length === 0 ? (
        <Notice title={t('noHotelsTitle')} text={t(chosen.length > 0 ? 'noHotelsWithAmenities' : 'noHotelsForDates')} />
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {t('found')}: {hotels.length}
            </p>
            <label className="flex items-center gap-2 text-sm font-semibold">
              {t('sortBy')}
              <select
                value={sort}
                onChange={(event) => setParam('sort', event.target.value)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 dark:border-white/20 dark:bg-[#101c1b]"
              >
                <option value="price">{t('sortPrice')}</option>
                <option value="rating">{t('sortRating')}</option>
              </select>
            </label>
          </div>
          <ul className="mt-3 space-y-4">
            {hotels.map((hotel) => (
              <li key={hotel.id}>
                <HotelCard hotel={hotel} cityName={cityName} to={`/hotels/${hotel.id}?${params}`} />
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{t('catalogApiNote')}</p>
        </>
      )}
    </div>
  );
}
