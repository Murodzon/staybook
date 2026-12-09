// Кто вошёл. Токен лежит в httpOnly cookie и сайту не виден; здесь только имя и роль для интерфейса.
// Настоящие права всегда проверяет сервер.
import { useSyncExternalStore } from 'react';
import type { Role } from './types';

export type User = { id: number; fullName: string; email: string; role: Role; createdAt?: string };

const KEY = 'staybook.user';

const load = (): User | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as User | null;
  } catch {
    return null;
  }
};

let user = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

// Изменения из другой вкладки.
globalThis.addEventListener?.('storage', (event: StorageEvent) => {
  if (event.key !== KEY) return;
  user = load();
  emit();
});

export const currentUser = () => user;

export function setUser(next: User | null) {
  user = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    /* вход проживёт до перезагрузки страницы */
  }
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useUser = (): User | null => useSyncExternalStore(subscribe, () => user);
