-- Up Migration
-- Избранные отели гостя (раздел 22.5 дизайна): одна пара «гость — отель» хранится один раз.
CREATE TABLE favorites (
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hotel_id   bigint NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, hotel_id)
);

-- Down Migration
DROP TABLE favorites;
