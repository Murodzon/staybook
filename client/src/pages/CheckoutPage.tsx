import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiStatus, useApiErrorText } from '../components/ApiStatus';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { backLink, errorBox, muted, narrowPage, noteBox, panel, primaryButton, title } from '../components/ui';
import { createBooking, getQuote, type Quote } from '../lib/api/bookings';
import { ApiError, useApi } from '../lib/api/catalog';
import { todayInAppTz } from '../lib/dates';
import { assertStay } from '../lib/demo/catalog';
import { AppError } from '../lib/demo/model';
import { usePreferences } from '../lib/preferences';
import { useFormat } from '../lib/useFormat';

export function CheckoutPage() {
  const [params] = useSearchParams();
  const { t, lang } = usePreferences();
  const errorText = useApiErrorText();
  const { money, date, city } = useFormat();
  const navigate = useNavigate();
  const [failure, setFailure] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const roomId = Number(params.get('roomId'));
  const stay = {
    checkIn: params.get('checkIn') ?? '',
    checkOut: params.get('checkOut') ?? '',
    guests: Number(params.get('guests')),
  };

  // Адрес проверяем до запроса: неверные даты и число гостей сервер не увидит.
  let problem: string | undefined;
  try {
    if (!Number.isInteger(roomId) || roomId < 1 || !Number.isInteger(stay.guests) || stay.guests < 1) throw new AppError('VALIDATION_FAILED');
    assertStay(stay, todayInAppTz());
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    problem = err.code;
  }

  const result = useApi(
    problem ? null : (signal) => getQuote(roomId, stay, lang, signal),
    [roomId, stay.checkIn, stay.checkOut, stay.guests, lang, refresh],
  );
  // Показываем последний полученный расчёт: при повторном запросе форма не пропадает.
  const [current, setCurrent] = useState<Quote>();
  // Итог, который гость видел. Если цена изменится, нужно подтвердить заново.
  const [accepted, setAccepted] = useState<number>();
  useEffect(() => {
    if (result.status === 'done') {
      setCurrent(result.data);
      setAccepted((seen) => seen ?? result.data.totalPrice);
    }
  }, [result]);

  if (problem || (!current && result.status === 'error' && result.code !== 'NETWORK' && result.code !== 'INTERNAL')) {
    const code = problem ?? (result.status === 'error' ? result.code : 'INTERNAL');
    return (
      <div className={narrowPage}>
        <Link to="/" className={backLink}><Icon name="arrowLeft" />{t('newSearch')}</Link>
        <Notice title={t('badSearchTitle')} text={errorText(code)} />
      </div>
    );
  }
  if (!current) {
    return (
      <div className={narrowPage}>
        <Link to="/" className={backLink}><Icon name="arrowLeft" />{t('newSearch')}</Link>
        {result.status !== 'done' && <ApiStatus result={result} />}
      </div>
    );
  }

  const unavailable = current.unavailableReason
    ? current.unavailableReason === 'CAPACITY' ? 'GUESTS_OVER_CAPACITY' : 'ROOM_NOT_AVAILABLE'
    : undefined;
  const total = current.totalPrice;
  const priceChanged = accepted !== undefined && accepted !== total;
  const hotelUrl = `/hotels/${current.hotelId}?${new URLSearchParams({ checkIn: stay.checkIn, checkOut: stay.checkOut, guests: String(stay.guests) })}`;

  const confirm = async () => {
    if (priceChanged) setAccepted(total);
    setBusy(true);
    setFailure(undefined);
    try {
      const booking = await createBooking({ roomId, ...stay, expectedTotal: total }, lang);
      navigate(`/bookings/${booking.id}`, { replace: true, state: { created: true } });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setFailure(code);
      // Цена изменилась или номер заняли: заново спрашиваем у сервера актуальные данные.
      if (code === 'QUOTE_CHANGED' || code === 'ROOM_NOT_AVAILABLE') setRefresh((n) => n + 1);
    } finally {
      setBusy(false);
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

        {(unavailable ?? failure) && <p role="alert" className={`mt-4 ${errorBox}`}>{errorText((unavailable ?? failure)!)}</p>}
        {priceChanged && !unavailable && <p role="alert" className={`mt-4 ${noteBox}`}>{t('err_QUOTE_CHANGED')}</p>}

        <button type="button" disabled={!!unavailable || busy} onClick={confirm} className={`mt-5 w-full ${primaryButton}`}>
          {t(priceChanged ? 'confirmNewPrice' : 'confirmBooking')}
        </button>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{t('bookingSavedNote')}</p>
      </div>
    </div>
  );
}
