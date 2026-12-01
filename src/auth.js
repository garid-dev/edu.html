// Authentication helpers. The JWT lives in an httpOnly cookie, so page scripts cannot read it.
import jwt from 'jsonwebtoken';
import { db } from './db.js';

const configuredSecret = process.env.JWT_SECRET;
const secretIsStrong = typeof configuredSecret === 'string' &&
  Buffer.byteLength(configuredSecret, 'utf8') >= 32;

if (process.env.NODE_ENV === 'production' && !secretIsStrong) {
  throw new Error('Production орчинд JWT_SECRET хамгийн багадаа 32 байт байх ёстой.');
}

if (!secretIsStrong) {
  console.warn('[warn] JWT_SECRET тохируулаагүй эсвэл богино байна. Зөвхөн хөгжүүлэлтийн түлхүүр ашиглаж байна.');
}

const SECRET = secretIsStrong ? configuredSecret : 'dev-only-secret-change-me';

export const COOKIE = 'ep_token';

export function signToken(user, remember) {
  return jwt.sign({ sub: user.id }, SECRET, { expiresIn: remember ? '30d' : '1d' });
}

export function cookieOptions(remember) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: remember ? 30 * 24 * 3600 * 1000 : 24 * 3600 * 1000,
  };
}

// Verifies the cookie and attaches req.user = { id, fullName, email, role }.
export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return res.status(401).json({ error: 'Эхлээд нэвтэрнэ үү' });
  try {
    const { sub } = jwt.verify(token, SECRET);
    const user = db.prepare('SELECT id, full_name, email, role FROM users WHERE id = ?').get(sub);
    if (!user) return res.status(401).json({ error: 'Хэрэглэгч олдсонгүй' });
    req.user = { id: user.id, fullName: user.full_name, email: user.email, role: user.role };
    next();
  } catch {
    res.status(401).json({ error: 'Сесс дууссан байна. Дахин нэвтэрнэ үү' });
  }
}

// Attaches req.user when a valid cookie exists, but does not block anonymous users.
export function optionalAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return next();
  try {
    const { sub } = jwt.verify(token, SECRET);
    const user = db.prepare('SELECT id, full_name, email, role FROM users WHERE id = ?').get(sub);
    if (user) req.user = { id: user.id, fullName: user.full_name, email: user.email, role: user.role };
  } catch {
    // Invalid token: treat the request as anonymous.
  }
  next();
}
