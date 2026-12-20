import { Link, useParams, useSearchParams } from 'react-router';
import { FavoriteButton } from '../components/FavoriteButton';
import { Gallery } from '../components/Gallery';
import { HotelContacts } from '../components/HotelContacts';
import { HotelCover } from '../components/HotelCover';
import { Icon } from '../components/Icon';
import { Notice } from '../components/Notice';
import { RatingBadge } from '../components/RatingBadge';
import { ReviewList } from '../components/Reviews';
import { RoomCard } from '../components/RoomCard';
import { CITIES } from '../lib/cities';
import { nightsBetween } from '../lib/dates';
import { ApiStatus } from '../components/ApiStatus';
import { ApiError, getHotel, getRooms, useApi, } from '../lib/api/catalog';
import { useUser } from '../lib/session';
import { AMENITY_LABELS } from '../lib/types';
import { formatDate, type TextKey } from '../lib/i18n';
import { hotelPhotos } from '../lib/photos';
import { usePreferences } from '../lib/preferences';
import { makeSearchSchema } from '../lib/searchSchema';


const panel = 'rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 dark:border-white/10 dark:bg-[#101c1b]';

export function HotelPage() {
  const { hotelId } = useParams();
  const [params] = useSearchParams();
  const { t, lang } = usePreferences();
  const user = useUser();
  const id = Number(hotelId);
  const hotelResult = useApi(
    Number.isInteger(id) && id > 0 ? (signal) => getHotel(id, lang, signal) : () => Promise.reject(new ApiError('NOT_FOUND')),
    [id, lang],
  );
  const isManager = user?.role === 'manager';
  const hotel = hotelResult.status === 'done' ? hotelResult.data : undefined;
  // Город берётся из отеля: по дизайну в адресе страницы отеля только даты и число гостей.
  const search = hotel ? makeSearchSchema().safeParse({ ...Object.fromEntries(params), city: hotel.city }) : undefined;
  const stay = search?.success ? search.data : null;
  const roomsResult = useApi(
    hotel && stay ? (signal) => getRooms(hotel.id, stay, lang, signal) : null,
    [hotel?.id, stay?.checkIn, stay?.checkOut, stay?.guests, lang],
  );

  if (hotelResult.status === 'loading') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ApiStatus result={hotelResult} />
      </div>
    );
  }

  if (!hotel || !search) {
    const failure = hotelResult.status === 'error' && hotelResult.code !== 'NOT_FOUND' ? hotelResult : null;
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 font-bold text-brand-700 hover:underline dark:text-teal-300">
          <Icon name="arrowLeft" />
          {t('newSearch')}
        </Link>
        {failure ? <ApiStatus result={failure} /> : <Notice title={t('hotelNotFoundTitle')} text={t('hotelNotFoundText')} />}
      </div>
    );
  }

  const nights = search.success ? nightsBetween(search.data.checkIn, search.data.checkOut) : 0;
  const rooms = roomsResult.status === 'done' ? roomsResult.data : [];
  const cityLabel = CITIES.find((item) => item.value === hotel.city)?.label;
  const cityName = cityLabel ? t(cityLabel) : hotel.city;
  const backParams = new URLSearchParams(params);
  const photos = hotelPhotos(hotel.id);
  backParams.set('city', hotel.city);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link
        to={search.success ? `/hotels?${backParams}` : '/'}
        className="inline-flex min-h-11 items-center gap-2 font-bold text-brand-700 hover:underline dark:text-teal-300"
      >
        <Icon name="arrowLeft" />
        {t(search.success ? 'backToResults' : 'newSearch')}
      </Link>

      {photos.length > 0 ? (
        <Gallery key={hotel.id} photos={photos} hotelName={hotel.name} />
      ) : (
        <HotelCover className="mt-3 h-44 rounded-3xl sm:h-64" />
      )}

      <section className={`mt-4 ${panel}`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight break-words">{hotel.name}</h1>
          <FavoriteButton hotelId={hotel.id} />
        </div>
        <p className="mt-2 flex items-start gap-1.5 font-semibold text-brand-700 dark:text-teal-300">
          <Icon name="pin" className="mt-0.5 size-5" />
          {cityName}, {hotel.address}
        </p>
        <div className="mt-3">
          <RatingBadge avgRating={hotel.avgRating} reviewsCount={hotel.reviewsCount} />
        </div>
        <h2 className="mt-6 text-lg font-extrabold">{t('aboutHotel')}</h2>
        <p className="mt-1 max-w-3xl text-slate-600 dark:text-slate-300">{hotel.description}</p>
        <h2 className="mt-5 text-lg font-extrabold">{t('amenitiesTitle')}</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {hotel.amenities.map((amenity) => (
            <li key={amenity} className="rounded-full bg-brand-50 px-4 py-2 text-sm font-bold text-brand-700 dark:bg-white/10 dark:text-teal-200">
              {t(AMENITY_LABELS[amenity])}
            </li>
          ))}
        </ul>
        <HotelContacts phone={hotel.phone} whatsapp={hotel.whatsapp} telegram={hotel.telegram} />
      </section>

      <section className="mt-8">
        <h2 className="text-2xl font-extrabold tracking-tight">{t('roomsTitle')}</h2>
        {!search.success ? (
          // Текст ошибки из схемы — это ключ словаря.
          <Notice title={t('badSearchTitle')} text={t(search.error.issues[0].message as TextKey)} />
        ) : (
          <>
            <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
              {formatDate(search.data.checkIn, lang)} — {formatDate(search.data.checkOut, lang)} · {t('guests')}: {search.data.guests}
            </p>
            {roomsResult.status !== 'done' ? (
              <ApiStatus result={roomsResult} />
            ) : rooms.length === 0 ? (
              <Notice title={t('noRoomsTitle')} text={t('noRoomsForDates')} />
            ) : (
              <>
                <ul className="mt-4 space-y-3">
                  {rooms.map((room) => (
                    <li key={room.id}>
                      <RoomCard
                        room={room}
                        nights={nights}
                        checkoutUrl={
                          isManager
                            ? undefined
                            : `/checkout?${new URLSearchParams({
                                roomId: String(room.id),
                                checkIn: search.data.checkIn,
                                checkOut: search.data.checkOut,
                                guests: String(search.data.guests),
                              })}`
                        }
                      />
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                  {t(isManager ? 'guestOnly' : 'catalogApiNote')}
                </p>
              </>
            )}
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-2xl font-extrabold tracking-tight">{t('reviewsTitle')}</h2>
        <ReviewList items={hotel.reviews} formatDate={(date) => formatDate(date, lang)} />
      </section>
    </div>
  );
}
