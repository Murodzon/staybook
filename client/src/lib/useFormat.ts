import { CITIES } from './cities';
import { formatDate, formatPrice } from './i18n';
import { usePreferences } from './preferences';

// Деньги, даты и названия городов на выбранном языке.
export function useFormat() {
  const { t, lang } = usePreferences();
  return {
    money: (price: number) => t('priceSom').replace('{price}', formatPrice(price, lang)),
    date: (value: string) => formatDate(value, lang),
    period: (from: string, to: string) => `${formatDate(from, lang)} — ${formatDate(to, lang)}`,
    city: (value: string) => {
      const label = CITIES.find((item) => item.value === value)?.label;
      return label ? t(label) : value;
    },
  };
}
