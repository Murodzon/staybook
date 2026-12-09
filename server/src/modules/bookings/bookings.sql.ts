// SQL бронирования. Значения передаются только параметрами.

// $1 номер. Блокирует строку номера до конца транзакции (раздел 14.3). Только работающий номер опубликованного отеля.
export const LOCK_ROOM = `
  SELECT r.id, r.capacity, r.price_per_night
    FROM rooms r
    JOIN hotels h ON h.id = r.hotel_id
   WHERE r.id = $1 AND r.is_active AND h.is_published
     FOR SHARE OF r`;

// $1 номер. Брони одного номера вставляются по очереди: при одновременных вставках проверка EXCLUDE
// может закончиться взаимной блокировкой (40P01) вместо понятного отказа. Снимается в конце транзакции.
export const QUEUE_ROOM = 'SELECT pg_advisory_xact_lock(1, $1::int)';

// $1 номер, $2 заезд, $3 выезд. Есть ли закрытие на эти ночи.
export const CLOSURE_OVERLAPS = `
  SELECT 1 FROM room_closures c
   WHERE c.room_id = $1 AND c.period && daterange($2::date, $3::date, '[)')`;

// $1 номер брони, $2 гость, $3 номер, $4 заезд, $5 выезд, $6 гостей, $7 цена за ночь (снимок).
export const INSERT_BOOKING = `
  INSERT INTO bookings (reference, guest_id, room_id, check_in, check_out, guests, price_per_night)
  VALUES ($1, $2, $3, $4, $5, $6, $7)
  RETURNING id`;

// Описание брони для ответа. $2 сегодня, $3 язык. Фаза считается по датам (раздел 10.7).
const VIEW = `
  SELECT b.id, b.reference, b.status, b.guests, b.nights, b.price_per_night, b.total_price, b.created_at,
         to_char(b.check_in, 'YYYY-MM-DD') AS check_in, to_char(b.check_out, 'YYYY-MM-DD') AS check_out,
         b.check_in AS check_in_date, b.guest_id,
         v.rating AS review_rating, v.comment AS review_comment, v.created_at AS review_created_at,
         r.id AS room_id, r.number AS room_number, r.room_type,
         h.id AS hotel_id, h.city,
         CASE $3::text WHEN 'ky' THEN COALESCE(h.name_ky, h.name)
                       WHEN 'en' THEN COALESCE(h.name_en, h.name)
                       ELSE h.name END AS hotel_name,
         CASE
           WHEN b.status = 'cancelled' THEN 'cancelled'
           WHEN b.check_in  > $2::date THEN 'upcoming'
           WHEN b.check_out >= $2::date THEN 'current'
           ELSE 'past'
         END AS phase
    FROM bookings b
    JOIN rooms r  ON r.id = b.room_id
    JOIN hotels h ON h.id = r.hotel_id
    LEFT JOIN reviews v ON v.booking_id = b.id`;

// $1 бронь, $2 сегодня, $3 язык.
export const BOOKING_VIEW = `${VIEW} WHERE b.id = $1`;

// $1 гость, $2 сегодня, $3 язык, $4 вкладка (или NULL — все брони).
// Предстоящие — по дате заезда, остальные — от новых к старым.
export const MY_BOOKINGS = `
  SELECT * FROM (${VIEW} WHERE b.guest_id = $1) v
   WHERE $4::text IS NULL OR v.phase = $4::text
   ORDER BY CASE WHEN v.phase = 'upcoming' THEN v.check_in_date END ASC,
            v.check_in_date DESC, v.id DESC`;

// $1 бронь, $2 гость, $3 сегодня. Одно условие проверяет владельца, статус и «до даты заезда» (раздел 10.5).
export const CANCEL = `
  UPDATE bookings SET status = 'cancelled', cancelled_at = now()
   WHERE id = $1 AND guest_id = $2 AND status = 'confirmed' AND check_in > $3::date
  RETURNING id`;

// $1 бронь, $2 гость, $3 оценка, $4 текст, $5 сегодня. Отзыв только о своём завершённом проживании (раздел 10.6).
export const INSERT_REVIEW = `
  INSERT INTO reviews (booking_id, rating, comment)
  SELECT b.id, $3::smallint, $4::text
    FROM bookings b
   WHERE b.id = $1 AND b.guest_id = $2 AND b.status = 'confirmed' AND b.check_out < $5::date
  RETURNING id`;

// $1 бронь, $2 гость. Почему отмена или отзыв не прошли.
export const WHY_NOT_CANCELLED = `
  SELECT status FROM bookings WHERE id = $1 AND guest_id = $2`;
