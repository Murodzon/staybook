import { useEffect, useState } from 'react';
import { addFavorite, listFavorites, removeFavorite } from '../lib/api/favorites';
import { usePreferences } from '../lib/preferences';
import { useUser } from '../lib/session';
import { Icon } from './Icon';
import { secondaryButton } from './ui';

// Сердечко «в избранное» на странице отеля. Только для гостя; для остальных кнопки нет.
export function FavoriteButton({ hotelId }: { hotelId: number }) {
  const user = useUser();
  const { t } = usePreferences();
  const isGuest = user?.role === 'guest';
  // null — пока не знаем, в избранном ли отель; кнопка тогда неактивна.
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isGuest) return;
    const controller = new AbortController();
    setSaved(null);
    listFavorites('ru', controller.signal).then(
      (items) => setSaved(items.some((item) => item.id === hotelId)),
      () => {}, // без списка кнопка просто остаётся неактивной
    );
    return () => controller.abort();
  }, [isGuest, hotelId]);

  if (!isGuest) return null;

  async function toggle() {
    if (saved === null || busy) return;
    setBusy(true);
    try {
      await (saved ? removeFavorite(hotelId) : addFavorite(hotelId));
      setSaved(!saved);
    } catch {
      // состояние не меняем: на экране остаётся то, что реально сохранено
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" onClick={toggle} disabled={saved === null || busy} aria-pressed={saved === true} className={secondaryButton}>
      <Icon name="heart" className={saved ? 'size-5 fill-current text-red-600' : 'size-5'} />
      {t(saved ? 'removeFavorite' : 'addFavorite')}
    </button>
  );
}
