import { Link, useParams, useSearchParams } from 'react-router';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { Pending } from '../../components/manage/Pending';
import { backLink, input, page, panel, title } from '../../components/ui';
import { hotelBookings, hotelRooms, myHotels, useResource } from '../../lib/api/manage';
import { usePreferences } from '../../lib/preferences';
import { pick } from '../../lib/types';
import { useFormat } from '../../lib/useFormat';

export function ManageBookingsPage() {
  const hotelId = Number(useParams().hotelId);
  const { t, lang } = usePreferences();
  const { money, period } = useFormat();
  const [params, setParams] = useSearchParams(); // фильтры хранятся в адресе
  const hotels = useResource(myHotels, [hotelId]);
  const hotel = hotels.data?.find((item) => item.id === hotelId);
  const rooms = useResource((signal) => hotelRooms(hotelId, signal), [hotelId]);
  const bookings = useResource((signal) => hotelBookings(hotelId, Object.fromEntries(params), signal), [hotelId, params.toString()]);

  if (!hotel || !bookings.data) {
    return <Pending error={hotels.data && !hotel ? 'NOT_FOUND' : (hotels.error ?? bookings.error)} />;
  }
  const rows = bookings.data.items;
  const value = (name: string) => params.get(name) ?? '';
  const set = (name: string, next: string) => {
    const updated = new URLSearchParams(params);
    if (next) updated.set(name, next);
    else updated.delete(name);
    setParams(updated, { replace: true });
  };
  const select = (name: string, label: string, options: [string, string][]) => (
    <label className="flex flex-col gap-1 text-sm font-bold">
      {label}
      <select className={`${input} dark:bg-[#101c1b]`} value={value(name)} onChange={(e) => set(name, e.target.value)}>
        <option value="">{t('all')}</option>
        {options.map(([key, text]) => (
          <option key={key} value={key}>{text}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className={page}>
      <Link to={`/manage/hotels/${hotel.id}`} className={backLink}><Icon name="arrowLeft" />{t('backToHotelAdmin')}</Link>
      <h1 className={`mt-2 ${title}`}>{t('hotelBookings')}: {pick(hotel.name, lang)}</h1>

      <fieldset className={`mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${panel}`}>
        <legend className="sr-only">{t('filters')}</legend>
        {select('status', t('statusLabel'), [['confirmed', t('status_confirmed')], ['cancelled', t('status_cancelled')]])}
        {select('roomId', t('roomShort'), (rooms.data ?? []).map((r) => [String(r.id), r.number]))}
        <Field label={t('searchGuest')} type="search" value={value('q')} onChange={(e) => set('q', e.target.value)} />
        <Field label={t('checkInFrom')} type="date" value={value('checkInFrom')} onChange={(e) => set('checkInFrom', e.target.value)} />
        <Field label={t('checkInTo')} type="date" value={value('checkInTo')} onChange={(e) => set('checkInTo', e.target.value)} />
      </fieldset>

      {rows.length === 0 ? (
        <p className={`mt-4 ${panel}`}>{t('noRows')}</p>
      ) : (
        // На телефоне таблица прокручивается по горизонтали (раздел 17.6).
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-[#101c1b]" tabIndex={0}>
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead className="bg-slate-100 dark:bg-white/10">
              <tr>
                {[t('reference'), t('guest'), t('roomShort'), t('dates'), t('guestsCount'), t('total'), t('statusLabel')].map((head) => (
                  <th key={head} scope="col" className="px-4 py-3 font-extrabold">{head}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-4 py-3 font-bold whitespace-nowrap">{row.reference}</td>
                  <td className="px-4 py-3">
                    <span className="block font-bold">{row.guestName}</span>
                    {row.guestEmail}
                  </td>
                  <td className="px-4 py-3">{row.roomNumber}</td>
                  <td className="px-4 py-3">{period(row.checkIn, row.checkOut)}</td>
                  <td className="px-4 py-3">{row.guests}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {money(row.totalPrice)}
                  </td>
                  <td className="px-4 py-3">{t(`status_${row.status}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
