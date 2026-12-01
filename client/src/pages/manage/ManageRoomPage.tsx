import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Field } from '../../components/Field';
import { Icon } from '../../components/Icon';
import { RoomForm } from '../../components/manage/RoomForm';
import { useAction } from '../../components/manage/useAction';
import { Notice } from '../../components/Notice';
import { backLink, muted, page, panel, primaryButton, secondaryButton, title } from '../../components/ui';
import { addDays, todayInAppTz } from '../../lib/dates';
import { addClosure, myHotels, removeClosure, updateRoom } from '../../lib/demo/manage';
import { pick } from '../../lib/demo/model';
import { useDemo } from '../../lib/demo/store';
import { usePreferences } from '../../lib/preferences';
import { useFormat } from '../../lib/useFormat';

const EMPTY = { from: '', to: '', reason: '' };

export function ManageRoomPage() {
  const roomId = Number(useParams().roomId);
  const state = useDemo();
  const { t, lang } = usePreferences();
  const { period } = useFormat();
  const roomAction = useAction();
  const closureAction = useAction();
  const [closure, setClosure] = useState(EMPTY);
  const today = todayInAppTz();

  const room = state.rooms.find((item) => item.id === roomId);
  const hotel = myHotels(state).find((item) => item.id === room?.hotelId);

  if (!room || !hotel) {
    return (
      <div className={page}>
        <Link to="/manage" className={backLink}><Icon name="arrowLeft" />{t('backToMyHotels')}</Link>
        <Notice title={t('err_NOT_FOUND')} text={t('hotelNotFoundText')} />
      </div>
    );
  }
  const closures = state.closures.filter((item) => item.roomId === room.id).sort((a, b) => a.from.localeCompare(b.from));
  const close = (event: FormEvent) => {
    event.preventDefault();
    if (closureAction.act((draft) => addClosure(draft, room.id, closure, today))) setClosure(EMPTY);
  };

  return (
    <div className={page}>
      <Link to={`/manage/hotels/${hotel.id}`} className={backLink}><Icon name="arrowLeft" />{t('backToHotelAdmin')}</Link>
      <h1 className={`mt-2 ${title}`}>
        {pick(hotel.name, lang)} · {t('roomName').replace('{number}', room.number)}
      </h1>

      <section className={`mt-4 ${panel}`}>
        <h2 className="mb-4 text-xl font-extrabold">{t('roomData')}</h2>
        <RoomForm room={room} submitLabel={t('save')} onSave={(input) => roomAction.act((draft) => updateRoom(draft, room.id, input, today))} />
        <div className="mt-4">{roomAction.message}</div>
      </section>

      <section className={`mt-4 ${panel}`}>
        <h2 className="text-xl font-extrabold">{t('closures')}</h2>
        {closures.length === 0 && <p className={`mt-2 ${muted}`}>{t('noClosures')}</p>}
        <ul className="mt-2 divide-y divide-slate-200 dark:divide-white/10">
          {closures.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-bold">{period(item.from, item.to)}</p>
                {item.reason && <p className={`text-sm break-words ${muted}`}>{item.reason}</p>}
              </div>
              <button type="button" className={secondaryButton} onClick={() => closureAction.act((draft) => removeClosure(draft, item.id))}>
                {t('removeClosure')}
              </button>
            </li>
          ))}
        </ul>
        <h3 className="mt-5 mb-3 text-lg font-extrabold">{t('closeRoom')}</h3>
        <form noValidate onSubmit={close} className="grid items-start gap-4 sm:grid-cols-2">
          <Field label={t('closeFrom')} type="date" min={today} value={closure.from} onChange={(e) => setClosure({ ...closure, from: e.target.value })} />
          <Field label={t('closeTo')} type="date" min={addDays(today, 1)} value={closure.to} onChange={(e) => setClosure({ ...closure, to: e.target.value })} />
          <div className="sm:col-span-2">
            <Field label={t('reason')} maxLength={200} value={closure.reason} onChange={(e) => setClosure({ ...closure, reason: e.target.value })} />
          </div>
          <button type="submit" className={`justify-self-start ${primaryButton}`}>{t('closeRoom')}</button>
        </form>
        <div className="mt-4">{closureAction.message}</div>
      </section>
    </div>
  );
}
