import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { PhaseBadge } from '../components/PhaseBadge';
import { ReviewForm, Stars } from '../components/Reviews';
import { backLink, dangerButton, errorBox, muted, narrowPage, panel, successBox, title } from '../components/ui';
import { todayInAppTz } from '../lib/dates';
import { bookingView, cancelBooking, ownBooking } from '../lib/demo/bookings';
import { AppError, type ErrorCode } from '../lib/demo/model';
import { createReview } from '../lib/demo/reviews';
import { run, useDemo } from '../lib/demo/store';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';

export function BookingPage() {
  const id = Number(useParams().bookingId);
  const state = useDemo();
  const { t, lang } = usePreferences();
  const { money, date, city } = useFormat();
  const created = (useLocation().state as { created?: boolean } | null)?.created;
  const [asking, setAsking] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [failure, setFailure] = useState<ErrorCode>();
  const [reviewed, setReviewed] = useState(false);

  const back = (
    <Link to="/bookings" className={backLink}><Icon name="arrowLeft" />{t('allBookings')}</Link>
  );

  let found;
  try {
    found = ownBooking(state, id);
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    return (
      <div className={narrowPage}>
        {back}
        <Notice title={t('bookingNotFound')} text={t('err_NOT_FOUND')} />
      </div>
    );
  }
  const booking = bookingView(state, found, todayInAppTz(), lang);

  const cancel = () => {
    setAsking(false);
    try {
      run((draft) => cancelBooking(draft, id, todayInAppTz()));
      setCancelled(true);
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      setFailure(err.code);
    }
  };

  const sendReview = (review: { rating: number; comment: string }) => {
    try {
      run((draft) => createReview(draft, id, review, todayInAppTz()));
      setReviewed(true);
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      setFailure(err.code);
    }
  };

  const rows = [
    [t('reference'), booking.reference],
    [t('city'), city(booking.city)],
    [t('roomsTitleShort'), `${t('roomName').replace('{number}', booking.roomNumber)} · ${booking.roomType}`],
    [t('checkIn'), date(booking.checkIn)],
    [t('checkOut'), date(booking.checkOut)],
    [t('guestsCount'), String(booking.guests)],
  ];

  return (
    <div className={narrowPage}>
      {back}
      {created && !cancelled && booking.status === 'confirmed' && (
        <p role="status" className={`mt-3 ${successBox}`}>{t('bookingCreated')} {booking.reference}</p>
      )}
      {cancelled && <p role="status" className={`mt-3 ${successBox}`}>{t('bookingCancelled')}</p>}
      <div className={`mt-3 ${panel}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className={title}>{booking.hotelName}</h1>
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
        {failure && <p role="alert" className={`mt-4 ${errorBox}`}>{t(`err_${failure}`)}</p>}
        {booking.canCancel && (
          <button type="button" className={`mt-5 w-full ${dangerButton}`} onClick={() => setAsking(true)}>
            {t('cancelBooking')}
          </button>
        )}
        {booking.phase === 'current' && <p className={`mt-5 text-sm ${muted}`}>{t('cannotCancel')}</p>}
      </div>
      {reviewed && <p role="status" className={`mt-3 ${successBox}`}>{t('reviewSaved')}</p>}
      {booking.canReview && (
        <section className={`mt-4 ${panel}`}>
          <h2 className="mb-3 text-xl font-extrabold">{t('leaveReview')}</h2>
          <ReviewForm onSend={sendReview} />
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
