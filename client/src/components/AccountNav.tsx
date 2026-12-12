import { NavLink, useLocation, useNavigate } from 'react-router';
import { apiSignOut } from '../lib/api/auth';
import { usePreferences } from '../lib/preferences';
import { setUser, useUser } from '../lib/session';

const item =
  'inline-flex min-h-11 cursor-pointer items-center rounded-xl px-3 text-sm font-bold text-white/85 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:text-white';

export function AccountNav() {
  const user = useUser();
  const { t } = usePreferences();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const isAuthPage = pathname === '/signin' || pathname === '/signup';
  const next = isAuthPage || pathname === '/' ? '' : `?next=${encodeURIComponent(pathname + search)}`;

  return (
    <nav aria-label={t('mainNav')} className="flex flex-wrap items-center gap-1">
      {!user ? (
        <NavLink to={`/signin${next}`} className={item}>
          {t('signIn')}
        </NavLink>
      ) : (
        <>
          {user.role === 'guest' && (
            <>
              <NavLink to="/bookings" className={item}>
                {t('myBookings')}
              </NavLink>
              <NavLink to="/favorites" className={item}>
                {t('favorites')}
              </NavLink>
            </>
          )}
          {user.role === 'manager' && (
            <NavLink to="/manage" className={item}>
              {t('myHotels')}
            </NavLink>
          )}
          <NavLink to="/profile" className={`${item} max-w-40`}>
            <span className="truncate">{user.fullName}</span>
          </NavLink>
          <button
            type="button"
            className={item}
            onClick={() => {
              // Сначала переход, потом выход: иначе защищённая страница отправит на форму входа.
              navigate('/');
              setUser(null);
              apiSignOut().catch(() => {}); // если сервер недоступен, cookie сама истечёт через 7 дней
            }}
          >
            {t('signOut')}
          </button>
        </>
      )}
    </nav>
  );
}
