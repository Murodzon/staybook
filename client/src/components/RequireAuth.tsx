// Ограничение доступа к страницам. Это удобство интерфейса: настоящие права проверяет сервер.
import { Navigate, Outlet, useLocation } from 'react-router';
import { currentUser, type Role } from '../lib/demo/model';
import { useDemo } from '../lib/demo/store';
import { usePreferences } from '../lib/preferences';
import { Notice } from './Notice';
import { page } from './ui';

export function RequireAuth({ role }: { role?: Role }) {
  const user = currentUser(useDemo());
  const location = useLocation();
  const { t } = usePreferences();

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/signin?next=${next}`} replace />;
  }
  if (role && user.role !== role) {
    return (
      <div className={page}>
        <Notice title={t('forbiddenTitle')} text={t('forbiddenText')} />
      </div>
    );
  }
  return <Outlet />;
}
