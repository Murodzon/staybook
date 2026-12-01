import type { Phase } from '../lib/demo/bookings';
import { usePreferences } from '../lib/preferences';

const COLORS: Record<Phase, string> = {
  upcoming: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  current: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  past: 'bg-slate-200 text-slate-800 dark:bg-white/10 dark:text-slate-200',
  cancelled: 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200',
};

export function PhaseBadge({ phase }: { phase: Phase }) {
  const { t } = usePreferences();
  return <span className={`rounded-full px-3 py-1 text-sm font-bold ${COLORS[phase]}`}>{t(`phase_${phase}`)}</span>;
}
