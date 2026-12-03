import { Link } from 'react-router';
import type { RoomOffer } from '../lib/api/catalog';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';
import { Icon } from './Icon';
import { primaryButton } from './ui';

type Props = {
  room: Pick<RoomOffer, 'number' | 'roomType' | 'capacity' | 'pricePerNight' | 'totalPrice'>;
  nights: number;
  checkoutUrl?: string;
};

export function RoomCard({ room, nights, checkoutUrl }: Props) {
  const { t } = usePreferences();
  const { money } = useFormat();
  const name = `${t('roomName').replace('{number}', room.number)} · ${room.roomType}`;

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-[#101c1b]">
      <div>
        <h3 className="text-lg font-extrabold">{name}</h3>
        <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
          <Icon name="users" className="size-4 text-brand-600 dark:text-teal-300" />
          {t('capacity').replace('{count}', String(room.capacity))}
        </p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {money(room.pricePerNight)} {t('perNight')}
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:items-end sm:text-right">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('totalForStay')}</p>
          <p className="text-2xl font-extrabold">{money(room.totalPrice)}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('priceCalc').replace('{nights}', String(nights)).replace('{price}', money(room.pricePerNight))}
          </p>
        </div>
        {checkoutUrl && (
          <Link to={checkoutUrl} className={primaryButton} aria-label={`${t('choose')}: ${name}`}>
            {t('choose')}
          </Link>
        )}
      </div>
    </article>
  );
}
