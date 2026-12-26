const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const db = require('./server/db');
const auth = require('./server/auth');

const app = express();
const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const isProd = auth.IS_SERVERLESS || process.env.NODE_ENV === 'production';

if (auth.IS_SERVERLESS) {
  app.set('trust proxy', 1);
}
app.use(express.json({ limit: '100kb' }));

// Security headers via Helmet
app.use(
  helmet({
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: isProd ? { maxAge: 31536000, includeSubDomains: true } : false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        frameSrc: ["'none'"],
        imgSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        scriptSrcAttr: ["'none'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        upgradeInsecureRequests: isProd ? [] : null,
      },
    },
  })
);

// Additional security, indexing, and cache-control headers
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (
    req.path === '/admin' ||
    req.path.startsWith('/admin/') ||
    req.path === '/admin.html' ||
    req.path.startsWith('/api/')
  ) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  if (req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// Simple sliding-window in-memory rate limiter
function createRateLimiter({ max, windowMs, message }) {
  const hits = new Map();
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= max) {
      return res.status(429).json({ error: message || 'Too many requests. Please try again shortly.' });
    }
    list.push(now);
    hits.set(key, list);
    if (hits.size > 500) {
      for (const [k, v] of hits.entries()) {
        if (v.every((ts) => now - ts >= windowMs)) hits.delete(k);
      }
    }
    return next();
  };
}

const contactLimiter = createRateLimiter({
  max: 8,
  windowMs: 10 * 60 * 1000,
  message: 'You have sent several messages recently. Please wait a few minutes and try again.',
});

const loginLimiter = createRateLimiter({
  max: 10,
  windowMs: 10 * 60 * 1000,
  message: 'Too many login attempts. Please wait 10 minutes.',
});

const endorseLimiter = createRateLimiter({
  max: 12,
  windowMs: 60 * 1000,
  message: 'Thanks for the love! Please slow down a little.',
});

// Validation helpers
function cleanText(val, maxLen) {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\r\n/g, '\n').slice(0, maxLen);
}

function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function sanitizeUrl(raw) {
  const val = cleanText(raw, 400);
  if (!val) return '';
  if (val.startsWith('#') || val.startsWith('/')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return '';
  }
  return '';
}

function parseTags(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((t) => cleanText(String(t), 28))
      .filter(Boolean)
      .slice(0, 8);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((t) => cleanText(t, 28))
      .filter(Boolean)
      .slice(0, 8);
  }
  return [];
}

function parsePositiveId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// Track duplicate view hits briefly per IP (30s window) so accidental double-mounts don't inflate
const recentViews = new Map();

// ============================================================
// PUBLIC API
// ============================================================

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'aryan-portfolio-api',
    uptimeSec: Math.round(process.uptime()),
    database: db.storageEngine,
    serverless: auth.IS_SERVERLESS,
    adminConfigured: auth.config.adminConfigured,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/portfolio', async (req, res) => {
  const [stats, projects, roadmap, studySummary, recentLogs, todos] = await Promise.all([
    db.getStats(),
    db.listProjects(),
    db.listRoadmapPhases(),
    db.getStudySummary(),
    db.listStudyLogs(5),
    db.listTodos(),
  ]);

  res.json({
    stats,
    projects: {
      web: projects.filter((p) => p.discipline === 'web'),
      ai: projects.filter((p) => p.discipline === 'ai'),
      electronics: projects.filter((p) => p.discipline === 'electronics'),
    },
    roadmap,
    study: {
      ...studySummary,
      recentLogs,
    },
    todosCount: {
      total: todos.length,
      active: todos.filter((t) => !t.done).length,
    },
  });
});

app.post('/api/views', async (req, res) => {
  const ipHash = auth.hashIp(req.ip || req.socket.remoteAddress);
  const now = Date.now();
  const last = recentViews.get(ipHash) || 0;
  if (now - last > 30 * 1000) {
    recentViews.set(ipHash, now);
    const views = await db.incrementStat('views');
    return res.json({ views, counted: true });
  }
  const stats = await db.getStats();
  return res.json({ views: stats.views, counted: false });
});

app.post('/api/endorse', endorseLimiter, async (req, res) => {
  const endorsements = await db.incrementStat('endorsements');
  res.json({ endorsements });
});

// --- Todos CRUD (Live Mini To-Do App) ---
app.get('/api/todos', async (req, res) => {
  res.json({ todos: await db.listTodos() });
});

app.post('/api/todos', async (req, res) => {
  const title = cleanText(req.body?.title, 180);
  const category = cleanText(req.body?.category || 'General', 32) || 'General';
  if (!title) {
    return res.status(400).json({ error: 'Task title is required.' });
  }
  const todo = await db.createTodo({ title, category });
  return res.status(201).json({ todo });
});

app.delete('/api/todos/completed', async (req, res) => {
  const deleted = await db.clearCompletedTodos();
  const todos = await db.listTodos();
  res.json({ deleted, todos });
});

app.patch('/api/todos/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid task ID.' });

  const patch = {};
  if (req.body?.title !== undefined) {
    const title = cleanText(req.body.title, 180);
    if (!title) return res.status(400).json({ error: 'Task title cannot be empty.' });
    patch.title = title;
  }
  if (req.body?.category !== undefined) {
    patch.category = cleanText(req.body.category, 32) || 'General';
  }
  if (req.body?.done !== undefined) {
    patch.done = Boolean(req.body.done);
  }

  const todo = await db.updateTodo(id, patch);
  if (!todo) return res.status(404).json({ error: 'Task not found.' });
  return res.json({ todo });
});

app.delete('/api/todos/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid task ID.' });
  const ok = await db.deleteTodo(id);
  if (!ok) return res.status(404).json({ error: 'Task not found.' });
  return res.json({ deleted: true, id });
});

// --- Study Logs (Public Read) ---
app.get('/api/study-logs', async (req, res) => {
  const limit = Number(req.query.limit) || 15;
  const [summary, logs] = await Promise.all([
    db.getStudySummary(),
    db.listStudyLogs(limit),
  ]);
  res.json({ summary, logs });
});


function escapeHtml(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendContactNotification(saved) {
  const apiKey = process.env.RESEND_API_KEY;
  const notifyEmail = process.env.NOTIFY_EMAIL;
  if (!apiKey || !notifyEmail) return { sent: false, skipped: true };

  const subject = `New portfolio message [${saved.refCode}] — ${saved.topic}`;
  const text = [
    `Reference: ${saved.refCode}`,
    `Name: ${saved.name}`,
    `Email: ${saved.email || '(not provided)'}`,
    `Topic: ${saved.topic}`,
    '',
    saved.message,
    '',
    'View in Admin Portal: https://aryanweb-rosy.vercel.app/admin',
  ].join('\n');

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
      <p style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#ff4d2a;font-weight:700;margin:0 0 8px;">New Contact Message • ${escapeHtml(saved.refCode)}</p>
      <h2 style="margin:0 0 16px;font-size:20px;color:#0b0b0d;">${escapeHtml(saved.topic)}</h2>
      <p style="margin:4px 0;font-size:14px;color:#111827;"><strong>From:</strong> ${escapeHtml(saved.name)}${saved.email ? ` (&lt;${escapeHtml(saved.email)}&gt;)` : ''}</p>
      <div style="margin:16px 0;padding:14px;background:#f5f3ee;border-radius:8px;font-size:14px;line-height:1.6;color:#111827;white-space:pre-wrap;">${escapeHtml(saved.message)}</div>
      <a href="https://aryanweb-rosy.vercel.app/admin" style="display:inline-block;padding:10px 16px;background:#0b0b0d;color:#f5f3ee;text-decoration:none;border-radius:999px;font-size:13px;font-weight:600;">Open Admin Portal</a>
    </div>
  `;

  const payload = {
    from: 'aryanWeb Portfolio <onboarding@resend.dev>',
    to: [notifyEmail],
    subject,
    text,
    html,
  };
  if (saved.email) payload.reply_to = saved.email;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.error('[notify] Resend API error:', resp.status, errText);
      return { sent: false };
    }
    return { sent: true };
  } catch (err) {
    console.error('[notify] Resend request failed:', err && err.message ? err.message : err);
    return { sent: false };
  }
}

// --- Contact Form Messages (Public Submit) ---
app.post('/api/messages', contactLimiter, async (req, res) => {
  // Honeypot anti-spam trap: silently accept if filled
  if (req.body?.website) {
    return res.status(201).json({
      ok: true,
      refCode: 'MSG-RECEIVED',
      message: 'Thanks! Your message has been received.',
    });
  }

  const name = cleanText(req.body?.name, 100);
  const email = cleanText(req.body?.email, 160);
  const allowedTopics = new Set([
    'Web Development Project',
    'AI Engineering Collaboration',
    'Internship / Opportunity',
    'Just Saying Hi',
  ]);
  const rawTopic = cleanText(req.body?.topic, 80);
  const topic = allowedTopics.has(rawTopic) ? rawTopic : rawTopic || 'General Inquiry';
  const message = cleanText(req.body?.message, 2500);

  if (name.length < 2) {
    return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (message.length < 5) {
    return res.status(400).json({ error: 'Please write a short message (at least 5 characters).' });
  }

  const saved = await db.createMessage({
    name,
    email,
    topic,
    message,
    ipHash: auth.hashIp(req.ip || req.socket.remoteAddress),
  });

  await sendContactNotification(saved);

  return res.status(201).json({
    ok: true,
    refCode: saved.refCode,
    createdAt: saved.createdAt,
    message: 'Your message has been saved to Aryan’s inbox!',
  });
});

// ============================================================
// ADMIN AUTH & MANAGEMENT API
// ============================================================

app.post('/api/admin/login', loginLimiter, (req, res) => {
  if (!auth.config.adminConfigured) {
    return res.status(503).json({
      error: 'ADMIN_KEY is not configured yet. Set ADMIN_KEY in your Vercel Project Environment Variables and redeploy.',
    });
  }
  const key = typeof req.body?.key === 'string' ? req.body.key.trim() : '';
  if (!auth.verifyAdminKey(key)) {
    return res.status(401).json({ error: 'Invalid admin key.' });
  }
  const token = auth.createSessionToken();
  auth.setSessionCookie(res, token, req);
  return res.json({ ok: true, authenticated: true });
});

app.post('/api/admin/logout', (req, res) => {
  auth.clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/admin/me', (req, res) => {
  const token = auth.extractToken(req);
  const payload = auth.verifySessionToken(token);
  res.json({ authenticated: Boolean(payload) });
});

app.get('/api/admin/overview', auth.requireAdmin, async (req, res) => {
  res.json({ overview: await db.getAdminOverview() });
});

// Admin Messages
app.get('/api/admin/messages', auth.requireAdmin, async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  res.json({ messages: await db.listMessages(status) });
});

app.patch('/api/admin/messages/:id', auth.requireAdmin, async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid message ID.' });
  const status = cleanText(req.body?.status, 20);
  const updated = await db.updateMessageStatus(id, status);
  if (!updated) return res.status(404).json({ error: 'Message not found or invalid status.' });
  return res.json({ message: updated });
});

app.delete('/api/admin/messages/:id', auth.requireAdmin, async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid message ID.' });
  const ok = await db.deleteMessage(id);
  if (!ok) return res.status(404).json({ error: 'Message not found.' });
  return res.json({ deleted: true, id });
});

// Admin Projects
app.get('/api/admin/projects', auth.requireAdmin, async (req, res) => {
  res.json({ projects: await db.listProjects() });
});

app.post('/api/admin/projects', auth.requireAdmin, async (req, res) => {
  const discipline = cleanText(req.body?.discipline, 20);
  if (!['web', 'ai', 'electronics'].includes(discipline)) {
    return res.status(400).json({ error: 'Discipline must be web, ai, or electronics.' });
  }
  const title = cleanText(req.body?.title, 100);
  const description = cleanText(req.body?.description, 800);
  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required.' });
  }
  const project = await db.createProject({
    discipline,
    title,
    subtitle: cleanText(req.body?.subtitle, 100),
    description,
    tags: parseTags(req.body?.tags),
    url: sanitizeUrl(req.body?.url),
    repoUrl: sanitizeUrl(req.body?.repoUrl),
    badge: cleanText(req.body?.badge, 28).toUpperCase(),
    sortOrder: Number.isFinite(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : 10,
  });
  return res.status(201).json({ project });
});

app.patch('/api/admin/projects/:id', auth.requireAdmin, async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid project ID.' });

  const patch = {};
  if (req.body?.discipline !== undefined) {
    const d = cleanText(req.body.discipline, 20);
    if (!['web', 'ai', 'electronics'].includes(d)) {
      return res.status(400).json({ error: 'Invalid discipline.' });
    }
    patch.discipline = d;
  }
  if (req.body?.title !== undefined) {
    const title = cleanText(req.body.title, 100);
    if (!title) return res.status(400).json({ error: 'Title cannot be empty.' });
    patch.title = title;
  }
  if (req.body?.subtitle !== undefined) patch.subtitle = cleanText(req.body.subtitle, 100);
  if (req.body?.description !== undefined) {
    const description = cleanText(req.body.description, 800);
    if (!description) return res.status(400).json({ error: 'Description cannot be empty.' });
    patch.description = description;
  }
  if (req.body?.tags !== undefined) patch.tags = parseTags(req.body.tags);
  if (req.body?.url !== undefined) patch.url = sanitizeUrl(req.body.url);
  if (req.body?.repoUrl !== undefined) patch.repoUrl = sanitizeUrl(req.body.repoUrl);
  if (req.body?.badge !== undefined) patch.badge = cleanText(req.body.badge, 28).toUpperCase();
  if (req.body?.sortOrder !== undefined) patch.sortOrder = Number(req.body.sortOrder);

  const project = await db.updateProject(id, patch);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  return res.json({ project });
});

app.delete('/api/admin/projects/:id', auth.requireAdmin, async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid project ID.' });
  const ok = await db.deleteProject(id);
  if (!ok) return res.status(404).json({ error: 'Project not found.' });
  return res.json({ deleted: true, id });
});

// Admin Roadmap
app.get('/api/admin/roadmap', auth.requireAdmin, async (req, res) => {
  res.json({ roadmap: await db.listRoadmapPhases() });
});

app.patch('/api/admin/roadmap/:id', auth.requireAdmin, async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid phase ID.' });

  const patch = {};
  if (req.body?.status !== undefined) {
    patch.status = cleanText(req.body.status, 24).toUpperCase();
  }
  if (req.body?.title !== undefined) {
    patch.title = cleanText(req.body.title, 100);
  }
  if (req.body?.description !== undefined) {
    patch.description = cleanText(req.body.description, 400);
  }
  if (req.body?.progress !== undefined) {
    patch.progress = Number(req.body.progress);
  }

  const phase = await db.updateRoadmapPhase(id, patch);
  if (!phase) return res.status(404).json({ error: 'Roadmap phase not found.' });
  return res.json({ phase });
});

// Admin Study Logs
app.post('/api/admin/study-logs', auth.requireAdmin, async (req, res) => {
  const topic = cleanText(req.body?.topic, 140);
  const notes = cleanText(req.body?.notes, 500);
  const minutes = Number(req.body?.minutes);
  if (!topic) return res.status(400).json({ error: 'Study topic is required.' });
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 720) {
    return res.status(400).json({ error: 'Minutes must be between 1 and 720.' });
  }
  const log = await db.createStudyLog({ minutes, topic, notes });
  const summary = await db.getStudySummary();
  return res.status(201).json({ log, summary });
});

app.delete('/api/admin/study-logs/:id', auth.requireAdmin, async (req, res) => {
  const id = parsePositiveId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid study log ID.' });
  const ok = await db.deleteStudyLog(id);
  if (!ok) return res.status(404).json({ error: 'Study log not found.' });
  const summary = await db.getStudySummary();
  return res.json({ deleted: true, id, summary });
});

// Unknown API routes -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// ============================================================
// STATIC PAGES
// ============================================================

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').sendFile(path.join(PUBLIC_DIR, 'robots.txt'));
});

app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').sendFile(path.join(PUBLIC_DIR, 'sitemap.xml'));
});

app.get('/styles.css', (req, res) => {
  res.type('text/css').sendFile(path.join(PUBLIC_DIR, 'styles.css'));
});

app.get('/admin.css', (req, res) => {
  res.type('text/css').sendFile(path.join(PUBLIC_DIR, 'admin.css'));
});

app.get('/app.js', (req, res) => {
  res.type('application/javascript').sendFile(path.join(PUBLIC_DIR, 'app.js'));
});

app.get('/admin.js', (req, res) => {
  res.type('application/javascript').sendFile(path.join(PUBLIC_DIR, 'admin.js'));
});

app.get('/favicon.svg', (req, res) => {
  res.type('image/svg+xml').sendFile(path.join(PUBLIC_DIR, 'favicon.svg'));
});

app.get('/apple-touch-icon.png', (req, res) => {
  res.type('image/png').sendFile(path.join(PUBLIC_DIR, 'apple-touch-icon.png'));
});

app.get('/site.webmanifest', (req, res) => {
  res.type('application/manifest+json').sendFile(path.join(PUBLIC_DIR, 'site.webmanifest'));
});

app.use('/assets', express.static(path.join(PUBLIC_DIR, 'assets')));

app.get(['/admin', '/admin/', '/admin.html'], (req, res) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
});

app.get(['/', '/index.html'], (req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(ROOT_DIR, 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('[server error]', err && err.message ? err.message : err);
  if (req.path.startsWith('/api/')) {
    return res.status(err.status || 500).json({
      error: err.type === 'entity.parse.failed' ? 'Invalid JSON payload.' : 'Internal server error.',
    });
  }
  return res.status(500).send('Internal server error.');
});

if (require.main === module && !auth.IS_SERVERLESS) {
  const listenArgs = auth.config.host
    ? [auth.config.port, auth.config.host]
    : [auth.config.port];

  const server = app.listen(...listenArgs, () => {
    const url = `http://localhost:${auth.config.port}`;
    console.log('');
    console.log('=====================================================');
    console.log('  Aryan Shukla — Full-Stack Portfolio Server LIVE');
    console.log('=====================================================');
    console.log(`  Portfolio URL : ${url}`);
    console.log(`  Admin Portal  : ${url}/admin`);
    console.log(`  API Health    : ${url}/api/health`);
    console.log(`  Storage       : ${db.storageEngine} (${db.DB_PATH})`);
    if (auth.config.generatedAdminKey) {
      console.log('');
      console.log('  [Generated local Admin Key saved to .env]');
      console.log(`  ADMIN_KEY     : ${auth.config.adminKey}`);
    } else {
      console.log('  Admin Key     : Loaded from environment / .env');
    }
    console.log('=====================================================');
    console.log('');
  });

  function shutdown(signal) {
    console.log(`\nReceived ${signal}, shutting down gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = app;