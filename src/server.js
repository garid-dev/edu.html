// EduPulse server: API under /api and the root frontend on the same origin.
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, seedIfEmpty } from './db.js';
import authRoutes from './routes/auth.js';
import { catalogRouter, shopRouter } from './routes/shop.js';
import formRoutes from './routes/forms.js';
import meRoutes from './routes/me.js';

seedIfEmpty();

const here = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.join(here, '..');
const pagesDir = path.join(projectDir, 'pages');
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '200kb' }));
app.use((req, res, next) => {
  if (req.body == null) req.body = {};
  next();
});
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api', catalogRouter);
app.use('/api', shopRouter);
app.use('/api', formRoutes);
app.use('/api', meRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'API олдсонгүй' }));

function serveProjectFile(fileName) {
  return (req, res, next) => {
    res.sendFile(path.join(projectDir, fileName), (err) => {
      if (err) next(err);
    });
  };
}

app.get('/', serveProjectFile('index.html'));
app.get('/index.html', serveProjectFile('index.html'));
app.get('/script.js', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  serveProjectFile('script.js')(req, res, next);
});
app.get('/style.css', (req, res, next) => {
  res.sendFile(path.join(projectDir, 'style.css'), (err) => {
    if (err) next(err);
  });
});
app.use('/pages', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
}, express.static(pagesDir));

// Error handler: JSON body errors return 400, everything else 500 with no internal details.
app.use((err, req, res, next) => {
  // The browser left before the response finished (e.g. the user clicked another page): nothing to answer.
  if (err.code === 'ECONNABORTED') return;
  // Part of the response is already sent, so let Express close the connection.
  if (res.headersSent) return next(err);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON буруу байна' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Хүсэлтийн хэмжээ хэтэрсэн байна' });
  console.error(`[500] ${req.method} ${req.originalUrl}`, err);
  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Серверийн алдаа гарлаа'
      : `Серверийн алдаа: ${err.code || err.message || 'Тодорхойгүй алдаа'}`
  });
});

app.listen(PORT, () => {
  console.log(`EduPulse ажиллаж байна: http://localhost:${PORT}`);
});

// Close the database cleanly on Ctrl+C.
process.on('SIGINT', () => { db.close(); process.exit(0); });
