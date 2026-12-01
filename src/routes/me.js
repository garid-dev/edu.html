import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();
const PROFILE_FIELDS = ['phone', 'title', 'bio', 'github', 'portfolio', 'linkedin', 'language'];
const STATE_KEYS = new Set(['settings', 'quiz', 'progress', 'savedCourses', 'courseDrafts']);
const text = (value, max) => String(value ?? '').trim().slice(0, max);

function ensureProfile(userId) {
  db.prepare('INSERT OR IGNORE INTO profiles (user_id) VALUES (?)').run(userId);
  return db.prepare(`
    SELECT u.id, u.full_name AS fullName, u.email, u.role,
           p.phone, p.title, p.bio, p.github, p.portfolio, p.linkedin, p.language
    FROM users u JOIN profiles p ON p.user_id = u.id
    WHERE u.id = ?
  `).get(userId);
}

router.get('/profile', requireAuth, (req, res) => {
  res.json({ profile: ensureProfile(req.user.id) });
});

router.patch('/profile', requireAuth, (req, res) => {
  const fullName = text(req.body.fullName, 120);
  if (!fullName) return res.status(400).json({ error: 'Нэрээ оруулна уу.' });

  const values = PROFILE_FIELDS.map((field) => text(req.body[field], field === 'bio' ? 1000 : 240));
  const language = ['mn', 'en', 'ja'].includes(values[6]) ? values[6] : 'mn';
  db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, req.user.id);
  db.prepare(`
    INSERT INTO profiles (user_id, phone, title, bio, github, portfolio, linkedin, language, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(user_id) DO UPDATE SET
      phone = excluded.phone,
      title = excluded.title,
      bio = excluded.bio,
      github = excluded.github,
      portfolio = excluded.portfolio,
      linkedin = excluded.linkedin,
      language = excluded.language,
      updated_at = datetime('now')
  `).run(req.user.id, values[0], values[1], values[2], values[3], values[4], values[5], language);

  res.json({ profile: ensureProfile(req.user.id) });
});

router.get('/payment-methods', requireAuth, (req, res) => {
  const cards = db.prepare(`
    SELECT id, brand, first_four AS firstFour,
           expiry_month AS expiryMonth, expiry_year AS expiryYear,
           created_at AS createdAt
    FROM saved_cards WHERE user_id = ? ORDER BY id DESC
  `).all(req.user.id);
  res.json({ cards });
});

router.post('/payment-methods', requireAuth, (req, res) => {
  const allowedBrands = new Set(['Visa', 'Mastercard', 'American Express', 'JCB', 'Other']);
  const brand = String(req.body.brand || '');
  const firstFour = String(req.body.firstFour || '');
  const expiryMonth = Number(req.body.expiryMonth);
  const expiryYear = Number(req.body.expiryYear);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (!allowedBrands.has(brand) || !/^\d{4}$/.test(firstFour)) {
    return res.status(400).json({ error: 'Картын төрөл эсвэл дугаар буруу байна.' });
  }
  if (!Number.isInteger(expiryMonth) || expiryMonth < 1 || expiryMonth > 12 ||
      !Number.isInteger(expiryYear) || expiryYear < currentYear || expiryYear > 2200 ||
      (expiryYear === currentYear && expiryMonth < currentMonth)) {
    return res.status(400).json({ error: 'Картын хугацаа дууссан эсвэл буруу байна.' });
  }

  const result = db.prepare(`
    INSERT INTO saved_cards (user_id, brand, first_four, expiry_month, expiry_year)
    VALUES (?, ?, ?, ?, ?)
  `).run(req.user.id, brand, firstFour, expiryMonth, expiryYear);
  const card = db.prepare(`
    SELECT id, brand, first_four AS firstFour,
           expiry_month AS expiryMonth, expiry_year AS expiryYear,
           created_at AS createdAt
    FROM saved_cards WHERE id = ? AND user_id = ?
  `).get(Number(result.lastInsertRowid), req.user.id);
  res.status(201).json({ card });
});

router.get('/state/:key', requireAuth, (req, res) => {
  const key = req.params.key;
  if (!STATE_KEYS.has(key)) return res.status(404).json({ error: 'Хадгалалтын төрөл олдсонгүй.' });
  const row = db.prepare('SELECT value_json FROM user_state WHERE user_id = ? AND state_key = ?')
    .get(req.user.id, key);
  res.json({ value: row ? JSON.parse(row.value_json) : null });
});

router.put('/state/:key', requireAuth, (req, res) => {
  const key = req.params.key;
  if (!STATE_KEYS.has(key)) return res.status(404).json({ error: 'Хадгалалтын төрөл олдсонгүй.' });
  let valueJson;
  try {
    valueJson = JSON.stringify(req.body.value);
  } catch {
    return res.status(400).json({ error: 'Хадгалах өгөгдөл буруу байна.' });
  }
  if (valueJson === undefined || valueJson.length > 50000) {
    return res.status(400).json({ error: 'Хадгалах өгөгдөл хоосон эсвэл хэт том байна.' });
  }
  db.prepare(`
    INSERT INTO user_state (user_id, state_key, value_json, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, state_key) DO UPDATE SET
      value_json = excluded.value_json,
      updated_at = datetime('now')
  `).run(req.user.id, key, valueJson);
  res.json({ ok: true });
});

router.get('/forum/posts', (req, res) => {
  const posts = db.prepare(`
    SELECT p.id, p.title, p.body, p.category, p.created_at AS createdAt,
           u.full_name AS author
    FROM forum_posts p JOIN users u ON u.id = p.user_id
    ORDER BY p.id DESC LIMIT 100
  `).all();
  res.json({ posts });
});

router.post('/forum/posts', requireAuth, (req, res) => {
  const title = text(req.body.title, 160);
  const body = text(req.body.body, 5000);
  const category = text(req.body.category, 60) || 'general';
  if (!title || !body) return res.status(400).json({ error: 'Гарчиг болон бичвэрээ оруулна уу.' });
  const result = db.prepare(
    'INSERT INTO forum_posts (user_id, title, body, category) VALUES (?, ?, ?, ?)'
  ).run(req.user.id, title, body, category);
  res.status(201).json({ id: Number(result.lastInsertRowid), message: 'Нийтлэл хадгалагдлаа.' });
});

router.get('/chat/messages', requireAuth, (req, res) => {
  const messages = db.prepare(`
    SELECT id, body, created_at AS createdAt
    FROM chat_messages WHERE user_id = ? ORDER BY id ASC LIMIT 200
  `).all(req.user.id);
  res.json({ messages });
});

router.post('/chat/messages', requireAuth, (req, res) => {
  const body = text(req.body.body, 2000);
  if (!body) return res.status(400).json({ error: 'Зурвасаа бичнэ үү.' });
  const result = db.prepare('INSERT INTO chat_messages (user_id, body) VALUES (?, ?)').run(req.user.id, body);
  res.status(201).json({
    message: { id: Number(result.lastInsertRowid), body, createdAt: new Date().toISOString() },
    notice: 'Зурвас хадгалагдлаа. Тусламжийн ажилтны хариу одоогоор холбогдоогүй байна.',
  });
});

router.get('/notifications', requireAuth, (req, res) => {
  const notifications = db.prepare(`
    SELECT id, title, body, read_at AS readAt, created_at AS createdAt
    FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100
  `).all(req.user.id);
  res.json({ notifications });
});

router.post('/notifications/read-all', requireAuth, (req, res) => {
  db.prepare(`
    UPDATE notifications SET read_at = datetime('now')
    WHERE user_id = ? AND read_at IS NULL
  `).run(req.user.id);
  res.json({ ok: true });
});

export default router;
