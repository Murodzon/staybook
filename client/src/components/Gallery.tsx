// Три фото отеля. Нажатие открывает крупный просмотр: стрелки листают, Esc закрывает.
import { useEffect, useRef, useState } from 'react';
import { usePreferences } from '../lib/preferences';
import { Icon } from './Icon';
import { PhotoLabel } from './PhotoLabel';

type Props = { photos: string[]; hotelName: string };

const round =
  'grid size-11 cursor-pointer place-items-center rounded-full bg-black/70 text-white hover:bg-black';

function Viewer({ photos, alt, start, onClose }: { photos: string[]; alt: (i: number) => string; start: number; onClose: () => void }) {
  const { t } = usePreferences();
  const [index, setIndex] = useState(start);
  const ref = useRef<HTMLDialogElement>(null);
  const move = (step: number) => setIndex((current) => (current + step + photos.length) % photos.length);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') move(-1);
        if (event.key === 'ArrowRight') move(1);
      }}
      aria-label={alt(index)}
      className="m-auto w-[min(64rem,calc(100%-1rem))] max-w-none bg-transparent backdrop:bg-black/85"
    >
      <div className="relative">
        <img src={photos[index]} alt={alt(index)} width={1200} height={800} className="max-h-[75vh] w-full rounded-2xl bg-black object-contain" />
        <PhotoLabel />
      </div>
      <div className="mt-3 flex items-center justify-center gap-4 text-white">
        <button type="button" className={round} onClick={() => move(-1)} aria-label={t('prevPhoto')}>
          <Icon name="arrowLeft" />
        </button>
        <span aria-live="polite" className="font-bold">{index + 1} / {photos.length}</span>
        <button type="button" className={round} onClick={() => move(1)} aria-label={t('nextPhoto')}>
          <Icon name="arrowLeft" className="size-5 rotate-180" />
        </button>
        <button type="button" className="min-h-11 cursor-pointer rounded-full bg-white px-5 font-extrabold text-ink" onClick={onClose} autoFocus>
          {t('closePhoto')}
        </button>
      </div>
    </dialog>
  );
}

export function Gallery({ photos, hotelName }: Props) {
  const { t } = usePreferences();
  const [open, setOpen] = useState<number>();
  const alt = (index: number) =>
    t('photoAlt').replace('{hotel}', hotelName).replace('{number}', String(index + 1));

  return (
    <div className="mt-3">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:grid-rows-2">
        {photos.map((src, index) => (
          <li key={src} className={`relative ${index === 0 ? 'col-span-2 sm:row-span-2' : ''}`}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={`${t('openPhoto')}: ${alt(index)}`}
              className="block size-full cursor-zoom-in overflow-hidden rounded-2xl"
            >
              <img src={src} alt="" width={1200} height={800} className="size-full object-cover transition hover:scale-105" />
            </button>
            {index === 0 && <PhotoLabel />}
          </li>
        ))}
      </ul>
      {open !== undefined && <Viewer photos={photos} alt={alt} start={open} onClose={() => setOpen(undefined)} />}
    </div>
  );
}
