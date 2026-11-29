import { Icon } from './Icon';

// Крупное сообщение вместо списка: ничего не найдено, неверные параметры, раздел в разработке.
export function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-white/20 dark:bg-[#101c1b]">
      <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-white/10 dark:text-teal-300">
        <Icon name="search" className="size-7" />
      </span>
      <p className="text-lg font-extrabold">{title}</p>
      <p className="mt-1 text-slate-600 dark:text-slate-300">{text}</p>
    </div>
  );
}
