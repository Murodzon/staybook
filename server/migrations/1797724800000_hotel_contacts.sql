-- Up Migration
-- Контакты отеля: менеджер указывает их сам, посетитель видит значки на странице отеля.
ALTER TABLE hotels
  ADD COLUMN phone    text CHECK (phone ~ '^\+[0-9]{9,15}$'),
  ADD COLUMN whatsapp text CHECK (whatsapp ~ '^\+[0-9]{9,15}$'),
  ADD COLUMN telegram text CHECK (telegram ~ '^[A-Za-z][A-Za-z0-9_]{4,31}$');

-- Down Migration
ALTER TABLE hotels DROP COLUMN phone, DROP COLUMN whatsapp, DROP COLUMN telegram;
