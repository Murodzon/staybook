import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useApiErrorText } from '../components/ApiStatus';
import { Field } from '../components/Field';
import { errorBox, muted, narrowPage, noteBox, panel, primaryButton, secondaryButton, textLink, title } from '../components/ui';
import { apiSignIn } from '../lib/api/auth';
import { ApiError } from '../lib/api/catalog';
import { safeNext, signInSchema } from '../lib/authSchema';
import type { TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { setUser, useUser } from '../lib/session';
import type { Role } from '../lib/types';

export const homeFor = (role: Role) => (role === 'manager' ? '/manage' : '/');

// Аккаунты из тестовых данных сервера (server/src/seed-data.ts); пароль задаётся в .env.
const TEST_ACCOUNTS: { fullName: string; email: string; role: Role }[] = [
  { fullName: 'Анна', email: 'guest@staybook.test', role: 'guest' },
  { fullName: 'Менеджер Ала-Тоо', email: 'manager@staybook.test', role: 'manager' },
  { fullName: 'Менеджер Ош Плаза', email: 'manager2@staybook.test', role: 'manager' },
];

export function SignInPage() {
  const { t } = usePreferences();
  const errorText = useApiErrorText();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const error = (message?: string) => (message ? t(message as TextKey) : undefined);
  const next = safeNext(params.get('next'));

  // Уже вошли (например, сервер подтвердил вход после перезагрузки) — форма не нужна.
  const user = useUser();
  useEffect(() => {
    if (user) navigate(next ?? homeFor(user.role), { replace: true });
  }, [user, next, navigate]);

  return (
    <div className={narrowPage}>
      <div className={panel}>
        <h1 className={title}>{t('signInTitle')}</h1>
        <form
          noValidate
          onSubmit={handleSubmit(async ({ email, password }) => {
            setFailure(undefined);
            try {
              const profile = await apiSignIn(email, password);
              setUser(profile);
              navigate(next ?? homeFor(profile.role), { replace: true });
            } catch (err) {
              setFailure(err instanceof ApiError ? err.code : 'INTERNAL');
            }
          })}
          className="mt-4 flex flex-col gap-4"
        >
          {failure && <p role="alert" className={errorBox}>{errorText(failure)}</p>}
          <Field label={t('email')} type="email" autoComplete="email" error={error(errors.email?.message)} {...register('email')} />
          <Field label={t('password')} type="password" autoComplete="current-password" error={error(errors.password?.message)} {...register('password')} />
          <button type="submit" disabled={isSubmitting} className={primaryButton}>{t('signIn')}</button>
        </form>
        <p className={`mt-5 text-sm font-semibold ${muted}`}>{t('demoAccounts')}</p>
        <p className={`mt-2 ${noteBox}`}>{t('testAccountsNote')}</p>
        <div className="mt-2 flex flex-col gap-2">
          {TEST_ACCOUNTS.map((item) => (
            <button key={item.email} type="button" onClick={() => setValue('email', item.email)} className={`${secondaryButton} flex-col !gap-0 py-1.5`}>
              <span>{item.fullName} · {t(item.role === 'manager' ? 'roleManager' : 'roleGuest')}</span>
              <span className={`text-xs font-medium break-all ${muted}`}>{item.email}</span>
            </button>
          ))}
        </div>
        <p className="mt-5">
          {t('noAccount')}{' '}
          <Link to={{ pathname: '/signup', search: params.toString() }} className={textLink}>{t('signUp')}</Link>
        </p>
      </div>
    </div>
  );
}
