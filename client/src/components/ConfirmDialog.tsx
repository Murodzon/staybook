// Встроенный <dialog>: сам удерживает фокус и закрывается клавишей Esc.
import { useEffect, useRef } from 'react';
import { dangerButton, muted, secondaryButton } from './ui';

type Props = {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog({ title, text, confirmLabel, cancelLabel, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-3xl bg-white p-6 text-ink backdrop:bg-black/60 dark:bg-[#132321] dark:text-slate-100"
    >
      <h2 id="dialog-title" className="text-xl font-extrabold">{title}</h2>
      <p className={`mt-2 ${muted}`}>{text}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" className={secondaryButton} onClick={onClose} autoFocus>
          {cancelLabel}
        </button>
        <button type="button" className={dangerButton} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
