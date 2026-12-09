// Сверка входа с сервером при открытии сайта: cookie могла истечь, или пользователь вошёл в другом окне.
import { useEffect } from 'react';
import { setUser } from '../session';
import { apiProfile } from './auth';
import { ApiError } from './catalog';

export function useSessionCheck() {
  useEffect(() => {
    const controller = new AbortController();
    apiProfile(controller.signal).then(setUser, (err) => {
      if (controller.signal.aborted) return;
      // Сервер сказал «не вошли» — сбрасываем вход. Сбой сети вход не трогает.
      if (err instanceof ApiError && err.code === 'UNAUTHORIZED') setUser(null);
    });
    return () => controller.abort();
  }, []);
}
