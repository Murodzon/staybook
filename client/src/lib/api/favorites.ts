// Избранные отели гостя через API (раздел 22.5 дизайна).
import type { Lang } from '../i18n';
import { callJson } from './catalog';

export type FavoriteHotel = {
  id: number;
  name: string;
  city: string;
  shortDescription: string;
  avgRating: number | null;
  reviewsCount: number;
};

export const listFavorites = (lang: Lang, signal?: AbortSignal) =>
  callJson<{ items: FavoriteHotel[] }>(`/api/favorites?lang=${lang}`, { signal }).then((r) => r.items);

export const addFavorite = (hotelId: number) => callJson<null>(`/api/favorites/${hotelId}`, { method: 'PUT' });

export const removeFavorite = (hotelId: number) => callJson<null>(`/api/favorites/${hotelId}`, { method: 'DELETE' });
