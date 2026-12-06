import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useApiErrorText } from '../components/ApiStatus';
import { Field } from '../components/Field';
import { errorBox, narrowPage, panel, primaryButton, textLink, title } from '../components/ui';
import { adoptUser, apiSignUp } from '../lib/api/auth';
import { ApiError } from '../lib/api/catalog';
import { safeNext, signUpSchema } from '../lib/authSchema';
import { currentUser } from '../lib/demo/model';
import { run, useDemo } from '../lib/demo/store';
import type { TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { homeFor } from './SignInPage';

export function SignUpPage() {
  const { t } = usePreferences();
  const errorText = useApiErrorText();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [failure, setFailure] = useState<string>();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '', isHotelManager: false },
  });
  const error = (message?: string) => (message ? t(message as TextKey) : undefined);
  const next = safeNext(params.get('next'));

  const user = currentUser(useDemo());
  useEffect(() => {
    if (user) navigate(next ?? homeFor(user.role), { replace: true });
  }, [user, next, navigate]);

  return (
    <div className={narrowPage}>
      <div className={panel}>
        <h1 className={title}>{t('signUpTitle')}</h1>
        <form
          noValidate
          className="mt-4 flex flex-col gap-4"
          onSubmit={handleSubmit(async (input) => {
            setFailure(undefined);
            try {
              const profile = await apiSignUp(input);
              const created = run((draft) => adoptUser(draft, profile));
              navigate(next ?? homeFor(created.role), { replace: true });
            } catch (err) {
              const code = err instanceof ApiError ? err.code : 'INTERNAL';
              if (code === 'EMAIL_IN_USE') setError('email', { message: 'err_EMAIL_IN_USE' satisfies TextKey });
              else setFailure(code);
            }
          })}
        >
          {failure && <p role="alert" className={errorBox}>{errorText(failure)}</p>}
          <Field label={t('fullName')} autoComplete="name" error={error(errors.fullName?.message)} {...register('fullName')} />
          <Field label={t('email')} type="email" autoComplete="email" error={error(errors.email?.message)} {...register('email')} />
          <Field label={t('password')} type="password" autoComplete="new-password" hint={t('passwordHint')} error={error(errors.password?.message)} {...register('password')} />
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="size-5 accent-brand-600" {...register('isHotelManager')} />
            {t('isHotelManager')}
          </label>
          <button type="submit" disabled={isSubmitting} className={primaryButton}>{t('createAccount')}</button>
        </form>
        <p className="mt-5">
          {t('haveAccount')}{' '}
          <Link to={{ pathname: '/signin', search: params.toString() }} className={textLink}>{t('signIn')}</Link>
        </p>
      </div>
    </div>
  );
}
