// Подпись, чтобы фото не принимали за настоящие снимки отеля.
import { usePreferences } from '../lib/preferences';

export function PhotoLabel() {
  const { t } = usePreferences();
  return (
    <span className="pointer-events-none absolute bottom-2 left-2 rounded-lg bg-black/70 px-2 py-1 text-xs font-bold text-white">
      {t('samplePhoto')}
    </span>
  );
}
