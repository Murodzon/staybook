-- Up Migration
-- Схема из раздела 8.7 дизайна плюс переводы (раздел 8.9).
-- Русский текст лежит в основных колонках и обязателен.
-- Колонки _ky и _en можно не заполнять: тогда сайт покажет русский текст.

CREATE EXTENSION IF NOT EXISTS btree_gist;  -- нужно для EXCLUDE по обычным числам

CREATE TYPE user_role      AS ENUM ('guest', 'manager');
CREATE TYPE booking_status AS ENUM ('confirmed', 'cancelled');

CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  full_name     text        NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 100),
  email         text        NOT NULL CHECK (email = lower(email)),
  password_hash text        NOT NULL,
  role          user_role   NOT NULL DEFAULT 'guest',
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_email_key UNIQUE (email)
);

CREATE TABLE hotels (
  id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name                 text    NOT NULL CHECK (char_length(name) BETWEEN 2 AND 150),
  name_ky              text    CHECK (char_length(name_ky) BETWEEN 2 AND 150),
  name_en              text    CHECK (char_length(name_en) BETWEEN 2 AND 150),
  city                 text    NOT NULL,  -- по-русски: по нему ищут, названия переводит интерфейс
  address              text    NOT NULL,
  address_ky           text,
  address_en           text,
  short_description    text    NOT NULL CHECK (char_length(short_description) <= 200),
  short_description_ky text    CHECK (char_length(short_description_ky) <= 200),
  short_description_en text    CHECK (char_length(short_description_en) <= 200),
  description          text,
  description_ky       text,
  description_en       text,
  amenities            text[]  NOT NULL DEFAULT '{}',  -- коды ('wifi'), подписи переводит интерфейс
  is_published         boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX hotels_city_idx ON hotels (lower(city)) WHERE is_published;

CREATE TABLE hotel_managers (
  hotel_id bigint NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  user_id  bigint NOT NULL REFERENCES users(id),
  PRIMARY KEY (hotel_id, user_id)
);

CREATE TABLE rooms (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  hotel_id        bigint   NOT NULL REFERENCES hotels(id),
  number          text     NOT NULL,
  room_type       text     NOT NULL,
  capacity        smallint NOT NULL CHECK (capacity BETWEEN 1 AND 20),
  description     text,
  description_ky  text,
  description_en  text,
  price_per_night integer  NOT NULL CHECK (price_per_night >= 0),
  is_active       boolean  NOT NULL DEFAULT true,
  CONSTRAINT rooms_hotel_number_key UNIQUE (hotel_id, number)
);

CREATE TABLE room_closures (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id    bigint    NOT NULL REFERENCES rooms(id),
  period     daterange NOT NULL CHECK (NOT isempty(period)),   -- закрытые ночи [с, по)
  reason     text,
  created_by bigint    NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_closures_no_overlap EXCLUDE USING gist (room_id WITH =, period WITH &&)
);

CREATE TABLE bookings (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference       text     NOT NULL,
  guest_id        bigint   NOT NULL REFERENCES users(id),
  room_id         bigint   NOT NULL REFERENCES rooms(id),
  check_in        date     NOT NULL,
  check_out       date     NOT NULL,
  guests          smallint NOT NULL CHECK (guests >= 1),
  price_per_night integer  NOT NULL CHECK (price_per_night >= 0),   -- снимок цены на момент брони
  nights          integer  GENERATED ALWAYS AS (check_out - check_in) STORED,
  total_price     integer  GENERATED ALWAYS AS ((check_out - check_in) * price_per_night) STORED,
  stay            daterange GENERATED ALWAYS AS (daterange(check_in, check_out, '[)')) STORED,
  status          booking_status NOT NULL DEFAULT 'confirmed',
  created_at      timestamptz NOT NULL DEFAULT now(),
  cancelled_at    timestamptz,
  CONSTRAINT bookings_reference_key UNIQUE (reference),
  CONSTRAINT bookings_dates_check   CHECK (check_out > check_in),

  -- ГЛАВНОЕ ПРАВИЛО: у одного номера не бывает двух подтверждённых броней
  -- с пересекающимися ночами. Отменённые брони в проверке не участвуют.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (room_id WITH =, stay WITH &&)
    WHERE (status = 'confirmed')
);

CREATE TABLE reviews (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  booking_id bigint   NOT NULL REFERENCES bookings(id),
  rating     smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    text     CHECK (char_length(comment) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reviews_booking_id_key UNIQUE (booking_id)
);

CREATE INDEX rooms_hotel_idx          ON rooms (hotel_id);
CREATE INDEX bookings_guest_idx       ON bookings (guest_id, check_in DESC);
CREATE INDEX bookings_room_idx        ON bookings (room_id, check_in);
CREATE INDEX room_closures_room_idx   ON room_closures (room_id);

-- Down Migration
DROP TABLE reviews, bookings, room_closures, rooms, hotel_managers, hotels, users;
DROP TYPE booking_status, user_role;
