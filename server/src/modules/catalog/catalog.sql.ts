// SQL каталога (разделы 8.9 и 11.4 дизайна). Значения передаются только параметрами.

// Текст на выбранном языке; если перевода нет — русский. column и lang задаёт код, а не пользователь.
export const tr = (column: string, lang: string) =>
  `CASE ${lang}::text WHEN 'ky' THEN COALESCE(${column}_ky, ${column})
                     WHEN 'en' THEN COALESCE(${column}_en, ${column})
                     ELSE ${column} END`;

const overlapsStay = (from: string, to: string) => `daterange(${from}::date, ${to}::date, '[)')`;

// Причина, по которой номер не подходит на даты, или NULL, если подходит.
const unavailableReason = (from: string, to: string, guests: string) => `
  CASE
    WHEN r.capacity < ${guests}::int THEN 'CAPACITY'
    WHEN EXISTS (SELECT 1 FROM bookings b
                  WHERE b.room_id = r.id AND b.status = 'confirmed'
                    AND b.stay && ${overlapsStay(from, to)}) THEN 'BOOKED'
    WHEN EXISTS (SELECT 1 FROM room_closures c
                  WHERE c.room_id = r.id
                    AND c.period && ${overlapsStay(from, to)}) THEN 'CLOSED'
  END`;

export const rating = `
  LEFT JOIN LATERAL (
    SELECT round(avg(v.rating), 1)::float8 AS avg_rating, count(*)::int AS reviews_count
      FROM reviews v
      JOIN bookings b ON b.id = v.booking_id
      JOIN rooms rr   ON rr.id = b.room_id
     WHERE rr.hotel_id = h.id) rt ON true`;

// $1 город, $2 заезд, $3 выезд, $4 гостей, $5 язык, $6 сортировка,
// $7 удобства: у отеля должны быть все перечисленные.
// Отель попадает в выдачу только при наличии свободного подходящего номера (BR-6).
export const SEARCH = `
  WITH free_rooms AS (
    SELECT r.hotel_id, r.price_per_night
      FROM rooms r
     WHERE r.is_active AND ${unavailableReason('$2', '$3', '$4')} IS NULL
  )
  SELECT h.id, ${tr('h.name', '$5')} AS name, h.city,
         ${tr('h.short_description', '$5')} AS short_description,
         MIN(f.price_per_night) AS from_price, rt.avg_rating, rt.reviews_count
    FROM hotels h
    JOIN free_rooms f ON f.hotel_id = h.id
    ${rating}
   WHERE h.is_published AND lower(h.city) = lower($1) AND h.amenities @> $7::text[]
   GROUP BY h.id, rt.avg_rating, rt.reviews_count
   ORDER BY CASE WHEN $6::text = 'rating' THEN rt.avg_rating END DESC NULLS LAST, from_price, name`;

// $1 отель, $2 язык.
export const HOTEL = `
  SELECT h.id, ${tr('h.name', '$2')} AS name, h.city, ${tr('h.address', '$2')} AS address,
         ${tr('h.description', '$2')} AS description, h.amenities, h.phone, h.whatsapp, h.telegram,
         rt.avg_rating, rt.reviews_count
    FROM hotels h
    ${rating}
   WHERE h.id = $1 AND h.is_published`;

// $1 отель, $2 язык. Все работающие номера, без проверки дат.
export const HOTEL_ROOMS = `
  SELECT r.id, r.number, r.room_type, r.capacity, ${tr('r.description', '$2')} AS description, r.price_per_night
    FROM rooms r
   WHERE r.hotel_id = $1 AND r.is_active
   ORDER BY r.price_per_night, r.number`;

// $1 отель, $2 заезд, $3 выезд, $4 гостей, $5 язык.
export const ROOMS_FOR_STAY = `
  SELECT r.id, r.number, r.room_type, r.capacity, ${tr('r.description', '$5')} AS description,
         r.price_per_night, ${unavailableReason('$2', '$3', '$4')} AS unavailable_reason
    FROM rooms r
   WHERE r.hotel_id = $1 AND r.is_active
   ORDER BY r.price_per_night, r.number`;

// $1 номер, $2 заезд, $3 выезд, $4 гостей, $5 язык.
export const QUOTE = `
  SELECT r.id, r.number, r.room_type, r.price_per_night, h.id AS hotel_id, h.city,
         ${tr('h.name', '$5')} AS hotel_name, ${unavailableReason('$2', '$3', '$4')} AS unavailable_reason
    FROM rooms r
    JOIN hotels h ON h.id = r.hotel_id
   WHERE r.id = $1 AND r.is_active AND h.is_published`;

// $1 отель, $2 сколько, $3 сколько пропустить. Автор — только имя гостя.
export const REVIEWS = `
  SELECT v.id, v.rating, v.comment, v.created_at, split_part(u.full_name, ' ', 1) AS author
    FROM reviews v
    JOIN bookings b ON b.id = v.booking_id
    JOIN rooms r    ON r.id = b.room_id
    JOIN users u    ON u.id = b.guest_id
   WHERE r.hotel_id = $1
   ORDER BY v.created_at DESC, v.id DESC
   LIMIT $2 OFFSET $3`;
