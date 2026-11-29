import { randomInt } from 'node:crypto';

// Номер брони: SB- и 6 знаков без похожих друг на друга 0/O и 1/I (раздел 10.4).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const newReference = () =>
  'SB-' + Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
