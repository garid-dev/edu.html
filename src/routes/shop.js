// Catalog, cart, checkout and enrollments.
import { Router } from 'express';
import { db } from '../db.js';
import { optionalAuth, requireAuth } from '../auth.js';
import { curricula } from '../curricula.js';

export const catalogRouter = Router();
export const shopRouter = Router();
function lessonsFor(slug) {
  if (Object.hasOwn(curricula, slug)) return curricula[slug];
  const source = db.prepare('SELECT curriculum_slug FROM authored_courses a JOIN courses c ON a.course_id = c.id WHERE c.slug = ?').get(slug);
  return source ? curricula[source.curriculum_slug] : [];
}
const PAYMENT_MODE = process.env.PAYMENT_MODE ||
  (process.env.NODE_ENV === 'production' ? 'pending' : 'demo');
const PAYMENT_METHODS = new Set(['qpay', 'card', 'bnpl', 'wire']);
const previousHomeTitles = new Map([
  ['Full-Stack Вэб хөгжүүлэлт: Next.js & Python FastAPI', 'fullstack-web-ai'],
  ['Бүтээгдэхүүний UI/UX Дизайн & Design Systems Мастер', 'figma-design-system'],
  ['Prompt Engineering & Generative AI Бизнесийн хэрэглээ', 'generative-ai-prompt'],
  ['Data Analyst Мэргэшүүлэх Хөтөлбөр: SQL, Tableau, Python', 'sql-powerbi']
]);

if (!['demo', 'pending'].includes(PAYMENT_MODE)) {
  throw new Error('PAYMENT_MODE нь demo эсвэл pending байх ёстой.');
}
if (process.env.NODE_ENV === 'production' && PAYMENT_MODE === 'demo') {
  throw new Error('Production орчинд demo төлбөрийг зөвшөөрөхгүй.');
}

// GET /api/courses?q=&category=&maxPrice=
catalogRouter.get('/courses', (req, res) => {
  const where = ['published = 1'];
  const params = [];

  if (req.query.q) {
    where.push('(title LIKE ? OR description LIKE ?)');
    const like = `%${String(req.query.q)}%`;
    params.push(like, like);
  }
  if (req.query.category) {
    where.push('category = ?');
    params.push(String(req.query.category));
  }
  if (req.query.maxPrice && !Number.isNaN(Number(req.query.maxPrice))) {
    where.push('price <= ?');
    params.push(Number(req.query.maxPrice));
  }

  const rows = db
    .prepare(`SELECT id, slug, title, description, category, level, instructor, price FROM courses WHERE ${where.join(' AND ')} ORDER BY id`)
    .all(...params);
  res.json({ courses: rows });
});

// GET /api/courses/:slug
catalogRouter.get('/courses/:slug', optionalAuth, (req, res) => {
  const course = db
    .prepare('SELECT id, slug, title, description, category, level, instructor, price FROM courses WHERE slug = ? AND published = 1')
    .get(req.params.slug);
  if (!course) return res.status(404).json({ error: 'Курс олдсонгүй' });
  const lessons = lessonsFor(course.slug);
  const activity = req.user ? db.prepare(
    'SELECT lesson_id AS id, completed, note FROM lesson_activity WHERE user_id = ? AND course_id = ?'
  ).all(req.user.id, course.id) : [];
  res.set('Cache-Control', 'private, no-store').json({ course, lessons, activity, signedIn: Boolean(req.user) });
});

shopRouter.patch('/courses/:slug/lessons/:lessonId', requireAuth, (req, res) => {
  const course = db.prepare('SELECT id, slug FROM courses WHERE slug = ? AND published = 1').get(req.params.slug);
  if (!course || !lessonsFor(course.slug).some(lesson => lesson.id === req.params.lessonId)) {
    return res.status(404).json({ error: 'Хичээл олдсонгүй.' });
  }
  const { completed, note } = req.body;
  if ((completed === undefined && note === undefined) ||
      (completed !== undefined && typeof completed !== 'boolean') ||
      (note !== undefined && (typeof note !== 'string' || note.length > 5000))) {
    return res.status(400).json({ error: 'Хичээлийн явц эсвэл тэмдэглэл буруу байна.' });
  }
  const done = completed === undefined ? null : Number(completed);
  db.prepare(`
    INSERT INTO lesson_activity (user_id, course_id, lesson_id, completed, note)
    VALUES (?, ?, ?, COALESCE(?, 0), COALESCE(?, ''))
    ON CONFLICT(user_id, course_id, lesson_id) DO UPDATE SET
      completed = COALESCE(?, completed), note = COALESCE(?, note)
  `).run(req.user.id, course.id, req.params.lessonId, done, note ?? null, done, note ?? null);
  res.json({ ok: true });
});

shopRouter.get('/me/learning', requireAuth, (req, res) => {
  const courses = db.prepare(`
    SELECT c.slug, c.title, a.lesson_id, a.completed FROM courses c
    LEFT JOIN enrollments e ON e.course_id = c.id AND e.user_id = ?
    LEFT JOIN lesson_activity a ON a.course_id = c.id AND a.user_id = ?
    WHERE c.published = 1 AND (e.user_id IS NOT NULL OR a.user_id IS NOT NULL) ORDER BY c.id
  `).all(req.user.id, req.user.id);
  const learning = new Map();
  for (const row of courses) {
    if (!learning.has(row.slug)) learning.set(row.slug, { slug: row.slug, title: row.title, completed: [] });
    if (row.completed) learning.get(row.slug).completed.push(row.lesson_id);
  }
  res.json({ courses: Array.from(learning.values(), course => {
    const lessons = lessonsFor(course.slug);
    course.completed = course.completed.filter(id => lessons.some(lesson => lesson.id === id));
    return { ...course, total: lessons.length, next: lessons.find(l => !course.completed.includes(l.id))?.id || lessons[0]?.id };
  }) });
});

shopRouter.get('/me/teaching', requireAuth, (req, res) => {
  const courses = db.prepare(`
    SELECT c.slug, c.title, c.price, COUNT(e.user_id) AS learners
    FROM authored_courses a JOIN courses c ON c.id = a.course_id
    LEFT JOIN enrollments e ON e.course_id = c.id
    WHERE a.author_id = ? GROUP BY c.id ORDER BY c.id DESC
  `).all(req.user.id);
  res.json({ courses, sources: Object.keys(curricula), canPublish: ['instructor', 'teacher', 'admin'].includes(req.user.role) });
});

shopRouter.put('/me/teaching/:draftId', requireAuth, (req, res) => {
  if (!['teacher', 'instructor', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Нийтлэхэд багшийн эрх хэрэгтэй. Та нооргоо хадгалж болно.' });
  }
  const { title, description, price, source } = req.body;
  if (!/^[a-f0-9-]{36}$/i.test(req.params.draftId) || typeof title !== 'string' || !title.trim() ||
      title.length > 180 || typeof description !== 'string' || !description.trim() || description.length > 3000 ||
      !Number.isSafeInteger(price) || price < 0 || price > 100000000 || !Object.hasOwn(curricula, source)) {
    return res.status(400).json({ error: 'Сургалтын нэр, тайлбар, үнэ болон хичээлүүдээ шалгана уу.' });
  }
  const slug = 'course-' + req.user.id + '-' + req.params.draftId.toLowerCase();
  if (db.prepare('SELECT 1 FROM courses WHERE title = ? AND slug != ?').get(title.trim(), slug)) {
    return res.status(409).json({ error: 'Энэ нэртэй сургалт байна. Өөр нэр сонгоно уу.' });
  }
  const base = db.prepare('SELECT category, level FROM courses WHERE slug = ?').get(source);
  db.exec('BEGIN');
  try {
    const course = db.prepare(`
      INSERT INTO courses (slug, title, description, category, level, instructor, price) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(slug) DO UPDATE SET title = excluded.title, description = excluded.description,
        category = excluded.category, level = excluded.level, instructor = excluded.instructor, price = excluded.price
      RETURNING id
    `).get(slug, title.trim(), description.trim(), base.category, base.level, req.user.fullName, price);
    db.prepare(`INSERT INTO authored_courses (course_id, author_id, curriculum_slug) VALUES (?, ?, ?)
      ON CONFLICT(course_id) DO UPDATE SET curriculum_slug = excluded.curriculum_slug`).run(course.id, req.user.id, source);
    db.exec('COMMIT');
    res.json({ slug });
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});

// ---- Cart (requires login) ----

shopRouter.get('/cart', requireAuth, (req, res) => {
  const items = db
    .prepare(`SELECT c.id, c.slug, c.title, c.price FROM cart_items ci
              JOIN courses c ON c.id = ci.course_id WHERE ci.user_id = ?`)
    .all(req.user.id);
  res.json({ items, total: items.reduce((s, i) => s + i.price, 0) });
});

shopRouter.post('/cart', requireAuth, (req, res) => {
  const slug = String(req.body.slug || '').trim();
  const title = String(req.body.title || '').trim();
  const course = db.prepare(`
    SELECT id FROM courses
    WHERE published = 1 AND ((? != '' AND slug = ?) OR (? != '' AND title = ?))
  `).get(slug, slug, title, title);
  if (!course) return res.status(404).json({ error: 'Курс олдсонгүй' });
  db.prepare('INSERT OR IGNORE INTO cart_items (user_id, course_id) VALUES (?, ?)').run(req.user.id, course.id);
  res.status(201).json({ ok: true });
});

shopRouter.put('/cart', requireAuth, (req, res) => {
  const titles = req.body.items;
  if (!Array.isArray(titles) || titles.length > 100 || titles.some((title) => typeof title !== 'string')) {
    return res.status(400).json({ error: 'Сагсны мэдээлэл буруу байна.' });
  }
  const uniqueTitles = Array.from(new Set(titles.map((title) => title.trim()).filter(Boolean)));
  const findExact = db.prepare('SELECT id FROM courses WHERE title = ? AND published = 1');
  const findSlug = db.prepare('SELECT id FROM courses WHERE slug = ? AND published = 1');
  const findAlias = db.prepare(`
    SELECT id FROM courses
    WHERE published = 1
      AND (title LIKE ? OR ? LIKE title || '%')
    ORDER BY id
    LIMIT 1
  `);
  const courses = uniqueTitles.map((title) =>
    findExact.get(title) || findSlug.get(previousHomeTitles.get(title) || '') || findAlias.get(`${title}%`, title)
  );
  if (courses.some((course) => !course)) {
    return res.status(400).json({ error: 'Сагсанд бүртгэлгүй сургалт байна.' });
  }

  db.exec('BEGIN');
  try {
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    const insert = db.prepare('INSERT INTO cart_items (user_id, course_id) VALUES (?, ?)');
    for (const courseId of new Set(courses.map(course => course.id))) insert.run(req.user.id, courseId);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
  res.json({ ok: true });
});

shopRouter.delete('/cart', requireAuth, (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

shopRouter.delete('/cart/:slug', requireAuth, (req, res) => {
  db.prepare(`DELETE FROM cart_items WHERE user_id = ? AND course_id =
              (SELECT id FROM courses WHERE slug = ?)`).run(req.user.id, req.params.slug);
  res.json({ ok: true });
});

// ---- Checkout ----
shopRouter.post('/orders', requireAuth, (req, res) => {
  const paymentMethod = String(req.body.paymentMethod || 'qpay');
  if (!PAYMENT_METHODS.has(paymentMethod)) {
    return res.status(400).json({ error: 'Төлбөрийн хэлбэр буруу байна.' });
  }

  const items = db
    .prepare(`SELECT c.id, c.price FROM cart_items ci JOIN courses c ON c.id = ci.course_id
              WHERE ci.user_id = ?`)
    .all(req.user.id);
  if (items.length === 0) return res.status(400).json({ error: 'Сагс хоосон байна' });

  const total = items.reduce((s, i) => s + i.price, 0);
  const paidInDemo = PAYMENT_MODE === 'demo';
  const status = paidInDemo ? 'paid' : 'pending';
  db.exec('BEGIN');
  try {
    const order = db
      .prepare('INSERT INTO orders (user_id, total, status, payment_mode, payment_method) VALUES (?, ?, ?, ?, ?)')
      .run(req.user.id, total, status, PAYMENT_MODE, paymentMethod);
    const orderId = Number(order.lastInsertRowid);
    const enroll = db.prepare('INSERT OR IGNORE INTO enrollments (user_id, course_id) VALUES (?, ?)');
    for (const item of items) {
      db.prepare('INSERT INTO order_items (order_id, course_id, price) VALUES (?, ?, ?)').run(orderId, item.id, item.price);
      if (paidInDemo) enroll.run(req.user.id, item.id);
    }
    db.prepare('INSERT INTO notifications (user_id, title, body) VALUES (?, ?, ?)')
      .run(
        req.user.id,
        paidInDemo ? 'Төлбөр амжилттай' : 'Захиалга хүлээгдэж байна',
        paidInDemo
          ? 'Захиалга #' + orderId + ' амжилттай баталгаажлаа.'
          : 'Захиалга #' + orderId + ' үүслээ. Төлбөр баталгаажаагүй байна.'
      );
    if (paidInDemo) {
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    }
    db.exec('COMMIT');
    res.status(201).json({ orderId, total, status, paymentMode: PAYMENT_MODE, paymentMethod });
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
});

shopRouter.get('/me/enrollments', requireAuth, (req, res) => {
  const rows = db
    .prepare(`SELECT c.slug, c.title, c.instructor, e.progress, e.enrolled_at
              FROM enrollments e JOIN courses c ON c.id = e.course_id
              WHERE e.user_id = ? ORDER BY e.enrolled_at DESC`)
    .all(req.user.id);
  res.json({ enrollments: rows });
});

shopRouter.get('/me/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare(`
      SELECT o.id, o.total, o.status, o.payment_mode AS paymentMode,
             o.payment_method AS paymentMethod, o.created_at AS createdAt,
             GROUP_CONCAT(c.title, ' · ') AS courses
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN courses c ON c.id = oi.course_id
      WHERE o.user_id = ?
      GROUP BY o.id
      ORDER BY o.id DESC
    `)
    .all(req.user.id);
  res.json({ orders: rows });
});
