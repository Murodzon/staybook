// ВРЕМЕННЫЕ ДАННЫЕ. На этапе 3 их заменят ответы GET /api/hotels, /:hotelId и /rooms (раздел 9.4 дизайна).
// Из раздела 22.3 дизайна взяты названия отелей и номера «Ала-Тоо».
// Остальные номера, цены, адреса, описания, удобства и рейтинги — для примера.
import type { Lang } from './i18n';

type Localized = Record<Lang, string>;

export type Amenity = 'wifi' | 'parking' | 'breakfast';

export type Room = {
  id: number;
  number: string;
  roomType: string;
  capacity: number;
  pricePerNight: number;
};

type MockHotel = {
  id: number;
  city: string;
  name: Localized;
  shortDescription: Localized;
  avgRating: number | null;
  reviewsCount: number;
  address: Localized;
  description: Localized;
  amenities: Amenity[];
  rooms: Room[];
};

export type HotelSummary = {
  id: number;
  name: string;
  city: string;
  shortDescription: string;
  fromPrice: number;
  currency: 'KGS';
  avgRating: number | null;
  reviewsCount: number;
};

const HOTELS: MockHotel[] = [
  {
    id: 1,
    city: 'Бишкек',
    name: { ru: 'Ала-Тоо', ky: 'Ала-Тоо', en: 'Ala-Too' },
    shortDescription: {
      ru: 'Отель рядом с площадью Ала-Тоо',
      ky: 'Ала-Тоо аянтына жакын мейманкана',
      en: 'A hotel next to Ala-Too Square',
    },
    avgRating: 4.6,
    reviewsCount: 12,
    address: { ru: 'пр. Чуй, 100', ky: 'Чүй проспектиси, 100', en: '100 Chuy Avenue' },
    description: { ru: 'Городской отель в центре Бишкека. Подходит для деловых поездок и знакомства с городом.', ky: 'Бишкектин борборундагы шаардык мейманкана. Иш сапарына жана шаар менен таанышууга ыңгайлуу.', en: 'A city hotel in central Bishkek, suited to business trips and sightseeing.' },
    amenities: ['wifi', 'parking', 'breakfast'],
    rooms: [
      { id: 1, number: '101', roomType: 'Standard', capacity: 2, pricePerNight: 3500 },
      { id: 2, number: '102', roomType: 'Standard', capacity: 2, pricePerNight: 3500 },
      { id: 3, number: '201', roomType: 'Suite', capacity: 4, pricePerNight: 7200 },
    ],
  },
  {
    id: 2,
    city: 'Чолпон-Ата',
    name: { ru: 'Иссык-Куль Резорт', ky: 'Ысык-Көл Резорт', en: 'Issyk-Kul Resort' },
    shortDescription: {
      ru: 'Отдых на берегу озера Иссык-Куль',
      ky: 'Ысык-Көлдүн жээгиндеги эс алуу',
      en: 'A stay on the shore of Lake Issyk-Kul',
    },
    avgRating: 4.8,
    reviewsCount: 7,
    address: { ru: 'ул. Советская, 25', ky: 'Советская көчөсү, 25', en: '25 Sovetskaya Street' },
    description: { ru: 'Отель для отдыха у озера: пляж рядом, из окон видны горы.', ky: 'Көл боюнда эс алуу үчүн мейманкана: пляж жакын, терезеден тоолор көрүнөт.', en: 'A lakeside hotel for holidays: the beach is close and the windows face the mountains.' },
    amenities: ['wifi', 'parking', 'breakfast'],
    rooms: [
      { id: 4, number: '11', roomType: 'Standard', capacity: 2, pricePerNight: 4800 },
      { id: 5, number: '21', roomType: 'Family', capacity: 5, pricePerNight: 9500 },
    ],
  },
  {
    id: 3,
    city: 'Ош',
    name: { ru: 'Ош Плаза', ky: 'Ош Плаза', en: 'Osh Plaza' },
    shortDescription: {
      ru: 'Удобный отель в центре Оша',
      ky: 'Оштун борборундагы ыңгайлуу мейманкана',
      en: 'A convenient hotel in central Osh',
    },
    avgRating: null,
    reviewsCount: 0,
    address: { ru: 'ул. Ленина, 40', ky: 'Ленин көчөсү, 40', en: '40 Lenin Street' },
    description: { ru: 'Небольшой отель в центре Оша, рядом с кафе и магазинами.', ky: 'Оштун борборундагы чакан мейманкана, жанында кафелер жана дүкөндөр бар.', en: 'A small hotel in central Osh, close to cafés and shops.' },
    amenities: ['wifi', 'breakfast'],
    rooms: [
      { id: 6, number: '101', roomType: 'Standard', capacity: 2, pricePerNight: 3000 },
      { id: 7, number: '204', roomType: 'Comfort', capacity: 3, pricePerNight: 4500 },
    ],
  },
];

// Как будущий API: город без учёта регистра, только номера, вмещающие всех гостей,
// цена «от» — самая низкая среди них, сортировка по цене. Занятость по датам пока не проверяется.
export const searchHotels = (city: string, guests: number, lang: Lang): HotelSummary[] =>
  HOTELS.filter((hotel) => hotel.city.toLowerCase() === city.trim().toLowerCase())
    .flatMap(({ rooms, name, shortDescription, address, description, amenities, ...hotel }) => {
      const prices = rooms.filter((room) => room.capacity >= guests).map((room) => room.pricePerNight);
      if (prices.length === 0) return [];
      return [
        {
          ...hotel,
          name: name[lang],
          shortDescription: shortDescription[lang],
          fromPrice: Math.min(...prices),
          currency: 'KGS' as const,
        },
      ];
    })
    .sort((a, b) => a.fromPrice - b.fromPrice);

export type HotelDetails = {
  id: number;
  name: string;
  city: string;
  address: string;
  description: string;
  amenities: Amenity[];
  avgRating: number | null;
  reviewsCount: number;
};

export const findHotel = (id: number, lang: Lang): HotelDetails | undefined => {
  const hotel = HOTELS.find((item) => item.id === id);
  if (!hotel) return undefined;
  const { rooms, shortDescription, name, address, description, ...rest } = hotel;
  return { ...rest, name: name[lang], address: address[lang], description: description[lang] };
};

// Номера, вмещающие всех гостей, от дешёвых к дорогим. Занятость по датам пока не проверяется.
// Итог: число ночей × цена за ночь (на этапе 3 его будет считать сервер).
export const findRooms = (hotelId: number, guests: number, nights: number) =>
  (HOTELS.find((item) => item.id === hotelId)?.rooms ?? [])
    .filter((room) => room.capacity >= guests)
    .map((room) => ({ ...room, totalPrice: room.pricePerNight * nights }))
    .sort((a, b) => a.pricePerNight - b.pricePerNight);
