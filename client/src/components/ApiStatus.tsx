import type { Loaded } from '../lib/api/catalog';
import { dictionaries, type TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { Notice } from './Notice';
import { muted } from './ui';

// Пока идёт запрос — «Загрузка…», при ошибке — понятный текст по коду ответа API.
export function ApiStatus({ result }: { result: Exclude<Loaded<unknown>, { status: 'done' }> }) {
  const { t } = usePreferences();
  if (result.status === 'loading') {
    return <p role="status" className={`mt-6 ${muted}`}>{t('loading')}</p>;
  }
  const key = `err_${result.code}`;
  const text = key in dictionaries.ru ? t(key as TextKey) : t('err_INTERNAL');
  return <Notice title={t('apiErrorTitle')} text={text} />;
}
