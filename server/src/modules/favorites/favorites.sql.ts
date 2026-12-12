// SQL избранного. Значения передаются только параметрами.
import { rating, tr } from '../catalog/catalog.sql.js';

// $1 гость, $2 язык. Скрытые отели в списке не показываются.
export const LIST = `
  SELECT h.id, ${tr('h.name', '$2')} AS name, h.city,
         ${tr('h.short_description', '$2')} AS short_description, rt.avg_rating, rt.reviews_count
    FROM favorites f
    JOIN hotels h ON h.id = f.hotel_id
    ${rating}
   WHERE f.user_id = $1 AND h.is_published
   ORDER BY f.created_at DESC, h.id`;

// $1 гость, $2 отель. Не вставляет строк, только если отеля нет или он скрыт; повтор считается успехом.
export const ADD = `
  INSERT INTO favorites (user_id, hotel_id)
  SELECT $1, h.id FROM hotels h WHERE h.id = $2 AND h.is_published
  ON CONFLICT (user_id, hotel_id) DO UPDATE SET user_id = EXCLUDED.user_id`;

// $1 гость, $2 отель.
export const REMOVE = 'DELETE FROM favorites WHERE user_id = $1 AND hotel_id = $2';
