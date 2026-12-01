// Общие классы, чтобы страницы выглядели одинаково.
export const page = 'mx-auto max-w-5xl px-4 py-8 sm:px-6';
export const narrowPage = 'mx-auto max-w-md px-4 py-10 sm:px-6';
export const title = 'text-3xl font-extrabold tracking-tight break-words';
export const panel = 'rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-[#101c1b]';
export const muted = 'text-slate-600 dark:text-slate-300';
export const textLink = 'font-bold text-brand-700 hover:underline dark:text-teal-300';
export const backLink = `inline-flex min-h-11 items-center gap-2 ${textLink}`;

const button =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 font-extrabold transition disabled:cursor-default disabled:opacity-50';
export const primaryButton = `${button} bg-sun text-ink hover:bg-sun-hover`;
export const secondaryButton = `${button} border border-slate-300 hover:bg-slate-100 dark:border-white/20 dark:hover:bg-white/10`;
export const dangerButton = `${button} bg-red-700 text-white hover:bg-red-800`;

export const input =
  'min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100 aria-invalid:border-red-500 dark:border-white/20 dark:bg-white/5 dark:focus:ring-brand-600/40';
export const errorBox =
  'rounded-xl border border-red-300 bg-red-50 px-4 py-3 font-semibold text-red-800 dark:border-red-400/40 dark:bg-red-950/60 dark:text-red-200';
export const successBox =
  'rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 font-semibold text-emerald-900 dark:border-emerald-400/40 dark:bg-emerald-950/60 dark:text-emerald-200';
export const noteBox =
  'rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/50 dark:text-amber-100';
