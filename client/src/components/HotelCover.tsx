// Рисунок вместо фото — для отелей без фотографий.
import { Landscape } from './Landscape';

export function HotelCover({ className = '' }: { className?: string }) {
  return (
    <div className={`land-hero relative overflow-hidden bg-gradient-to-b from-brand-700 to-brand-600 dark:from-[#0a2524] dark:to-[#123c39] ${className}`}>
      <Landscape className="absolute inset-0 h-full" />
    </div>
  );
}
