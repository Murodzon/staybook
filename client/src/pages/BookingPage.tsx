import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiStatus, useApiErrorText } from '../components/ApiStatus';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { PhaseBadge } from '../components/PhaseBadge';
import { ReviewForm, Stars } from '../components/Reviews';
import { backLink, dangerButton, errorBox, muted, narrowPage, panel, successBox, title } from '../components/ui';
import { cancelBooking, createReview, getBooking, type ApiBooking } from '../lib/api/bookings';
import { ApiError, useApi } from '../lib/api/catalog';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';

export function BookingPage() {
  const id = Number(useParams().bookingId);
  const { t, lang } = usePreferences();
  const errorText = useApiErrorText();
  const { money, date, city } = useFormat();
  const created = (useLocation().state as { created?: boolean } | null)?.created;
  const [asking, setAsking] = useState(false);
  // Ответ сервера после отмены или отзыва: показываем его вместо загруженного вначале.
  const [updated, setUpdated] = useState<ApiBooking>();
  const [done, setDone] = useState<'bookingCancelled' | 'reviewSaved'>();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);

  const result = useApi(
    Number.isInteger(id) && id > 0 ? (signal) => getBooking(id, lang, signal) : () => Promise.reject(new ApiError('NOT_FOUND')),
    [id, lang],
  );

  const back = (
    <Link to="/bookings" className={backLink}><Icon name="arrowLeft" />{t('allBookings')}</Link>
  );

  if (result.status !== 'done') {
    return (
      <div className={narrowPage}>
        {back}
        {result.status === 'error' && result.code === 'NOT_FOUND'
          ? <Notice title={t('bookingNotFound')} text={t('err_NOT_FOUND')} />
          : <ApiStatus result={result} />}
      </div>
    );
  }
  const booking = updated ?? result.data;

  const send = async (request: () => Promise<ApiBooking>, message: 'bookingCancelled' | 'reviewSaved') => {
    setBusy(true);
    setFailure(undefined);
    try {
      setUpdated(await request());
      setDone(message);
    } catch (err) {
      setFailure(err instanceof ApiError ? err.code : 'INTERNAL');
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    setAsking(false);
    void send(() => cancelBooking(id, lang), 'bookingCancelled');
  };

  const rows = [
    [t('reference'), booking.reference],
    [t('city'), city(booking.hotel.city)],
    [t('roomsTitleShort'), `${t('roomName').replace('{number}', booking.room.number)} · ${booking.room.type}`],
    [t('checkIn'), date(booking.checkIn)],
    [t('checkOut'), date(booking.checkOut)],
    [t('guestsCount'), String(booking.guests)],
  ];

  return (
    <div className={narrowPage}>
      {back}
      {created && !done && booking.status === 'confirmed' && (
        <p role="status" className={`mt-3 ${successBox}`}>{t('bookingCreated')} {booking.reference}</p>
      )}
      {done && <p role="status" className={`mt-3 ${successBox}`}>{t(done)}</p>}
      <div className={`mt-3 ${panel}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className={title}>{booking.hotel.name}</h1>
          <PhaseBadge phase={booking.phase} />
        </div>
        <dl className="mt-5 space-y-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className={muted}>{label}</dt>
              <dd className="min-w-0 text-right font-bold break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
          <p className={muted}>
            {t('priceCalc').replace('{nights}', String(booking.nights)).replace('{price}', money(booking.pricePerNight))}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-lg font-bold">{t('total')}</span>
            <span className="text-3xl font-extrabold">{money(booking.totalPrice)}</span>
          </p>
        </div>
        {failure && <p role="alert" className={`mt-4 ${errorBox}`}>{errorText(failure)}</p>}
        {booking.canCancel && (
          <button type="button" disabled={busy} className={`mt-5 w-full ${dangerButton}`} onClick={() => setAsking(true)}>
            {t('cancelBooking')}
          </button>
        )}
        {booking.phase === 'current' && <p className={`mt-5 text-sm ${muted}`}>{t('cannotCancel')}</p>}
      </div>
      {booking.canReview && (
        <section className={`mt-4 ${panel}`}>
          <h2 className="mb-3 text-xl font-extrabold">{t('leaveReview')}</h2>
          <ReviewForm onSend={(review) => void (busy || send(() => createReview(id, review, lang), 'reviewSaved'))} />
        </section>
      )}
      {booking.review && (
        <section className={`mt-4 ${panel}`}>
          <h2 className="mb-2 text-xl font-extrabold">{t('yourReview')}</h2>
          <Stars rating={booking.review.rating} />
          {booking.review.comment && <p className={`mt-2 break-words whitespace-pre-line ${muted}`}>{booking.review.comment}</p>}
        </section>
      )}
      {asking && (
        <ConfirmDialog
          title={t('cancelTitle')}
          text={t('cancelText')}
          confirmLabel={t('confirmCancel')}
          cancelLabel={t('keepBooking')}
          onConfirm={cancel}
          onClose={() => setAsking(false)}
        />
      )}
    </div>
  );
}
