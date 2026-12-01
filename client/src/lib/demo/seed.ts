// Начальные демо-данные. Названия отелей и номера «Ала-Тоо» взяты из раздела 22.3 дизайна,
// остальные номера, цены, адреса, описания, удобства и отзывы придуманы для примера.
import { addDays } from '../dates';
import type { Booking, Hotel, Room, Role, State } from './model';

const HOTELS: Hotel[] = [
  {
    id: 1,
    city: 'Бишкек',
    name: { ru: 'Ала-Тоо', ky: 'Ала-Тоо', en: 'Ala-Too' },
    address: { ru: 'пр. Чуй, 100', ky: 'Чүй проспектиси, 100', en: '100 Chuy Avenue' },
    shortDescription: {
      ru: 'Отель рядом с площадью Ала-Тоо',
      ky: 'Ала-Тоо аянтына жакын мейманкана',
      en: 'A hotel next to Ala-Too Square',
    },
    description: {
      ru: 'Городской отель в центре Бишкека. Подходит для деловых поездок и знакомства с городом.',
      ky: 'Бишкектин борборундагы шаардык мейманкана. Иш сапарына жана шаар менен таанышууга ыңгайлуу.',
      en: 'A city hotel in central Bishkek, suited to business trips and sightseeing.',
    },
    amenities: ['wifi', 'parking', 'breakfast'],
    isPublished: true,
    managerIds: [1],
  },
  {
    id: 2,
    city: 'Чолпон-Ата',
    name: { ru: 'Иссык-Куль Резорт', ky: 'Ысык-Көл Резорт', en: 'Issyk-Kul Resort' },
    address: { ru: 'ул. Советская, 25', ky: 'Советская көчөсү, 25', en: '25 Sovetskaya Street' },
    shortDescription: {
      ru: 'Отдых на берегу озера Иссык-Куль',
      ky: 'Ысык-Көлдүн жээгиндеги эс алуу',
      en: 'A stay on the shore of Lake Issyk-Kul',
    },
    description: {
      ru: 'Отель для отдыха у озера: пляж рядом, из окон видны горы.',
      ky: 'Көл боюнда эс алуу үчүн мейманкана: пляж жакын, терезеден тоолор көрүнөт.',
      en: 'A lakeside hotel for holidays: the beach is close and the windows face the mountains.',
    },
    amenities: ['wifi', 'parking', 'breakfast'],
    isPublished: true,
    managerIds: [],
  },
  {
    id: 3,
    city: 'Ош',
    name: { ru: 'Ош Плаза', ky: 'Ош Плаза', en: 'Osh Plaza' },
    address: { ru: 'ул. Ленина, 40', ky: 'Ленин көчөсү, 40', en: '40 Lenin Street' },
    shortDescription: {
      ru: 'Удобный отель в центре Оша',
      ky: 'Оштун борборундагы ыңгайлуу мейманкана',
      en: 'A convenient hotel in central Osh',
    },
    description: {
      ru: 'Небольшой отель в центре Оша, рядом с кафе и магазинами.',
      ky: 'Оштун борборундагы чакан мейманкана, жанында кафелер жана дүкөндөр бар.',
      en: 'A small hotel in central Osh, close to cafés and shops.',
    },
    amenities: ['wifi', 'breakfast'],
    isPublished: true,
    managerIds: [2],
  },
];

const room = (id: number, hotelId: number, number: string, roomType: string, capacity: number, pricePerNight: number): Room => ({
  id, hotelId, number, roomType, capacity, pricePerNight, isActive: true,
});

const ROOMS: Room[] = [
  room(1, 1, '101', 'Standard', 2, 3500),
  room(2, 1, '102', 'Standard', 2, 3500),
  room(3, 1, '201', 'Suite', 4, 7200),
  room(4, 2, '11', 'Standard', 2, 4800),
  room(5, 2, '21', 'Family', 5, 9500),
  room(6, 3, '101', 'Standard', 2, 3000),
  room(7, 3, '204', 'Comfort', 3, 4500),
];

const USERS: [id: number, email: string, fullName: string, role: Role][] = [
  [1, 'manager@staybook.test', 'Менеджер Ала-Тоо', 'manager'],
  [2, 'manager2@staybook.test', 'Менеджер Ош Плаза', 'manager'],
  [3, 'guest@staybook.test', 'Анна', 'guest'],
  [4, 'guest2@staybook.test', 'Борис', 'guest'],
];

export function createDemoState(today: string): State {
  const at = (days: number) => addDays(today, days);
  const booking = (
    id: number, reference: string, guestId: number, roomId: number,
    from: number, to: number, guests: number, status: Booking['status'] = 'confirmed',
  ): Booking => ({
    id, reference, guestId, roomId, guests, status,
    checkIn: at(from),
    checkOut: at(to),
    pricePerNight: ROOMS.find((item) => item.id === roomId)!.pricePerNight,
    createdAt: `${at(Math.min(from - 7, 0))}T09:00:00Z`,
  });

  return structuredClone({
    version: 1 as const,
    nextId: 100,
    sessionUserId: null,
    users: USERS.map(([id, email, fullName, role]) => ({ id, email, fullName, role, createdAt: `${at(-60)}T09:00:00Z` })),
    hotels: HOTELS,
    rooms: ROOMS,
    closures: [],
    bookings: [
      // Раздел 22.3: прошедшая (без отзыва), текущая, две предстоящие и отменённая.
      booking(1, 'SB-DEMA22', 3, 1, -20, -17, 2),
      booking(2, 'SB-DEMB33', 4, 2, -1, 2, 2),
      booking(3, 'SB-DEMC44', 3, 1, 30, 34, 2),
      booking(4, 'SB-DEMD55', 4, 7, 45, 47, 3),
      booking(5, 'SB-DEME66', 3, 3, 14, 17, 4, 'cancelled'),
      // Ещё две прошедшие брони, чтобы на страницах отелей были отзывы.
      booking(6, 'SB-DEMF77', 4, 3, -40, -37, 2),
      booking(7, 'SB-DEMG88', 4, 4, -35, -30, 2),
    ],
    reviews: [
      { id: 1, bookingId: 6, rating: 5, comment: 'Чисто и тихо', createdAt: `${at(-36)}T10:00:00Z` },
      { id: 2, bookingId: 7, rating: 4, comment: 'Хороший вид на горы', createdAt: `${at(-29)}T10:00:00Z` },
    ],
  });
}
