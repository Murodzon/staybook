import { dictionaries, LANGUAGES, type TextKey } from './i18n';

// value — название для поиска (в базе города записаны по-русски), label — ключ перевода.
export const CITIES: { value: string; label: TextKey }[] = [
  { value: 'Бишкек', label: 'cityBishkek' },
  { value: 'Чолпон-Ата', label: 'cityCholponAta' },
  { value: 'Ош', label: 'cityOsh' },
];

// Названия города на всех языках сайта.
const namesOf = ({ value, label }: (typeof CITIES)[number]) =>
  [value, ...LANGUAGES.map((lang) => dictionaries[lang][label])].map((name) => name.toLowerCase());

// Города для выпадающего списка: подходящие под набранное. Пустое поле или уже выбранный город — все.
export const matchCities = (text: string) => {
  const wanted = text.trim().toLowerCase();
  if (!wanted || findCity(wanted)) return CITIES;
  return CITIES.filter((city) => namesOf(city).some((name) => name.includes(wanted)));
};

// Узнаёт город, набранный на любом из языков сайта: «Osh», «ош» → «Ош».
export const findCity = (text: string) => {
  const wanted = text.trim().toLowerCase();
  return CITIES.find((city) => namesOf(city).includes(wanted));
};
