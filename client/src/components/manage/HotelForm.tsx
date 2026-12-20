import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CITIES } from '../../lib/cities';
import type { HotelInput } from '../../lib/api/manage';
import { AMENITIES, AMENITY_LABELS } from '../../lib/types';
import type { TextKey } from '../../lib/i18n';
import { hotelSchema, toHotelForm, toHotelInput } from '../../lib/manageSchema';
import { usePreferences } from '../../lib/preferences';
import { Field, TextArea } from '../Field';
import { muted, primaryButton } from '../ui';

const check = 'flex min-h-11 cursor-pointer items-center gap-3 font-semibold';

export function HotelForm({ hotel, onSave }: { hotel?: HotelInput; onSave: (input: HotelInput) => void }) {
  const { t } = usePreferences();
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(hotelSchema),
    defaultValues: toHotelForm(hotel),
  });
  const error = (message?: string) => (message ? t(message as TextKey) : undefined);

  const texts = (suffix: '' | '_ky' | '_en') => (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label={t('hotelNameLabel')} error={error(errors[`name${suffix}`]?.message)} {...register(`name${suffix}`)} />
      <Field label={t('addressLabel')} error={error(errors[`address${suffix}`]?.message)} {...register(`address${suffix}`)} />
      <div className="sm:col-span-2">
        <Field label={t('shortLabel')} error={error(errors[`shortDescription${suffix}`]?.message)} {...register(`shortDescription${suffix}`)} />
      </div>
      <div className="sm:col-span-2">
        <TextArea label={t('descriptionLabel')} error={error(errors[`description${suffix}`]?.message)} {...register(`description${suffix}`)} />
      </div>
    </div>
  );
  // Раздел с переводом открывается сам, если в нём есть ошибка или текст.
  const translation = (suffix: '_ky' | '_en', label: TextKey) => (
    <details
      open={
        Object.keys(errors).some((field) => field.endsWith(suffix)) || Boolean(hotel?.name[suffix === '_ky' ? 'ky' : 'en']) || undefined
      }
      className="rounded-2xl border border-slate-200 p-4 dark:border-white/10"
    >
      <summary className="min-h-8 cursor-pointer font-extrabold">{t(label)}</summary>
      <p className={`my-3 text-sm ${muted}`}>{t('translationHint')}</p>
      {texts(suffix)}
    </details>
  );

  return (
    <form noValidate onSubmit={handleSubmit((values) => onSave(toHotelInput(values)))} className="flex flex-col gap-4">
      <Field label={t('city')} list="cities" error={error(errors.city?.message)} {...register('city')} />
      <datalist id="cities">
        {CITIES.map((item) => (
          <option key={item.value} value={item.value} />
        ))}
      </datalist>
      <h3 className="font-extrabold">{t('mainTexts')}</h3>
      {texts('')}
      {translation('_ky', 'translationKy')}
      {translation('_en', 'translationEn')}
      <fieldset>
        <legend className="font-extrabold">{t('contactsTitle')}</legend>
        <p className={`mb-3 text-sm ${muted}`}>{t('contactsHint')}</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('phoneLabel')} type="tel" placeholder="+996 XXX XXX XXX" error={error(errors.phone?.message)} {...register('phone')} />
          <Field label="WhatsApp" type="tel" placeholder="+996 XXX XXX XXX" error={error(errors.whatsapp?.message)} {...register('whatsapp')} />
          <Field label="Telegram" placeholder="@username" error={error(errors.telegram?.message)} {...register('telegram')} />
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-extrabold">{t('amenitiesTitle')}</legend>
        <div className="flex flex-wrap gap-x-6">
          {AMENITIES.map((amenity) => (
            <label key={amenity} className={check}>
              <input type="checkbox" value={amenity} className="size-5 accent-brand-600" {...register('amenities')} />
              {t(AMENITY_LABELS[amenity])}
            </label>
          ))}
        </div>
      </fieldset>
      <label className={check}>
        <input type="checkbox" className="size-5 accent-brand-600" {...register('isPublished')} />
        {t('published')}
      </label>
      <button type="submit" className={`self-start ${primaryButton}`}>{t('save')}</button>
    </form>
  );
}
