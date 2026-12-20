import { usePreferences } from '../lib/preferences';
import { Icon, type IconName } from './Icon';

type Props = { phone: string; whatsapp: string; telegram: string };

// Значки связи с отелем: показываются только те, что указал менеджер.
export function HotelContacts({ phone, whatsapp, telegram }: Props) {
  const { t } = usePreferences();
  const links: { icon: IconName; label: string; href: string; color: string }[] = [
    ...(whatsapp ? [{ icon: 'chat' as const, label: 'WhatsApp', href: `https://wa.me/${whatsapp.slice(1)}`, color: 'bg-[#0f7a43]' }] : []),
    ...(telegram ? [{ icon: 'send' as const, label: 'Telegram', href: `https://t.me/${telegram}`, color: 'bg-[#1b75a8]' }] : []),
    ...(phone ? [{ icon: 'phone' as const, label: t('callHotel'), href: `tel:${phone}`, color: 'bg-brand-700' }] : []),
  ];
  if (links.length === 0) return null;

  return (
    <>
      <h2 className="mt-5 text-lg font-extrabold">{t('contactHotel')}</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {links.map(({ icon, label, href, color }) => (
          <li key={label}>
            <a
              href={href}
              target={href.startsWith('https') ? '_blank' : undefined}
              rel="noreferrer"
              className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 font-bold text-white transition hover:brightness-110 ${color}`}
            >
              <Icon name={icon} />
              {label}
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}
