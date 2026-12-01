import { useNavigate } from 'react-router';
import { muted, narrowPage, panel, secondaryButton, title } from '../components/ui';
import { currentUser } from '../lib/demo/model';
import { resetDemo, useDemo } from '../lib/demo/store';
import { formatDate } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';

export function ProfilePage() {
  const user = currentUser(useDemo())!; // страница открывается только после входа
  const { t, lang } = usePreferences();
  const navigate = useNavigate();
  const rows = [
    [t('fullName'), user.fullName],
    [t('email'), user.email],
    [t('role'), t(user.role === 'manager' ? 'roleManager' : 'roleGuest')],
    [t('registeredAt'), formatDate(user.createdAt.slice(0, 10), lang)],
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
        <p className={`mt-8 text-sm ${muted}`}>{t('resetDemoHint')}</p>
        <button
          type="button"
          className={`mt-2 ${secondaryButton}`}
          onClick={() => {
            if (!window.confirm(t('resetConfirm'))) return;
            navigate('/');
            resetDemo();
          }}
        >
          {t('resetDemo')}
        </button>
      </div>
    </div>
  );
}
