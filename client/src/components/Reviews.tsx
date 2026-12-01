import { useState, type FormEvent } from 'react';
import type { TextKey } from '../lib/i18n';
import { usePreferences } from '../lib/preferences';
import { Icon } from './Icon';
import { TextArea } from './Field';
import { muted, primaryButton } from './ui';

export function Stars({ rating }: { rating: number }) {
  const { t } = usePreferences();
  return (
    <span role="img" aria-label={t('ratingValue').replace('{value}', String(rating))} className="inline-flex text-sun">
      {[1, 2, 3, 4, 5].map((value) => (
        <Icon key={value} name="star" className={`size-5 ${value <= rating ? 'fill-current' : 'opacity-40'}`} />
      ))}
    </span>
  );
}

export function ReviewForm({ onSend }: { onSend: (review: { rating: number; comment: string }) => void }) {
  const { t } = usePreferences();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<TextKey>();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!rating) return setError('errRating');
    if (comment.trim().length > 1000) return setError('errComment');
    onSend({ rating, comment });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <fieldset>
        <legend className="text-sm font-bold">{t('yourRating')}</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className="grid size-11 cursor-pointer place-items-center rounded-xl border border-slate-300 font-extrabold has-checked:border-sun has-checked:bg-sun has-checked:text-ink has-focus-visible:ring-4 has-focus-visible:ring-brand-100 dark:border-white/20"
            >
              <input
                type="radio"
                name="rating"
                className="sr-only"
                checked={rating === value}
                onChange={() => {
                  setRating(value);
                  setError(undefined);
                }}
                aria-label={t('ratingValue').replace('{value}', String(value))}
              />
              {value}
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea label={t('commentLabel')} hint={t('commentHint')} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
      {error && <p role="alert" className="font-semibold text-red-700 dark:text-red-400">{t(error)}</p>}
      <button type="submit" className={`self-start ${primaryButton}`}>{t('sendReview')}</button>
    </form>
  );
}

type Item = { id: number; rating: number; comment: string; createdAt: string; author: string };

export function ReviewList({ items, formatDate }: { items: Item[]; formatDate: (date: string) => string }) {
  const { t } = usePreferences();
  if (items.length === 0) return <p className={`mt-3 ${muted}`}>{t('noReviewsYet')}</p>;
  return (
    <ul className="mt-4 space-y-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#101c1b]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-extrabold break-words">{item.author}</span>
            <Stars rating={item.rating} />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{formatDate(item.createdAt.slice(0, 10))}</p>
          {item.comment && <p className={`mt-2 break-words whitespace-pre-line ${muted}`}>{item.comment}</p>}
        </li>
      ))}
    </ul>
  );
}
