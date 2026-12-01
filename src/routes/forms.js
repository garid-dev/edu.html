// Public forms: contact, mentor request, assignment submission, organisation invoice request.
import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, optionalAuth } from '../auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v, max = 5000) => String(v ?? '').trim().slice(0, max);

// POST /api/contact  { name, email, plan, message }
router.post('/contact', (req, res) => {
  const name = str(req.body.name, 200);
  const email = str(req.body.email, 200).toLowerCase();
  const plan = str(req.body.plan, 100);
  const message = str(req.body.message, 3000);

  if (!name || !message) return res.status(400).json({ error: 'Нэр болон зурвасаа оруулна уу' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Имэйл хаяг буруу байна' });

  db.prepare('INSERT INTO contact_messages (name, email, plan, message) VALUES (?, ?, ?, ?)').run(name, email, plan, message);
  res.status(201).json({ message: 'Хүсэлт серверт хадгалагдлаа. Имэйл мэдэгдэл холбогдоогүй байна.' });
});

// POST /api/mentor-requests  { name, email, profile, message }
router.post('/mentor-requests', optionalAuth, (req, res) => {
  const name = str(req.body.name, 200);
  const email = str(req.body.email, 200).toLowerCase();
  const profile = str(req.body.profile, 500);
  const message = str(req.body.message, 3000);

  if (!name) return res.status(400).json({ error: 'Нэрээ оруулна уу' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Имэйл хаяг буруу байна' });

  db.prepare('INSERT INTO mentor_requests (user_id, name, email, profile, message) VALUES (?, ?, ?, ?, ?)')
    .run(req.user?.id ?? null, name, email, profile, message);
  res.status(201).json({ message: 'Менторын хүсэлт серверт хадгалагдлаа. Менторт мэдэгдэл илгээх үйлчилгээ холбогдоогүй байна.' });
});

// POST /api/assignments/:key/submissions  { prUrl, codeSnippet }   (login required)
// The "test runner" only stores the submission. Real code execution needs an isolated sandbox service.
router.post('/assignments/:key/submissions', requireAuth, (req, res) => {
  const prUrl = str(req.body.prUrl, 500);
  const codeSnippet = str(req.body.codeSnippet, 20000);

  if (!/^https?:\/\/\S+$/.test(prUrl)) return res.status(400).json({ error: 'PR линк буруу байна' });

  db.prepare('INSERT INTO assignment_submissions (user_id, assignment_key, pr_url, code_snippet) VALUES (?, ?, ?, ?)')
    .run(req.user.id, str(req.params.key, 100), prUrl, codeSnippet);
  res.status(201).json({ message: 'Даалгавар амжилттай илгээгдлээ.' });
});

// POST /api/org-invoices  { regNo, orgName, email, plan }
// plan is the package label chosen in the form (e.g. "TypeScript Enterprise Patterns (₮ 240,000)").
router.post('/org-invoices', (req, res) => {
  const regNo = str(req.body.regNo, 50);
  const orgName = str(req.body.orgName, 200);
  const email = str(req.body.email, 200).toLowerCase();
  const plan = str(req.body.plan, 200);

  if (!regNo || !orgName) return res.status(400).json({ error: 'Регистр болон байгууллагын нэрээ оруулна уу' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Имэйл хаяг буруу байна' });

  db.prepare('INSERT INTO org_invoice_requests (reg_no, org_name, email, plan) VALUES (?, ?, ?, ?)')
    .run(regNo, orgName, email, plan);
  res.status(201).json({ message: 'Нэхэмжлэхийн хүсэлт серверт хадгалагдлаа. Бодит нэхэмжлэх үүсээгүй байна.' });
});

// POST /api/project-submissions  { title, category, liveUrl, repoUrl, description }
router.post('/project-submissions', requireAuth, (req, res) => {
  const title = str(req.body.title, 200);
  const category = str(req.body.category, 50);
  const liveUrl = str(req.body.liveUrl, 500);
  const repoUrl = str(req.body.repoUrl, 500);
  const description = str(req.body.description, 3000);
  const allowedCategories = new Set(['web', 'ai', 'mobile', 'design', 'open-source']);

  if (!title || !description) return res.status(400).json({ error: 'Төслийн нэр болон тайлбараа оруулна уу' });
  if (!allowedCategories.has(category)) return res.status(400).json({ error: 'Төслийн төрөлийг сонгоно уу' });
  if (!/^https?:\/\/\S+$/.test(liveUrl)) return res.status(400).json({ error: 'Live Demo линк буруу байна' });
  if (repoUrl && !/^https?:\/\/\S+$/.test(repoUrl)) return res.status(400).json({ error: 'GitHub линк буруу байна' });

  db.prepare(
    'INSERT INTO project_submissions (user_id, title, category, live_url, repo_url, description) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(req.user.id, title, category, liveUrl, repoUrl, description);
  res.status(201).json({ message: 'Төсөл амжилттай бүртгэгдлээ. Хяналтын дараа үзэсгэлэнд нийтлэгдэнэ.' });
});

export default router;
