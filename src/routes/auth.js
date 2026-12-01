// /api/auth: register, login, logout, current user, password reset request.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { COOKIE, signToken, cookieOptions, requireAuth, optionalAuth } from '../auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const publicUser = (u) => ({ id: u.id, fullName: u.full_name, email: u.email, role: u.role });

router.post('/register', async (req, res, next) => {
  const fullName = String(req.body.fullName || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!fullName) return res.status(400).json({ error: 'Бүтэн нэрээ оруулна уу' });
  if (fullName.length > 120) return res.status(400).json({ error: 'Нэр 120 тэмдэгтээс урт байж болохгүй' });
  if (email.length > 254) return res.status(400).json({ error: 'Имэйл хаяг хэт урт байна' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Имэйл хаяг буруу байна' });
  if (password.length < 8) return res.status(400).json({ error: 'Нууц үг хамгийн багадаа 8 тэмдэгттэй байна' });
  if (Buffer.byteLength(password, 'utf8') > 72) return res.status(400).json({ error: 'Нууц үг 72 байтаас урт байж болохгүй' });

  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return res.status(409).json({ error: 'Энэ имэйлээр бүртгэл аль хэдийн байна' });
  }

  try {
    const hash = await bcrypt.hash(password, 10);
    const info = db
      .prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)')
      .run(fullName, email, hash);

    const user = { id: Number(info.lastInsertRowid), role: 'student' };
    db.prepare('INSERT OR IGNORE INTO profiles (user_id) VALUES (?)').run(user.id);
    db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)')
      .run(user.id, 'EduPulse-д тавтай морил', 'Таны бүртгэл амжилттай үүслээ.');
    res.cookie(COOKIE, signToken(user, false), cookieOptions(false));
    res.status(201).json({ user: { id: user.id, fullName, email, role: 'student' } });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'Энэ имэйлээр бүртгэл аль хэдийн байна' });
    }
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const remember = Boolean(req.body.remember);

  try {
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!row) {
      return res.status(404).json({ error: 'Энэ имэйл хаягаар бүртгэл олдсонгүй' });
    }
    let passwordMatches;
    try {
      passwordMatches = await bcrypt.compare(password, row.password_hash);
    } catch {
      return res.status(401).json({ error: 'Нууц үгийн мэдээлэл буруу байна. Нууц үгээ сэргээнэ үү' });
    }
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Нууц үг буруу байна' });
    }

    res.cookie(COOKIE, signToken(row, remember), cookieOptions(remember));
    res.json({ user: publicUser(row) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
  res.json({ ok: true });
});

router.get('/me', optionalAuth, (req, res) => {
  res.json({ user: req.user || null });
});

router.post('/forgot', async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ error: 'Имэйл хаяг буруу байна' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Нууц үг хамгийн багадаа 8 тэмдэгттэй байна' });
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Нууц үг 72 байтаас урт байж болохгүй' });
  }

  try {
    const row = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (!row) {
      return res.status(404).json({ error: 'Энэ имэйл хаягаар бүртгэл олдсонгүй' });
    }

    const hash = await bcrypt.hash(password, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, row.id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
