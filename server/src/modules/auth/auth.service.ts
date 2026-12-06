// Регистрация, вход и профиль (раздел 12 дизайна).
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import { pool } from '../../db.js';
import { AppError } from '../../lib/errors.js';

export type Role = 'guest' | 'manager';
export type Profile = { id: number; fullName: string; email: string; role: Role };

const COST = 12;
export const TOKEN_DAYS = 7;

// Пустой хэш для сравнения, когда пользователя с таким email нет:
// время ответа не должно выдавать, есть ли email в базе.
let fakeHash: Promise<string> | undefined;
const getFakeHash = () => (fakeHash ??= bcrypt.hash('нет такого пользователя', COST));

type UserRow = { id: number; full_name: string; email: string; role: Role; password_hash: string; created_at: Date };

const toProfile = (row: UserRow): Profile => ({ id: row.id, fullName: row.full_name, email: row.email, role: row.role });

export async function signup(input: { fullName: string; email: string; password: string; isHotelManager?: boolean }) {
  const hash = await bcrypt.hash(input.password, COST);
  const role: Role = input.isHotelManager ? 'manager' : 'guest';
  try {
    const { rows } = await pool.query<UserRow>(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *`,
      [input.fullName, input.email, hash, role],
    );
    return toProfile(rows[0]);
  } catch (err) {
    // 23505 — нарушено уникальное ограничение users_email_key (в том числе при одновременной регистрации).
    if ((err as { code?: string }).code === '23505') throw new AppError('EMAIL_IN_USE');
    throw err;
  }
}

export async function signin(email: string, password: string) {
  const { rows } = await pool.query<UserRow>('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  const same = await bcrypt.compare(password, user ? user.password_hash : await getFakeHash());
  if (!user || !same) throw new AppError('BAD_CREDENTIALS');
  return toProfile(user);
}

export async function getProfile(id: number) {
  const { rows } = await pool.query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
  if (!rows[0]) throw new AppError('UNAUTHORIZED'); // токен есть, а пользователя уже нет
  return { ...toProfile(rows[0]), createdAt: rows[0].created_at.toISOString() };
}

export const createToken = (user: Pick<Profile, 'id' | 'role'>) =>
  jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, { expiresIn: `${TOKEN_DAYS}d` });

// Возвращает id и роль из токена или null, если токен подделан или просрочен.
export function readToken(token: string): { id: number; role: Role } | null {
  try {
    const data = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof data === 'string') return null;
    const id = Number(data.sub);
    const role = data.role;
    if (!Number.isSafeInteger(id) || (role !== 'guest' && role !== 'manager')) return null;
    return { id, role };
  } catch {
    return null;
  }
}
