// Выполняет действие менеджера и показывает, что получилось.
import { useState } from 'react';
import { ApiError } from '../../lib/api/catalog';
import { usePreferences } from '../../lib/preferences';
import { useApiErrorText } from '../ApiStatus';
import { errorBox, successBox } from '../ui';

export function useAction() {
  const { t } = usePreferences();
  const errorText = useApiErrorText();
  const [result, setResult] = useState<{ error?: ApiError }>();

  const act = async (operation: () => Promise<unknown>): Promise<boolean> => {
    setResult(undefined);
    try {
      await operation();
      setResult({});
      return true;
    } catch (err) {
      setResult({ error: err instanceof ApiError ? err : new ApiError('INTERNAL') });
      return false;
    }
  };

  const message = !result ? null : result.error ? (
    <div role="alert" className={errorBox}>
      <p>{errorText(result.error.code)}</p>
      {result.error.bookings && (
        <p className="mt-1 text-sm">{t('conflictBookings')} {result.error.bookings.join(', ')}</p>
      )}
    </div>
  ) : (
    <p role="status" className={successBox}>{t('saved')}</p>
  );

  return { act, message };
}
