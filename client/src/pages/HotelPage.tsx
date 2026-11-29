import { Link, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { usePreferences } from '../lib/preferences';

// Заглушка: содержимое страницы отеля — шаг F.3.
export function HotelPage() {
  const [params] = useSearchParams();
  const { t } = usePreferences();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link to={`/hotels?${params}`} className="inline-flex min-h-11 items-center gap-2 font-bold text-brand-700 hover:underline dark:text-teal-300">
        <Icon name="arrowLeft" />
        {t('backToResults')}
      </Link>
      <Notice title={t('hotelSoonTitle')} text={t('soonText')} />
    </div>
  );
}
