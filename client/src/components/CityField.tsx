import { forwardRef, useState, type InputHTMLAttributes } from 'react';
import { matchCities } from '../lib/cities';
import { usePreferences } from '../lib/preferences';
import { FormField } from './FormField';
import { Icon } from './Icon';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  value: string;
  error?: string;
  onPick: (city: string) => void;
};

// Поле «Город» с выпадающим списком: по мере набора список сужается.
export const CityField = forwardRef<HTMLInputElement, Props>(function CityField(
  { value, onPick, onChange, onBlur, ...input },
  ref,
) {
  const { t } = usePreferences();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = matchCities(value);
  const shown = open && options.length > 0;

  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const pick = (city: string) => {
    onPick(city);
    close();
  };

  return (
    <div className="relative min-w-0">
      <FormField
        {...input}
        ref={ref}
        icon="pin"
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        aria-expanded={shown}
        aria-controls="city-options"
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? `city-option-${active}` : undefined}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={(event) => {
          close();
          void onBlur?.(event);
        }}
        onChange={(event) => {
          setOpen(true);
          setActive(-1);
          void onChange?.(event);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
            const step = event.key === 'ArrowDown' ? 1 : -1;
            setActive((index) => (index < 0 && step < 0 ? options.length - 1 : (index + step + options.length) % options.length));
          } else if (event.key === 'Enter' && shown && active >= 0) {
            event.preventDefault();
            pick(options[active].value);
          } else if (event.key === 'Escape') {
            close();
          }
        }}
      />
      {shown && (
        <ul
          id="city-options"
          role="listbox"
          aria-label={input.label}
          className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-white/15 dark:bg-[#132423]"
        >
          {options.map((city, index) => (
            <li
              key={city.value}
              id={`city-option-${index}`}
              role="option"
              aria-selected={index === active}
              // без этого поле потеряло бы фокус раньше, чем сработает нажатие
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(city.value)}
              onMouseEnter={() => setActive(index)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 font-semibold aria-selected:bg-brand-50 aria-selected:text-brand-700 dark:aria-selected:bg-white/10 dark:aria-selected:text-teal-200"
            >
              <Icon name="pin" className="size-4 text-brand-600 dark:text-teal-300" />
              {t(city.label)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
});
