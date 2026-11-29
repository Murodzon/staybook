import { usePreferences } from '../lib/preferences';
import { Icon } from './Icon';

type Props = { avgRating: number | null; reviewsCount: number };

export function RatingBadge({ avgRating, reviewsCount }: Props) {
  const { t, lang } = usePreferences();

  if (avgRating === null) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">{t('noReviews')}</p>;
  }
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <span className="flex items-center gap-1 rounded-lg bg-brand-600 px-2 py-1 font-extrabold text-white">
        <Icon name="star" className="size-4" />
        {avgRating.toLocaleString(lang === 'en' ? 'en-GB' : 'ru-RU', { minimumFractionDigits: 1 })}
      </span>
      <span className="text-slate-500 dark:text-slate-400">
        {t('reviewsCount')}: {reviewsCount}
      </span>
    </p>
  );
}
