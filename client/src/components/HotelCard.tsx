import { Link } from 'react-router';
import { formatPrice } from '../lib/i18n';
import type { HotelSummary } from '../lib/demo/catalog';
import { usePreferences } from '../lib/preferences';
import { hotelPhotos } from '../lib/photos';
import { HotelCover } from './HotelCover';
import { Icon } from './Icon';
import { PhotoLabel } from './PhotoLabel';
import { RatingBadge } from './RatingBadge';

type Props = { hotel: HotelSummary; cityName: string; to: string };

export function HotelCard({ hotel, cityName, to }: Props) {
  const { t, lang } = usePreferences();
  const [cover] = hotelPhotos(hotel.id);

  return (
    <article className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:shadow-lg sm:grid-cols-[15rem_1fr] dark:border-white/10 dark:bg-[#101c1b]">
      {cover ? (
        <div className="relative h-44 sm:h-full sm:min-h-48">
          <img src={cover} alt="" width={1200} height={800} loading="lazy" className="absolute inset-0 size-full object-cover" />
          <PhotoLabel />
        </div>
      ) : (
        <HotelCover className="h-36 sm:h-full sm:min-h-48" />
      )}
      <div className="flex min-w-0 flex-col gap-4 p-5 md:flex-row md:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-extrabold break-words">{hotel.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-brand-700 dark:text-teal-300">
            <Icon name="pin" className="size-4" />
            {cityName}
          </p>
          <p className="mt-3 text-slate-600 dark:text-slate-300">{hotel.shortDescription}</p>
          <div className="mt-3">
            <RatingBadge avgRating={hotel.avgRating} reviewsCount={hotel.reviewsCount} />
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-end justify-between gap-3 md:flex-col md:items-end md:justify-between md:text-right">
          <p>
            <span className="block text-sm text-slate-500 dark:text-slate-400">{t('perNight')}</span>
            <span className="text-2xl font-extrabold">
              {t('priceFrom').replace('{price}', formatPrice(hotel.fromPrice, lang))}
            </span>
          </p>
          <Link
            to={to}
            aria-label={`${t('details')}: ${hotel.name}`}
            className="inline-flex min-h-11 items-center rounded-xl bg-sun px-6 font-extrabold text-ink transition hover:bg-sun-hover"
          >
            {t('details')}
          </Link>
        </div>
      </div>
    </article>
  );
}
