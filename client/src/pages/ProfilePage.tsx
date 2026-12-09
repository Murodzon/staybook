import { narrowPage, panel, title } from '../components/ui';
import { useSessionCheck } from '../lib/api/session';
import { formatDate } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { useUser } from '../lib/session';

export function ProfilePage() {
  useSessionCheck(); // дата регистрации есть только в профиле с сервера
  const user = useUser()!; // страница открывается только после входа
  const { t, lang } = usePreferences();
  const rows = [
    [t('fullName'), user.fullName],
    [t('email'), user.email],
    [t('role'), t(user.role === 'manager' ? 'roleManager' : 'roleGuest')],
    [t('registeredAt'), user.createdAt ? formatDate(user.createdAt.slice(0, 10), lang) : '—'],
  ];

  return (
    <div className={narrowPage}>
      <div className={panel}>
        <h1 className={title}>{t('profile')}</h1>
        <dl className="mt-5 space-y-3">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-bold break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
