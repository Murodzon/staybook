import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useApiErrorText } from '../components/ApiStatus';
import { Field } from '../components/Field';
import { errorBox, muted, narrowPage, noteBox, panel, primaryButton, secondaryButton, textLink, title } from '../components/ui';
import { adoptUser, apiSignIn } from '../lib/api/auth';
import { ApiError } from '../lib/api/catalog';
import { safeNext, signInSchema } from '../lib/authSchema';
import { currentUser, type Role } from '../lib/demo/model';
import { run, useDemo } from '../lib/demo/store';
import type { TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';

export const homeFor = (role: Role) => (role === 'manager' ? '/manage' : '/');

export function SignInPage() {
  const { t } = usePreferences();
  const errorText = useApiErrorText();
  const state = useDemo();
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
  const user = currentUser(state);
  useEffect(() => {
    if (user) navigate(next ?? homeFor(user.role), { replace: true });
  }, [user, next, navigate]);

  const demoUsers = state.users.filter((item) => ['guest@staybook.test', 'manager@staybook.test', 'manager2@staybook.test'].includes(item.email));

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
              const signedIn = run((draft) => adoptUser(draft, profile));
              navigate(next ?? homeFor(signedIn.role), { replace: true });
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
          {demoUsers.map((item) => (
            <button key={item.id} type="button" onClick={() => setValue('email', item.email)} className={`${secondaryButton} flex-col !gap-0 py-1.5`}>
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
