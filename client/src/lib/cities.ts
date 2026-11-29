import { dictionaries, LANGUAGES, type TextKey } from './i18n';

// value — название для поиска (в базе города записаны по-русски), label — ключ перевода.
export const CITIES: { value: string; label: TextKey }[] = [
  { value: 'Бишкек', label: 'cityBishkek' },
  { value: 'Чолпон-Ата', label: 'cityCholponAta' },
  { value: 'Ош', label: 'cityOsh' },
];

// Узнаёт город, набранный на любом из языков сайта: «Osh», «ош» → «Ош».
export const findCity = (text: string) => {
  const wanted = text.trim().toLowerCase();
  return CITIES.find(({ value, label }) =>
    [value, ...LANGUAGES.map((lang) => dictionaries[lang][label])].some((name) => name.toLowerCase() === wanted),
  );
};
