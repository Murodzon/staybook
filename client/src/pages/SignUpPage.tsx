import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Field } from '../components/Field';
import { narrowPage, noteBox, panel, primaryButton, textLink, title } from '../components/ui';
import { safeNext, signUpSchema } from '../lib/authSchema';
import { signUp } from '../lib/demo/auth';
import { AppError } from '../lib/demo/model';
import { run } from '../lib/demo/store';
import type { TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { homeFor } from './SignInPage';

export function SignUpPage() {
  const { t } = usePreferences();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { register, handleSubmit, setError, formState: { errors } } = useForm({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: '', email: '', password: '', isHotelManager: false },
  });
  const error = (message?: string) => (message ? t(message as TextKey) : undefined);

  return (
    <div className={narrowPage}>
      <div className={panel}>
        <h1 className={title}>{t('signUpTitle')}</h1>
        <p className={`mt-4 ${noteBox}`}>{t('demoAuthNote')}</p>
        <form
          noValidate
          className="mt-4 flex flex-col gap-4"
          onSubmit={handleSubmit(({ password: _unused, ...input }) => {
            try {
              const user = run((state) => signUp(state, input));
              navigate(safeNext(params.get('next')) ?? homeFor(user.role), { replace: true });
            } catch (err) {
              if (!(err instanceof AppError) || err.code !== 'EMAIL_IN_USE') throw err;
              setError('email', { message: 'err_EMAIL_IN_USE' satisfies TextKey });
            }
          })}
        >
          <Field label={t('fullName')} autoComplete="name" error={error(errors.fullName?.message)} {...register('fullName')} />
          <Field label={t('email')} type="email" autoComplete="email" error={error(errors.email?.message)} {...register('email')} />
          <Field label={t('password')} type="password" autoComplete="off" hint={t('passwordHint')} error={error(errors.password?.message)} {...register('password')} />
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="size-5 accent-brand-600" {...register('isHotelManager')} />
            {t('isHotelManager')}
          </label>
          <button type="submit" className={primaryButton}>{t('createAccount')}</button>
        </form>
        <p className="mt-5">
          {t('haveAccount')}{' '}
          <Link to={{ pathname: '/signin', search: params.toString() }} className={textLink}>{t('signIn')}</Link>
        </p>
      </div>
    </div>
  );
}
