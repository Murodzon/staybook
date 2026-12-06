// Сверка входа с сервером при открытии сайта: cookie могла истечь, или пользователь вошёл в другом окне.
import { useEffect } from 'react';
import { run } from '../demo/store';
import { adoptUser, apiProfile } from './auth';
import { ApiError } from './catalog';

export function useSessionCheck() {
  useEffect(() => {
    const controller = new AbortController();
    apiProfile(controller.signal).then(
      (profile) => run((state) => adoptUser(state, profile)),
      (err) => {
        if (controller.signal.aborted) return;
        // Сервер сказал «не вошли» — сбрасываем вход. Сбой сети вход не трогает.
        if (err instanceof ApiError && err.code === 'UNAUTHORIZED') {
          run((state) => {
            state.sessionUserId = null;
          });
        }
      },
    );
    return () => controller.abort();
  }, []);
}
