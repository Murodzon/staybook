import type { Room } from '../lib/hotels';
import { formatPrice } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { Icon } from './Icon';

type Props = { room: Room & { totalPrice: number }; nights: number };

export function RoomCard({ room, nights }: Props) {
  const { t, lang } = usePreferences();
  const som = (price: number) => t('priceSom').replace('{price}', formatPrice(price, lang));

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#101c1b]">
      <div>
        <h3 className="text-lg font-extrabold">
          {t('roomName').replace('{number}', room.number)} · {room.roomType}
        </h3>
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <Icon name="users" className="size-4 text-brand-600 dark:text-teal-300" />
          {t('capacity').replace('{count}', String(room.capacity))}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {som(room.pricePerNight)} {t('perNight')}
        </p>
      </div>
      <div className="sm:text-right">
        <p className="text-sm text-slate-500 dark:text-slate-400">{t('totalForStay')}</p>
        <p className="text-2xl font-extrabold">{som(room.totalPrice)}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t('nights')}: {nights} × {som(room.pricePerNight)}
        </p>
      </div>
    </article>
  );
}
