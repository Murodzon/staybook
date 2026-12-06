import type { Loaded } from '../lib/api/catalog';
import { dictionaries, type TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { Notice } from './Notice';
import { muted } from './ui';

// Текст ошибки по коду ответа API; незнакомый код — общая ошибка сервера.
export function useApiErrorText() {
  const { t } = usePreferences();
  return (code: string) => {
    const key = `err_${code}`;
    return key in dictionaries.ru ? t(key as TextKey) : t('err_INTERNAL');
  };
}

// Пока идёт запрос — «Загрузка…», при ошибке — понятный текст по коду ответа API.
export function ApiStatus({ result }: { result: Exclude<Loaded<unknown>, { status: 'done' }> }) {
  const { t } = usePreferences();
  const errorText = useApiErrorText();
  if (result.status === 'loading') {
    return <p role="status" className={`mt-6 ${muted}`}>{t('loading')}</p>;
  }
  return <Notice title={t('apiErrorTitle')} text={errorText(result.code)} />;
}
