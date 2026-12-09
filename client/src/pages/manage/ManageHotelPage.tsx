import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { HotelForm } from '../../components/manage/HotelForm';
import { RoomForm } from '../../components/manage/RoomForm';
import { useAction } from '../../components/manage/useAction';
import { Pending } from '../../components/manage/Pending';
import { backLink, muted, page, panel, secondaryButton, textLink, title } from '../../components/ui';
import { createHotel, createRoom, hotelRooms, myHotels, updateHotel, useResource } from '../../lib/api/manage';
import { usePreferences } from '../../lib/preferences';
import { pick } from '../../lib/types';
import { useFormat } from '../../lib/useFormat';

export function ManageHotelPage() {
  const { hotelId } = useParams(); // без параметра — новый отель
  const { t, lang } = usePreferences();
  const { money } = useFormat();
  const navigate = useNavigate();
  const hotelAction = useAction();
  const roomAction = useAction();
  const hotels = useResource(myHotels, [hotelId]);
  const hotel = hotels.data?.find((item) => item.id === Number(hotelId));
  const roomList = useResource((signal) => (hotel ? hotelRooms(hotel.id, signal) : Promise.resolve([])), [hotel?.id]);
  const back = <Link to="/manage" className={backLink}><Icon name="arrowLeft" />{t('backToMyHotels')}</Link>;

  if (hotelId && !hotel) return <Pending error={hotels.data ? 'NOT_FOUND' : hotels.error} />;
  const rooms = hotel ? (roomList.data ?? []) : [];

  return (
    <div className={page}>
      {back}
      <h1 className={`mt-2 ${title}`}>{hotel ? pick(hotel.name, lang) : t('newHotel')}</h1>
      {hotel && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Link to={`/manage/hotels/${hotel.id}/bookings`} className={secondaryButton}>{t('hotelBookings')}</Link>
          {hotel.isPublished && <Link to={`/hotels/${hotel.id}`} className={textLink}>{t('viewOnSite')}</Link>}
        </div>
      )}

      <section className={`mt-4 ${panel}`}>
        <h2 className="mb-4 text-xl font-extrabold">{t('hotelData')}</h2>
        <HotelForm
          key={hotel?.id ?? 'new'}
          hotel={hotel}
          onSave={(input) =>
            void hotelAction.act(async () => {
              if (hotel) {
                await updateHotel(hotel.id, input);
                hotels.reload();
              } else {
                const created = await createHotel(input);
                navigate(`/manage/hotels/${created.id}`, { replace: true });
              }
            })
          }
        />
        <div className="mt-4">{hotelAction.message}</div>
      </section>

      {hotel && (
        <section className={`mt-4 ${panel}`}>
          <h2 className="text-xl font-extrabold">{t('roomsOfHotel')}</h2>
          {rooms.length === 0 && <p className={`mt-2 ${muted}`}>{t('noRoomsYet')}</p>}
          <ul className="mt-3 divide-y divide-slate-200 dark:divide-white/10">
            {rooms.map((room) => (
              <li key={room.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-extrabold">
                    {t('roomName').replace('{number}', room.number)} · {room.roomType}
                  </p>
                  <p className={`text-sm ${muted}`}>
                    {t('capacity').replace('{count}', String(room.capacity))} · {money(room.pricePerNight)} {t('perNight')} · {t(room.isActive ? 'active' : 'inactive')}
                  </p>
                </div>
                <Link to={`/manage/rooms/${room.id}`} className={secondaryButton} aria-label={`${t('edit')}: ${room.number}`}>
                  {t('edit')}
                </Link>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 mb-3 text-lg font-extrabold">{t('addRoom')}</h3>
          <RoomForm submitLabel={t('addRoom')} onSave={(input) => roomAction.act(async () => {
            await createRoom(hotel.id, input);
            roomList.reload();
          })} />
          <div className="mt-4">{roomAction.message}</div>
        </section>
      )}
    </div>
  );
}
