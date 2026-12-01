// Выполняет действие менеджера и показывает, что получилось.
import { useState } from 'react';
import { AppError } from '../../lib/demo/model';
import { run } from '../../lib/demo/store';
import type { State } from '../../lib/demo/model';
import { usePreferences } from '../../lib/preferences';
import { errorBox, successBox } from '../ui';

export function useAction() {
  const { t } = usePreferences();
  const [result, setResult] = useState<{ error?: AppError }>();

  const act = (operation: (draft: State) => unknown): boolean => {
    try {
      run(operation);
      setResult({});
      return true;
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      setResult({ error: err });
      return false;
    }
  };

  const message = !result ? null : result.error ? (
    <div role="alert" className={errorBox}>
      <p>{t(`err_${result.error.code}`)}</p>
      {result.error.details && (
        <p className="mt-1 text-sm">{t('conflictBookings')} {result.error.details.join(', ')}</p>
      )}
    </div>
  ) : (
    <p role="status" className={successBox}>{t('saved')}</p>
  );

  return { act, message };
}
