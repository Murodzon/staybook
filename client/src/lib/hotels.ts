// ВРЕМЕННЫЕ ДАННЫЕ. На этапе 3 их заменит ответ GET /api/hotels (раздел 9.4 дизайна).
// Отели и номера «Ала-Тоо» взяты из раздела 22.3, остальные цены и рейтинги — для примера.
import type { Lang } from './i18n';

type Localized = Record<Lang, string>;

type MockHotel = {
  id: number;
  city: string;
  name: Localized;
  shortDescription: Localized;
  avgRating: number | null;
  reviewsCount: number;
  rooms: { capacity: number; pricePerNight: number }[];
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
    rooms: [
      { capacity: 2, pricePerNight: 3500 },
      { capacity: 2, pricePerNight: 3500 },
      { capacity: 4, pricePerNight: 7200 },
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
    rooms: [
      { capacity: 2, pricePerNight: 4800 },
      { capacity: 5, pricePerNight: 9500 },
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
    rooms: [
      { capacity: 2, pricePerNight: 3000 },
      { capacity: 3, pricePerNight: 4500 },
    ],
  },
];

// Как будущий API: город без учёта регистра, только номера, вмещающие всех гостей,
// цена «от» — самая низкая среди них, сортировка по цене. Занятость по датам пока не проверяется.
export const searchHotels = (city: string, guests: number, lang: Lang): HotelSummary[] =>
  HOTELS.filter((hotel) => hotel.city.toLowerCase() === city.trim().toLowerCase())
    .flatMap(({ rooms, name, shortDescription, ...hotel }) => {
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
