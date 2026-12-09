import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { RoomInput } from '../../lib/api/manage';
import type { TextKey } from '../../lib/i18n';
import { roomSchema } from '../../lib/manageSchema';
import { usePreferences } from '../../lib/preferences';
import { Field } from '../Field';
import { primaryButton } from '../ui';

type Props = {
  room?: RoomInput;
  submitLabel: string;
  // true — сохранено: форму нового номера можно очистить.
  onSave: (input: RoomInput) => Promise<boolean>;
};

export function RoomForm({ room, submitLabel, onSave }: Props) {
  const { t } = usePreferences();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(roomSchema),
    defaultValues: room ?? { number: '', roomType: '', capacity: 2, pricePerNight: '' as unknown as number, isActive: true },
  });
  const error = (message?: string) => (message ? t(message as TextKey) : undefined);

  return (
    <form
      noValidate
      onSubmit={handleSubmit(async (values) => {
        if ((await onSave(values)) && !room) reset();
      })}
      className="grid items-start gap-4 sm:grid-cols-2"
    >
      {/* Обозначение существующего номера не меняется (раздел 9.6). */}
      <Field label={t('roomNumberLabel')} readOnly={!!room} error={error(errors.number?.message)} {...register('number')} />
      <Field label={t('roomTypeLabel')} placeholder="Standard" error={error(errors.roomType?.message)} {...register('roomType')} />
      <Field label={t('capacityLabel')} type="number" min={1} max={20} error={error(errors.capacity?.message)} {...register('capacity')} />
      <Field label={t('priceLabel')} type="number" min={0} hint={room ? t('priceHint') : undefined} error={error(errors.pricePerNight?.message)} {...register('pricePerNight')} />
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold sm:col-span-2">
        <input type="checkbox" className="size-5 accent-brand-600" {...register('isActive')} />
        {t('roomActive')}
      </label>
      <button type="submit" className={`justify-self-start ${primaryButton}`}>{submitLabel}</button>
    </form>
  );
}
