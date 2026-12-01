import { useSyncExternalStore } from 'react';
import { todayInAppTz } from '../dates';
import type { State } from './model';
import { createDemoState } from './seed';

const KEY = 'staybook.demo';

const load = (): State | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as State | null;
    return saved?.version === 1 ? saved : null;
  } catch {
    return null;
  }
};

const save = (next: State) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* данные проживут до перезагрузки страницы */
  }
};

let state: State = load() ?? createDemoState(todayInAppTz());
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

// Изменения из другой вкладки.
globalThis.addEventListener?.('storage', (event: StorageEvent) => {
  if (event.key !== KEY) return;
  state = load() ?? createDemoState(todayInAppTz());
  emit();
});

// Как транзакция: операция меняет копию, и при ошибке ничего не сохраняется.
export function run<T>(operation: (draft: State) => T): T {
  const draft = structuredClone(load() ?? state);
  const result = operation(draft);
  state = draft;
  save(state);
  emit();
  return result;
}

export function resetDemo() {
  state = createDemoState(todayInAppTz());
  save(state);
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useDemo = (): State => useSyncExternalStore(subscribe, () => state);
