import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Field } from '../components/Field';
import { errorBox, muted, narrowPage, noteBox, panel, primaryButton, secondaryButton, textLink, title } from '../components/ui';
import { safeNext, signInSchema } from '../lib/authSchema';
import { signIn } from '../lib/demo/auth';
import { AppError, type ErrorCode, type Role } from '../lib/demo/model';
import { run, useDemo } from '../lib/demo/store';
import type { TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';

export const homeFor = (role: Role) => (role === 'manager' ? '/manage' : '/');

export function SignInPage() {
  const { t } = usePreferences();
  const { users } = useDemo();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [failure, setFailure] = useState<ErrorCode>();
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: '', password: '' },
  });
  const error = (message?: string) => (message ? t(message as TextKey) : undefined);

  const enter = (email: string) => {
    try {
      const user = run((state) => signIn(state, email));
      navigate(safeNext(params.get('next')) ?? homeFor(user.role), { replace: true });
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      setFailure(err.code);
    }
  };
  const demoUsers = users.filter((user) => ['guest@staybook.test', 'manager@staybook.test', 'manager2@staybook.test'].includes(user.email));

  return (
    <div className={narrowPage}>
      <div className={panel}>
        <h1 className={title}>{t('signInTitle')}</h1>
        <p className={`mt-4 ${noteBox}`}>{t('demoAuthNote')}</p>
        <form noValidate onSubmit={handleSubmit(({ email }) => enter(email))} className="mt-4 flex flex-col gap-4">
          {failure && <p role="alert" className={errorBox}>{t(`err_${failure}`)}</p>}
          <Field label={t('email')} type="email" autoComplete="email" error={error(errors.email?.message)} {...register('email')} />
          <Field label={t('password')} type="password" autoComplete="off" error={error(errors.password?.message)} {...register('password')} />
          <button type="submit" className={primaryButton}>{t('signIn')}</button>
        </form>
        <p className={`mt-5 text-sm font-semibold ${muted}`}>{t('demoAccounts')}</p>
        <div className="mt-2 flex flex-col gap-2">
          {demoUsers.map((user) => (
            <button key={user.id} type="button" onClick={() => enter(user.email)} className={`${secondaryButton} flex-col !gap-0 py-1.5`}>
              <span>{user.fullName} · {t(user.role === 'manager' ? 'roleManager' : 'roleGuest')}</span>
              <span className={`text-xs font-medium break-all ${muted}`}>{user.email}</span>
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
