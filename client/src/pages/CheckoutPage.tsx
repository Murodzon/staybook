import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { backLink, errorBox, muted, narrowPage, noteBox, panel, primaryButton, title } from '../components/ui';
import { todayInAppTz } from '../lib/dates';
import { createBooking, quote } from '../lib/demo/bookings';
import { assertStay } from '../lib/demo/catalog';
import { AppError, type ErrorCode } from '../lib/demo/model';
import { run, useDemo } from '../lib/demo/store';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';

export function CheckoutPage() {
  const [params] = useSearchParams();
  const state = useDemo();
  const { t, lang } = usePreferences();
  const { money, date, city } = useFormat();
  const navigate = useNavigate();
  const [failure, setFailure] = useState<ErrorCode>();

  const roomId = Number(params.get('roomId'));
  const stay = {
    checkIn: params.get('checkIn') ?? '',
    checkOut: params.get('checkOut') ?? '',
    guests: Number(params.get('guests')),
  };

  let current: ReturnType<typeof quote> | undefined;
  let problem: ErrorCode | undefined;
  try {
    if (!Number.isInteger(stay.guests) || stay.guests < 1) throw new AppError('VALIDATION_FAILED');
    assertStay(stay, todayInAppTz());
    current = quote(state, roomId, stay, lang);
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    problem = err.code;
  }

  // Итог, который гость видел. Если цена изменится, нужно подтвердить заново.
  const [accepted, setAccepted] = useState(current?.totalPrice);

  if (!current) {
    return (
      <div className={narrowPage}>
        <Link to="/" className={backLink}><Icon name="arrowLeft" />{t('newSearch')}</Link>
        <Notice title={t('badSearchTitle')} text={t(`err_${problem!}`)} />
      </div>
    );
  }

  const unavailable = current.unavailableReason
    ? current.unavailableReason === 'CAPACITY' ? 'GUESTS_OVER_CAPACITY' : 'ROOM_NOT_AVAILABLE'
    : undefined;
  const priceChanged = accepted !== current.totalPrice;
  const hotelUrl = `/hotels/${current.hotelId}?${new URLSearchParams({ checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(stay.guests) })}`;
  const total = current.totalPrice;

  const confirm = () => {
    try {
      if (priceChanged) setAccepted(total);
      const booking = run((draft) => createBooking(draft, { roomId, ...stay, expectedTotal: total }, todayInAppTz()));
      navigate(`/bookings/${booking.id}`, { replace: true, state: { created: true } });
    } catch (err) {
      if (!(err instanceof AppError)) throw err;
      setFailure(err.code);
    }
  };

  const rows = [
    [t('checkIn'), date(stay.checkIn)],
    [t('checkOut'), date(stay.checkOut)],
    [t('guestsCount'), String(stay.guests)],
  ];

  return (
    <div className={narrowPage}>
      <Link to={hotelUrl} className={backLink}><Icon name="arrowLeft" />{t('backToHotel')}</Link>
      <div className={`mt-3 ${panel}`}>
        <h1 className={title}>{t('checkoutTitle')}</h1>
        <p className={`mt-3 font-bold ${muted}`}>
          {current.hotelName} · {city(current.city)} · {t('roomName').replace('{number}', current.roomNumber)} ({current.roomType})
        </p>
        <dl className="mt-5 space-y-2">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className={muted}>{label}</dt>
              <dd className="text-right font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 border-t border-slate-200 pt-4 dark:border-white/10">
          <p className={muted}>
            {t('priceCalc').replace('{nights}', String(current.nights)).replace('{price}', money(current.pricePerNight))}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-lg font-bold">{t('total')}</span>
            <span className="text-3xl font-extrabold">{money(current.totalPrice)}</span>
          </p>
        </div>

        {(unavailable ?? failure) && <p role="alert" className={`mt-4 ${errorBox}`}>{t(`err_${(unavailable ?? failure)!}`)}</p>}
        {priceChanged && !unavailable && <p role="alert" className={`mt-4 ${noteBox}`}>{t('err_QUOTE_CHANGED')}</p>}

        <button type="button" disabled={!!unavailable} onClick={confirm} className={`mt-5 w-full ${primaryButton}`}>
          {t(priceChanged ? 'confirmNewPrice' : 'confirmBooking')}
        </button>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{t('demoDataNote')}</p>
      </div>
    </div>
  );
}
