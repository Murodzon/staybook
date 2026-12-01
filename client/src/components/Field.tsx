// Поле с подписью и сообщением об ошибке под ним (UX-3).
import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { input as inputClass } from './ui';

type Common = { label: string; error?: string; hint?: string };

function Wrapper({ id, label, error, hint, children }: Common & { id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {hint && !error && <span className="text-sm text-slate-500 dark:text-slate-400">{hint}</span>}
      {error && (
        <span id={`${id}-error`} className="text-sm font-medium text-red-700 dark:text-red-400">
          {error}
        </span>
      )}
    </div>
  );
}

const aria = (id: string, error?: string) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
  className: inputClass,
});

export const Field = forwardRef<HTMLInputElement, Common & InputHTMLAttributes<HTMLInputElement>>(
  function Field({ label, error, hint, ...props }, ref) {
    const id = useId();
    return (
      <Wrapper id={id} label={label} error={error} hint={hint}>
        <input {...props} {...aria(id, error)} ref={ref} />
      </Wrapper>
    );
  },
);

export const TextArea = forwardRef<HTMLTextAreaElement, Common & TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea({ label, error, hint, ...props }, ref) {
    const id = useId();
    return (
      <Wrapper id={id} label={label} error={error} hint={hint}>
        <textarea rows={3} {...props} {...aria(id, error)} ref={ref} />
      </Wrapper>
    );
  },
);
