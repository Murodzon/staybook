import { Link } from 'react-router';
import { usePreferences } from '../../lib/preferences';
import { ApiStatus } from '../ApiStatus';
import { Icon } from '../Icon';
import { Notice } from '../Notice';
import { backLink, page } from '../ui';

// Пока данные грузятся или если сервер отказал (чужой отель — «не найдено»).
export function Pending({ error }: { error?: string }) {
  const { t } = usePreferences();
  return (
    <div className={page}>
      <Link to="/manage" className={backLink}><Icon name="arrowLeft" />{t('backToMyHotels')}</Link>
      {error === 'NOT_FOUND'
        ? <Notice title={t('hotelNotFoundTitle')} text={t('err_NOT_FOUND')} />
        : <ApiStatus result={error ? { status: 'error', code: error } : { status: 'loading' }} />}
    </div>
  );
}
