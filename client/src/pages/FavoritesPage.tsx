import { useState } from 'react';
import { Link } from 'react-router';
import { ApiStatus } from '../components/ApiStatus';
import { RatingBadge } from '../components/RatingBadge';
import { muted, page, panel, primaryButton, secondaryButton, title } from '../components/ui';
import { useApi } from '../lib/api/catalog';
import { listFavorites, removeFavorite } from '../lib/api/favorites';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';

export function FavoritesPage() {
  const { t, lang } = usePreferences();
  const { city } = useFormat();
  const result = useApi((signal) => listFavorites(lang, signal), [lang]);
  // Отели, которые убрали на этой странице: список с сервера не перезагружаем.
  const [removed, setRemoved] = useState<number[]>([]);
  const items = result.status === 'done' ? result.data.filter((hotel) => !removed.includes(hotel.id)) : [];

  async function remove(id: number) {
    try {
      await removeFavorite(id);
      setRemoved((ids) => [...ids, id]);
    } catch {
      // не получилось — отель остаётся в списке
    }
  }

  return (
    <div className={page}>
      <h1 className={title}>{t('favorites')}</h1>
      {result.status !== 'done' ? (
        <ApiStatus result={result} />
      ) : items.length === 0 ? (
        <div className={`mt-4 text-center ${panel}`}>
          <p className="text-lg font-extrabold">{t('noFavorites')}</p>
          <Link to="/" className={`mt-4 ${primaryButton}`}>{t('findHotel')}</Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((hotel) => (
            <li key={hotel.id}>
              <article className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${panel}`}>
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold break-words">{hotel.name}</h2>
                  <p className={`mt-1 ${muted}`}>{city(hotel.city)}</p>
                  <p className={muted}>{hotel.shortDescription}</p>
                  <div className="mt-2">
                    <RatingBadge avgRating={hotel.avgRating} reviewsCount={hotel.reviewsCount} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Link to={`/hotels/${hotel.id}`} className={primaryButton} aria-label={`${t('details')}: ${hotel.name}`}>
                    {t('details')}
                  </Link>
                  <button type="button" className={secondaryButton} onClick={() => remove(hotel.id)} aria-label={`${t('removeFavorite')}: ${hotel.name}`}>
                    {t('removeFavorite')}
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
