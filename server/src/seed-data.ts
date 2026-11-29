// Тестовые отели (раздел 22.3 дизайна). Из дизайна взяты названия отелей и номера «Ала-Тоо»,
// остальные номера, цены, адреса, описания и удобства придуманы для примера.
// Порядок языков в тройках: русский, кыргызский, английский.
type Texts = [ru: string, ky: string, en: string];

export const USERS = [
  { email: 'manager@staybook.test', fullName: 'Менеджер Ала-Тоо', role: 'manager' },
  { email: 'manager2@staybook.test', fullName: 'Менеджер Ош Плаза', role: 'manager' },
  { email: 'guest@staybook.test', fullName: 'Анна', role: 'guest' },
  { email: 'guest2@staybook.test', fullName: 'Борис', role: 'guest' },
] as const;

type SeedHotel = {
  city: string;
  manager: string | null;
  name: Texts;
  address: Texts;
  shortDescription: Texts;
  description: Texts;
  amenities: string[];
  rooms: [number: string, type: string, capacity: number, price: number][];
};

export const HOTELS: SeedHotel[] = [
  {
    city: 'Бишкек',
    manager: 'manager@staybook.test',
    name: ['Ала-Тоо', 'Ала-Тоо', 'Ala-Too'],
    address: ['пр. Чуй, 100', 'Чүй проспектиси, 100', '100 Chuy Avenue'],
    shortDescription: [
      'Отель рядом с площадью Ала-Тоо',
      'Ала-Тоо аянтына жакын мейманкана',
      'A hotel next to Ala-Too Square',
    ],
    description: [
      'Городской отель в центре Бишкека. Подходит для деловых поездок и знакомства с городом.',
      'Бишкектин борборундагы шаардык мейманкана. Иш сапарына жана шаар менен таанышууга ыңгайлуу.',
      'A city hotel in central Bishkek, suited to business trips and sightseeing.',
    ],
    amenities: ['wifi', 'parking', 'breakfast'],
    rooms: [
      ['101', 'Standard', 2, 3500],
      ['102', 'Standard', 2, 3500],
      ['201', 'Suite', 4, 7200],
    ],
  },
  {
    city: 'Чолпон-Ата',
    manager: null, // в дизайне менеджер для этого отеля не указан
    name: ['Иссык-Куль Резорт', 'Ысык-Көл Резорт', 'Issyk-Kul Resort'],
    address: ['ул. Советская, 25', 'Советская көчөсү, 25', '25 Sovetskaya Street'],
    shortDescription: [
      'Отдых на берегу озера Иссык-Куль',
      'Ысык-Көлдүн жээгиндеги эс алуу',
      'A stay on the shore of Lake Issyk-Kul',
    ],
    description: [
      'Отель для отдыха у озера: пляж рядом, из окон видны горы.',
      'Көл боюнда эс алуу үчүн мейманкана: пляж жакын, терезеден тоолор көрүнөт.',
      'A lakeside hotel for holidays: the beach is close and the windows face the mountains.',
    ],
    amenities: ['wifi', 'parking', 'breakfast'],
    rooms: [
      ['11', 'Standard', 2, 4800],
      ['21', 'Family', 5, 9500],
    ],
  },
  {
    city: 'Ош',
    manager: 'manager2@staybook.test',
    name: ['Ош Плаза', 'Ош Плаза', 'Osh Plaza'],
    address: ['ул. Ленина, 40', 'Ленин көчөсү, 40', '40 Lenin Street'],
    shortDescription: [
      'Удобный отель в центре Оша',
      'Оштун борборундагы ыңгайлуу мейманкана',
      'A convenient hotel in central Osh',
    ],
    description: [
      'Небольшой отель в центре Оша, рядом с кафе и магазинами.',
      'Оштун борборундагы чакан мейманкана, жанында кафелер жана дүкөндөр бар.',
      'A small hotel in central Osh, close to cafés and shops.',
    ],
    amenities: ['wifi', 'breakfast'],
    rooms: [
      ['101', 'Standard', 2, 3000],
      ['204', 'Comfort', 3, 4500],
    ],
  },
];

// Брони задаются сдвигом в днях от сегодняшней даты: одна прошедшая, одна текущая,
// две предстоящие и одна отменённая. Номер указан как [город, номер комнаты].
export const BOOKINGS = [
  { guest: 'guest@staybook.test', room: ['Бишкек', '101'], from: -20, to: -17, guests: 2, status: 'confirmed' },
  { guest: 'guest2@staybook.test', room: ['Бишкек', '102'], from: -1, to: 2, guests: 2, status: 'confirmed' },
  { guest: 'guest@staybook.test', room: ['Бишкек', '101'], from: 30, to: 34, guests: 2, status: 'confirmed' },
  { guest: 'guest2@staybook.test', room: ['Ош', '204'], from: 45, to: 47, guests: 3, status: 'confirmed' },
  { guest: 'guest@staybook.test', room: ['Бишкек', '201'], from: 14, to: 17, guests: 4, status: 'cancelled' },
] as const;
