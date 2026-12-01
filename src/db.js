// Database setup: opens SQLite, creates tables, seeds sample courses.
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(here, '..', 'data', 'edupulse.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'student',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  phone       TEXT NOT NULL DEFAULT '',
  title       TEXT NOT NULL DEFAULT '',
  bio         TEXT NOT NULL DEFAULT '',
  github      TEXT NOT NULL DEFAULT '',
  portfolio   TEXT NOT NULL DEFAULT '',
  linkedin    TEXT NOT NULL DEFAULT '',
  language    TEXT NOT NULL DEFAULT 'mn',
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS saved_cards (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  brand         TEXT NOT NULL CHECK (brand IN ('Visa', 'Mastercard', 'American Express', 'JCB', 'Other')),
  first_four    TEXT CHECK (first_four IS NULL OR length(first_four) = 4),
  expiry_month  INTEGER NOT NULL CHECK (expiry_month BETWEEN 1 AND 12),
  expiry_year   INTEGER NOT NULL CHECK (expiry_year BETWEEN 2000 AND 2200),
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_state (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state_key   TEXT NOT NULL,
  value_json  TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, state_key)
);

CREATE TABLE IF NOT EXISTS forum_posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT 'general',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL DEFAULT '',
  read_at    TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS courses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT 'general',
  level       TEXT NOT NULL DEFAULT 'beginner',
  instructor  TEXT NOT NULL DEFAULT '',
  price       INTEGER NOT NULL DEFAULT 0,
  published   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS enrollments (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id   INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  progress    INTEGER NOT NULL DEFAULT 0,
  enrolled_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS cart_items (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS lesson_activity (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (user_id, course_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS authored_courses (
  course_id INTEGER PRIMARY KEY REFERENCES courses(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  curriculum_slug TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  total          INTEGER NOT NULL,
  status         TEXT NOT NULL DEFAULT 'pending',
  payment_mode   TEXT NOT NULL DEFAULT 'pending',
  payment_method TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS order_items (
  order_id  INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id),
  price     INTEGER NOT NULL,
  PRIMARY KEY (order_id, course_id)
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  plan       TEXT NOT NULL DEFAULT '',
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS mentor_requests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  profile    TEXT NOT NULL DEFAULT '',
  message    TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assignment_submissions (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignment_key TEXT NOT NULL,
  pr_url         TEXT NOT NULL,
  code_snippet   TEXT NOT NULL DEFAULT '',
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS org_invoice_requests (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  reg_no     TEXT NOT NULL,
  org_name   TEXT NOT NULL,
  email      TEXT NOT NULL,
  plan       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS project_submissions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL,
  live_url    TEXT NOT NULL,
  repo_url    TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
`);

const orderColumns = new Set(db.prepare('PRAGMA table_info(orders)').all().map((column) => column.name));
if (!orderColumns.has('payment_mode')) {
  db.exec("ALTER TABLE orders ADD COLUMN payment_mode TEXT NOT NULL DEFAULT 'pending'");
}
if (!orderColumns.has('payment_method')) {
  db.exec("ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT ''");
}
const savedCardColumns = new Set(db.prepare('PRAGMA table_info(saved_cards)').all().map((column) => column.name));
if (savedCardColumns.has('last_four')) {
  db.exec(`
    BEGIN;
    ALTER TABLE saved_cards RENAME TO saved_cards_legacy;
    CREATE TABLE saved_cards (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      brand         TEXT NOT NULL CHECK (brand IN ('Visa', 'Mastercard', 'American Express', 'JCB', 'Other')),
      first_four    TEXT CHECK (first_four IS NULL OR length(first_four) = 4),
      expiry_month  INTEGER NOT NULL CHECK (expiry_month BETWEEN 1 AND 12),
      expiry_year   INTEGER NOT NULL CHECK (expiry_year BETWEEN 2000 AND 2200),
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO saved_cards (id, user_id, brand, expiry_month, expiry_year, created_at)
    SELECT id, user_id, brand, expiry_month, expiry_year, created_at FROM saved_cards_legacy;
    DROP TABLE saved_cards_legacy;
    COMMIT;
  `);
}

// Seed sample courses only when the catalog is empty. These are placeholders.
export function seedIfEmpty() {
  const ins = db.prepare(
    `INSERT INTO courses (slug, title, description, category, level, instructor, price)
     VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(slug) DO UPDATE SET
       title = excluded.title,
       description = excluded.description,
       category = excluded.category,
       level = excluded.level,
       instructor = excluded.instructor,
       price = excluded.price`
  );
  const samples = [
    ['nextjs-react-enterprise', 'Next.js 14 & React: Enterprise түвшний Full-Stack систем бүтээх нь', 'Next.js, React болон үйлдвэрлэлийн түвшний вэб систем.', 'development', 'beginner', 'Т. Болдбаатар', 300000],
    ['figma-design-system', 'Figma Design System & Advanced Prototyping: Практик цогц хөтөлбөр', 'Figma design system болон ахисан түвшний прототип.', 'design', 'intermediate', 'М. Ариунзаяа', 240000],
    ['python-data-science', 'Python for Data Science: Машин сургалт ба Санхүүгийн загварчлал', 'Python, машин сургалт болон санхүүгийн загварчлал.', 'data', 'intermediate', 'Б. Тэмүүлэн', 350000],
    ['docker-kubernetes-aws', 'Docker, Kubernetes & AWS: Cloud Инфраструктур угсрах ба Deploy', 'Cloud дэд бүтэц, deployment болон контейнер.', 'development', 'advanced', 'Г. Санчир', 320000],
    ['growth-marketing', 'Growth Marketing & Data-Driven Ads: Бизнесээ бодитоор өсгөх нь', 'Өгөгдөлд суурилсан маркетинг ба зар сурталчилгаа.', 'business', 'beginner', 'Д. Сарнай', 190000],
    ['flutter-dart', 'Flutter & Dart: iOS болон Android үйлдлийн системд апп хөгжүүлэх', 'Flutter, Dart ашиглан гар утасны апп хөгжүүлэх.', 'development', 'intermediate', 'О. Бат-Эрдэнэ', 280000],
    ['generative-ai-prompt', 'Generative AI & Prompt Engineering: Ухаалаг ажлын урсгал бүтээх нь', 'Generative AI болон prompt engineering.', 'ai', 'beginner', 'Б. Тэмүүлэн', 220000],
    ['sql-powerbi', 'SQL & Power BI: Өгөгдөлд суурилсан шийдвэр гаргалт', 'SQL болон Power BI ашиглан өгөгдөл шинжлэх.', 'data', 'beginner', 'Б. Тэмүүлэн', 210000],
    ['typescript-nextjs', 'TypeScript & Next.js: Орчин үеийн вэб апп бүтээх нь', 'TypeScript болон Next.js ашиглан вэб апп бүтээх.', 'development', 'intermediate', 'Т. Болдбаатар', 260000],
    ['fullstack-web-ai', 'Full-Stack Web & AI Хөгжүүлэгч: React, Node.js & LLM Integration', 'React, Node.js болон AI загварыг веб аппд холбох.', 'development', 'intermediate', 'Т. Болдбаатар', 349000],
  ];
  for (const s of samples) ins.run(...s);
}
