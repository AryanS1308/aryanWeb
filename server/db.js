const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const IS_SERVERLESS = Boolean(
  process.env.VERCEL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.NOW_REGION ||
    process.env.NETLIFY
);

const DATA_DIR =
  process.env.DATA_DIR ||
  (IS_SERVERLESS
    ? path.join(os.tmpdir(), 'aryan-portfolio-data')
    : path.join(__dirname, '..', 'data'));

const DB_PATH = path.join(DATA_DIR, 'portfolio.db');
const JSON_PATH = path.join(DATA_DIR, 'portfolio-data.json');

function nowIso() {
  return new Date().toISOString();
}

function buildSeedState() {
  const ts = nowIso();
  return {
    stats: { views: 0, endorsements: 0 },
    todos: [
      { id: 1, title: 'Complete Day 2 Python lists & loops lesson', category: 'AI & Python', done: false, createdAt: ts, updatedAt: ts },
      { id: 2, title: 'Push updated To-Do UI to GitHub (@AryanS1308)', category: 'Web Dev', done: true, createdAt: ts, updatedAt: ts },
      { id: 3, title: 'Coordinate Aarogya Club campus session', category: 'Leadership', done: false, createdAt: ts, updatedAt: ts },
    ],
    messages: [],
    projects: [
      {
        id: 1,
        discipline: 'web',
        title: 'aryanWeb — Full-Stack Portfolio',
        subtitle: 'Express 5 • SQLite • Admin Portal',
        description: 'Cream & obsidian interactive portfolio featuring a 3D spiral flip-card, swinging discipline doors, live contact inbox, study tracker, and a protected Admin Portal deployed on Vercel.',
        tags: ['Express 5', 'SQLite', 'Tailwind', 'Vercel'],
        url: '#home',
        repoUrl: 'https://github.com/AryanS1308/aryanWeb',
        badge: 'LIVE BUILD',
        sortOrder: 1,
        createdAt: ts,
      },
      {
        id: 2,
        discipline: 'web',
        title: 'Full-Stack To-Do Web App',
        subtitle: 'Express • SQLite • Modern DOM',
        description: 'Interactive task manager upgraded from pure client-side JS to a persistent REST API backed by SQLite, supporting filters, categories, and instant CRUD.',
        tags: ['Node.js', 'Express', 'SQLite', 'REST API'],
        url: '#showcase',
        repoUrl: 'https://github.com/AryanS1308/aryanWeb',
        badge: 'FULL-STACK',
        sortOrder: 2,
        createdAt: ts,
      },
      {
        id: 3,
        discipline: 'ai',
        title: 'Daily AI Engineering Curriculum',
        subtitle: '30-Min Structured Track',
        description: 'Systematic hands-on journey from Python fundamentals and structured prompts to LLM APIs, retrieval-augmented generation (RAG), evaluations, and tool-using agents.',
        tags: ['Python', 'LLMs', 'RAG', 'Agents'],
        url: '',
        repoUrl: 'https://github.com/AryanS1308',
        badge: 'ACTIVE TRACK',
        sortOrder: 1,
        createdAt: ts,
      },
      {
        id: 4,
        discipline: 'electronics',
        title: 'Analog, Digital & Control',
        subtitle: 'CORE ENGINEERING',
        description: 'Hands-on coursework in circuit analysis, sensors & elastic/optical transducers, BJTs, JFETs, MOSFETs, 555 timers, scaling amplifiers, multiplexers, and digital logic.',
        tags: ['Sensors', 'Transducers', 'Analog Circuits', 'Digital Logic'],
        url: '',
        repoUrl: '',
        badge: 'CORE ENGINEERING',
        sortOrder: 1,
        createdAt: ts,
      },
      {
        id: 5,
        discipline: 'electronics',
        title: 'Aarogya Club Lead',
        subtitle: 'LEADERSHIP',
        description: 'Serving as Management Lead for the Aarogya Club at NIT Jalandhar — coordinating campus wellness initiatives, team logistics, and student events.',
        tags: ['Management', 'Events', 'NIT Jalandhar'],
        url: '',
        repoUrl: '',
        badge: 'LEADERSHIP',
        sortOrder: 2,
        createdAt: ts,
      },
      {
        id: 6,
        discipline: 'electronics',
        title: 'Badminton & Film',
        subtitle: 'BEYOND CODE',
        description: 'Active member of the NIT Jalandhar badminton program and the Photography & Movie Club — sharpening focus on court and framing behind the lens.',
        tags: ['Badminton', 'Photography', 'Filmmaking'],
        url: '',
        repoUrl: '',
        badge: 'BEYOND CODE',
        sortOrder: 3,
        createdAt: ts,
      },
    ],
    roadmap: [
      {
        id: 1,
        phaseCode: 'PHASE 01',
        status: 'ACTIVE',
        title: 'Python & LLM Foundations',
        description: 'Variables, dictionaries for structured prompts, lists, loops, and foundational LLM mental models.',
        progress: 35,
        sortOrder: 1,
        updatedAt: ts,
      },
      {
        id: 2,
        phaseCode: 'PHASE 02',
        status: 'NEXT',
        title: 'API Integrations & Structured Outputs',
        description: 'Calling model APIs cleanly, JSON schemas, and connecting Python scripts to web interfaces.',
        progress: 10,
        sortOrder: 2,
        updatedAt: ts,
      },
      {
        id: 3,
        phaseCode: 'PHASE 03',
        status: 'CORE',
        title: 'RAG & Retrieval Pipelines',
        description: 'Embeddings, chunking strategies, grounded retrieval, and automated evaluation loops.',
        progress: 0,
        sortOrder: 3,
        updatedAt: ts,
      },
      {
        id: 4,
        phaseCode: 'PHASE 04',
        status: 'BUILD',
        title: 'Agentic Workflows & Automation',
        description: 'Tool-using autonomous agents, end-to-end automation pipelines, and full-stack AI apps.',
        progress: 0,
        sortOrder: 4,
        updatedAt: ts,
      },
    ],
    studyLogs: [
      {
        id: 1,
        minutes: 30,
        topic: 'Day 1: Python variables, dicts & LLM basics',
        notes: 'Structured prompt templates using Python dictionaries and reviewed token mental models.',
        loggedAt: ts,
      },
    ],
    counters: { todo: 4, message: 1, project: 7, studyLog: 2 },
  };
}

function computeStudySummary(logs) {
  const totalMinutes = logs.reduce((acc, r) => acc + (Number(r.minutes) || 0), 0);
  const sessions = logs.length;

  const daySet = new Set();
  for (const r of logs) {
    const val = r.loggedAt || r.logged_at;
    try {
      const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(val));
      daySet.add(dayKey);
    } catch {
      daySet.add(String(val || '').slice(0, 10));
    }
  }

  let streakDays = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i++) {
    const key = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(cursor);
    if (daySet.has(key)) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return { totalMinutes, sessions, streakDays, activeDays: daySet.size };
}

function ensureDataDir() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    return true;
  } catch (err) {
    console.warn('[db] Data dir not writable:', DATA_DIR, err.message);
    return false;
  }
}

// ------------------------------------------------------------
// SQLite Store Adapter (Node.js 22+ built-in node:sqlite)
// ------------------------------------------------------------
function createSqliteStore() {
  if (process.env.FORCE_JSON_STORE === '1') return null;
  if (!ensureDataDir()) return null;

  let DatabaseSync;
  try {
    ({ DatabaseSync } = require('node:sqlite'));
  } catch {
    return null;
  }

  let db;
  try {
    db = new DatabaseSync(DB_PATH);
    db.exec(IS_SERVERLESS ? 'PRAGMA journal_mode = DELETE;' : 'PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
  } catch (err) {
    console.warn('[db] SQLite unavailable, falling back to JSON store:', err.message);
    return null;
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS stats (
      key TEXT PRIMARY KEY,
      value INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      done INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ref_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      email TEXT,
      topic TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      ip_hash TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      discipline TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT,
      description TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      url TEXT,
      repo_url TEXT,
      badge TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS roadmap_phases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phase_code TEXT NOT NULL,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS study_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      minutes INTEGER NOT NULL,
      topic TEXT NOT NULL,
      notes TEXT,
      logged_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_status ON messages(status);
    CREATE INDEX IF NOT EXISTS idx_projects_discipline ON projects(discipline, sort_order);
    CREATE INDEX IF NOT EXISTS idx_todos_done ON todos(done, id DESC);
  `);

  const seed = buildSeedState();
  const ts = nowIso();
  const insertStat = db.prepare('INSERT OR IGNORE INTO stats (key, value, updated_at) VALUES (?, ?, ?)');
  insertStat.run('views', 0, ts);
  insertStat.run('endorsements', 0, ts);

  if (db.prepare('SELECT COUNT(*) AS c FROM todos').get().c === 0) {
    const ins = db.prepare('INSERT INTO todos (title, category, done, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
    for (const t of seed.todos) ins.run(t.title, t.category, t.done ? 1 : 0, t.createdAt, t.updatedAt);
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM projects').get().c === 0) {
    const ins = db.prepare('INSERT INTO projects (discipline, title, subtitle, description, tags_json, url, repo_url, badge, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of seed.projects) ins.run(p.discipline, p.title, p.subtitle, p.description, JSON.stringify(p.tags), p.url, p.repoUrl, p.badge, p.sortOrder, p.createdAt);
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM roadmap_phases').get().c === 0) {
    const ins = db.prepare('INSERT INTO roadmap_phases (phase_code, status, title, description, progress, sort_order, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const ph of seed.roadmap) ins.run(ph.phaseCode, ph.status, ph.title, ph.description, ph.progress, ph.sortOrder, ph.updatedAt);
  }
  if (db.prepare('SELECT COUNT(*) AS c FROM study_logs').get().c === 0) {
    const ins = db.prepare('INSERT INTO study_logs (minutes, topic, notes, logged_at) VALUES (?, ?, ?, ?)');
    for (const l of seed.studyLogs) ins.run(l.minutes, l.topic, l.notes, l.loggedAt);
  }

  const mapTodo = (r) => ({ id: r.id, title: r.title, category: r.category, done: Boolean(r.done), createdAt: r.created_at, updatedAt: r.updated_at });
  const mapMessage = (r) => ({ id: r.id, refCode: r.ref_code, name: r.name, email: r.email || '', topic: r.topic, message: r.message, status: r.status, createdAt: r.created_at });
  const mapProject = (r) => {
    let tags = [];
    try { tags = JSON.parse(r.tags_json || '[]'); if (!Array.isArray(tags)) tags = []; } catch { tags = []; }
    return { id: r.id, discipline: r.discipline, title: r.title, subtitle: r.subtitle || '', description: r.description, tags, url: r.url || '', repoUrl: r.repo_url || '', badge: r.badge || '', sortOrder: r.sort_order, createdAt: r.created_at };
  };
  const mapPhase = (r) => ({ id: r.id, phaseCode: r.phase_code, status: r.status, title: r.title, description: r.description, progress: Number(r.progress) || 0, sortOrder: r.sort_order, updatedAt: r.updated_at });
  const mapLog = (r) => ({ id: r.id, minutes: Number(r.minutes) || 0, topic: r.topic, notes: r.notes || '', loggedAt: r.logged_at });

  const getStats = () => {
    const rows = db.prepare('SELECT key, value FROM stats').all();
    const map = { views: 0, endorsements: 0 };
    for (const r of rows) map[r.key] = Number(r.value) || 0;
    return map;
  };
  const getStudySummary = () => computeStudySummary(db.prepare('SELECT minutes, logged_at FROM study_logs ORDER BY logged_at DESC').all());

  return {
    storageEngine: IS_SERVERLESS ? 'sqlite-tmp' : 'sqlite',
    storagePath: DB_PATH,
    getStats,
    incrementStat(key) {
      if (key !== 'views' && key !== 'endorsements') throw new Error('Invalid stat key');
      db.prepare('INSERT INTO stats (key, value, updated_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET value = value + 1, updated_at = excluded.updated_at').run(key, nowIso());
      return db.prepare('SELECT value FROM stats WHERE key = ?').get(key).value;
    },
    listTodos: () => db.prepare('SELECT * FROM todos ORDER BY done ASC, id DESC').all().map(mapTodo),
    createTodo({ title, category }) {
      const t = nowIso();
      const cat = (category || 'General').trim().slice(0, 32) || 'General';
      const res = db.prepare('INSERT INTO todos (title, category, done, created_at, updated_at) VALUES (?, ?, 0, ?, ?)').run(title, cat, t, t);
      return mapTodo(db.prepare('SELECT * FROM todos WHERE id = ?').get(res.lastInsertRowid));
    },
    updateTodo(id, patch) {
      const cur = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
      if (!cur) return null;
      db.prepare('UPDATE todos SET title = ?, category = ?, done = ?, updated_at = ? WHERE id = ?').run(
        patch.title !== undefined ? patch.title : cur.title,
        patch.category !== undefined ? patch.category : cur.category,
        patch.done !== undefined ? (patch.done ? 1 : 0) : cur.done,
        nowIso(),
        id
      );
      return mapTodo(db.prepare('SELECT * FROM todos WHERE id = ?').get(id));
    },
    deleteTodo: (id) => db.prepare('DELETE FROM todos WHERE id = ?').run(id).changes > 0,
    clearCompletedTodos: () => db.prepare('DELETE FROM todos WHERE done = 1').run().changes,
    createMessage({ name, email, topic, message, ipHash }) {
      const refCode = 'MSG-' + crypto.randomBytes(3).toString('hex').toUpperCase();
      const res = db.prepare("INSERT INTO messages (ref_code, name, email, topic, message, status, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, 'new', ?, ?)").run(refCode, name, email || null, topic, message, ipHash || null, nowIso());
      return mapMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(res.lastInsertRowid));
    },
    listMessages: (status) => {
      if (status && ['new', 'read', 'archived'].includes(status)) {
        return db.prepare('SELECT * FROM messages WHERE status = ? ORDER BY id DESC').all(status).map(mapMessage);
      }
      return db.prepare('SELECT * FROM messages ORDER BY id DESC').all().map(mapMessage);
    },
    updateMessageStatus(id, status) {
      if (!['new', 'read', 'archived'].includes(status)) return null;
      if (db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(status, id).changes === 0) return null;
      return mapMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(id));
    },
    deleteMessage: (id) => db.prepare('DELETE FROM messages WHERE id = ?').run(id).changes > 0,
    listProjects(discipline) {
      if (discipline && ['web', 'ai', 'electronics'].includes(discipline)) {
        return db.prepare('SELECT * FROM projects WHERE discipline = ? ORDER BY sort_order ASC, id DESC').all(discipline).map(mapProject);
      }
      return db.prepare('SELECT * FROM projects ORDER BY discipline ASC, sort_order ASC, id DESC').all().map(mapProject);
    },
    createProject(data) {
      const res = db.prepare('INSERT INTO projects (discipline, title, subtitle, description, tags_json, url, repo_url, badge, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        data.discipline,
        data.title,
        data.subtitle || '',
        data.description,
        JSON.stringify(Array.isArray(data.tags) ? data.tags.slice(0, 8) : []),
        data.url || '',
        data.repoUrl || '',
        data.badge || '',
        Number.isFinite(data.sortOrder) ? data.sortOrder : 10,
        nowIso()
      );
      return mapProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(res.lastInsertRowid));
    },
    updateProject(id, patch) {
      const cur = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
      if (!cur) return null;
      db.prepare('UPDATE projects SET discipline = ?, title = ?, subtitle = ?, description = ?, tags_json = ?, url = ?, repo_url = ?, badge = ?, sort_order = ? WHERE id = ?').run(
        patch.discipline !== undefined ? patch.discipline : cur.discipline,
        patch.title !== undefined ? patch.title : cur.title,
        patch.subtitle !== undefined ? patch.subtitle : cur.subtitle,
        patch.description !== undefined ? patch.description : cur.description,
        patch.tags !== undefined ? JSON.stringify(Array.isArray(patch.tags) ? patch.tags.slice(0, 8) : []) : cur.tags_json,
        patch.url !== undefined ? patch.url : cur.url,
        patch.repoUrl !== undefined ? patch.repoUrl : cur.repo_url,
        patch.badge !== undefined ? patch.badge : cur.badge,
        patch.sortOrder !== undefined && Number.isFinite(Number(patch.sortOrder)) ? Number(patch.sortOrder) : cur.sort_order,
        id
      );
      return mapProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
    },
    deleteProject: (id) => db.prepare('DELETE FROM projects WHERE id = ?').run(id).changes > 0,
    listRoadmapPhases: () => db.prepare('SELECT * FROM roadmap_phases ORDER BY sort_order ASC, id ASC').all().map(mapPhase),
    updateRoadmapPhase(id, patch) {
      const cur = db.prepare('SELECT * FROM roadmap_phases WHERE id = ?').get(id);
      if (!cur) return null;
      db.prepare('UPDATE roadmap_phases SET status = ?, title = ?, description = ?, progress = ?, updated_at = ? WHERE id = ?').run(
        patch.status !== undefined ? patch.status : cur.status,
        patch.title !== undefined ? patch.title : cur.title,
        patch.description !== undefined ? patch.description : cur.description,
        patch.progress !== undefined ? Math.max(0, Math.min(100, Math.round(Number(patch.progress) || 0))) : cur.progress,
        nowIso(),
        id
      );
      return mapPhase(db.prepare('SELECT * FROM roadmap_phases WHERE id = ?').get(id));
    },
    listStudyLogs(limit = 20) {
      const safe = Math.max(1, Math.min(100, Number(limit) || 20));
      return db.prepare('SELECT * FROM study_logs ORDER BY logged_at DESC, id DESC LIMIT ?').all(safe).map(mapLog);
    },
    createStudyLog({ minutes, topic, notes, loggedAt }) {
      const safeMins = Math.max(1, Math.min(720, Math.round(Number(minutes) || 30)));
      const res = db.prepare('INSERT INTO study_logs (minutes, topic, notes, logged_at) VALUES (?, ?, ?, ?)').run(safeMins, topic, notes || '', loggedAt || nowIso());
      return mapLog(db.prepare('SELECT * FROM study_logs WHERE id = ?').get(res.lastInsertRowid));
    },
    deleteStudyLog: (id) => db.prepare('DELETE FROM study_logs WHERE id = ?').run(id).changes > 0,
    getStudySummary,
    getAdminOverview() {
      const stats = getStats();
      const msgRows = db.prepare('SELECT status, COUNT(*) AS c FROM messages GROUP BY status').all();
      const messages = { total: 0, new: 0, read: 0, archived: 0 };
      for (const r of msgRows) { messages[r.status] = Number(r.c); messages.total += Number(r.c); }
      const todoRow = db.prepare('SELECT COUNT(*) AS total, SUM(CASE WHEN done = 0 THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN done = 1 THEN 1 ELSE 0 END) AS completed FROM todos').get();
      return {
        views: stats.views,
        endorsements: stats.endorsements,
        messages,
        todos: { total: Number(todoRow.total) || 0, active: Number(todoRow.active) || 0, completed: Number(todoRow.completed) || 0 },
        projects: Number(db.prepare('SELECT COUNT(*) AS c FROM projects').get().c) || 0,
        study: getStudySummary(),
      };
    },
  };
}

// ------------------------------------------------------------
// Pure-JS JSON / In-Memory Fallback Store (Zero native deps)
// ------------------------------------------------------------
function createJsonStore() {
  let fileWritable = ensureDataDir();
  let state = null;

  if (fileWritable && fs.existsSync(JSON_PATH)) {
    try {
      state = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
    } catch {
      state = null;
    }
  }
  if (!state) state = buildSeedState();

  function persist() {
    if (!fileWritable) return;
    try {
      fs.writeFileSync(JSON_PATH, JSON.stringify(state, null, 2), 'utf8');
    } catch {
      fileWritable = false;
    }
  }

  persist();

  const sortTodos = () => [...state.todos].sort((a, b) => Number(a.done) - Number(b.done) || b.id - a.id);
  const sortProjects = (list) => [...list].sort((a, b) => a.discipline.localeCompare(b.discipline) || a.sortOrder - b.sortOrder || b.id - a.id);

  return {
    storageEngine: fileWritable ? (IS_SERVERLESS ? 'json-tmp' : 'json-file') : 'memory',
    storagePath: fileWritable ? JSON_PATH : 'in-memory',
    getStats: () => ({ views: Number(state.stats.views) || 0, endorsements: Number(state.stats.endorsements) || 0 }),
    incrementStat(key) {
      if (key !== 'views' && key !== 'endorsements') throw new Error('Invalid stat key');
      state.stats[key] = (Number(state.stats[key]) || 0) + 1;
      persist();
      return state.stats[key];
    },
    listTodos: sortTodos,
    createTodo({ title, category }) {
      const t = nowIso();
      const todo = { id: state.counters.todo++, title, category: (category || 'General').trim().slice(0, 32) || 'General', done: false, createdAt: t, updatedAt: t };
      state.todos.unshift(todo);
      persist();
      return { ...todo };
    },
    updateTodo(id, patch) {
      const todo = state.todos.find((t) => t.id === id);
      if (!todo) return null;
      if (patch.title !== undefined) todo.title = patch.title;
      if (patch.category !== undefined) todo.category = patch.category;
      if (patch.done !== undefined) todo.done = Boolean(patch.done);
      todo.updatedAt = nowIso();
      persist();
      return { ...todo };
    },
    deleteTodo(id) {
      const before = state.todos.length;
      state.todos = state.todos.filter((t) => t.id !== id);
      if (state.todos.length !== before) { persist(); return true; }
      return false;
    },
    clearCompletedTodos() {
      const before = state.todos.length;
      state.todos = state.todos.filter((t) => !t.done);
      const removed = before - state.todos.length;
      if (removed > 0) persist();
      return removed;
    },
    createMessage({ name, email, topic, message }) {
      const msg = { id: state.counters.message++, refCode: 'MSG-' + crypto.randomBytes(3).toString('hex').toUpperCase(), name, email: email || '', topic, message, status: 'new', createdAt: nowIso() };
      state.messages.unshift(msg);
      persist();
      return { ...msg };
    },
    listMessages(status) {
      const list = status && ['new', 'read', 'archived'].includes(status) ? state.messages.filter((m) => m.status === status) : state.messages;
      return [...list].sort((a, b) => b.id - a.id);
    },
    updateMessageStatus(id, status) {
      if (!['new', 'read', 'archived'].includes(status)) return null;
      const msg = state.messages.find((m) => m.id === id);
      if (!msg) return null;
      msg.status = status;
      persist();
      return { ...msg };
    },
    deleteMessage(id) {
      const before = state.messages.length;
      state.messages = state.messages.filter((m) => m.id !== id);
      if (state.messages.length !== before) { persist(); return true; }
      return false;
    },
    listProjects(discipline) {
      const list = discipline && ['web', 'ai', 'electronics'].includes(discipline) ? state.projects.filter((p) => p.discipline === discipline) : state.projects;
      return sortProjects(list);
    },
    createProject(data) {
      const project = {
        id: state.counters.project++,
        discipline: data.discipline,
        title: data.title,
        subtitle: data.subtitle || '',
        description: data.description,
        tags: Array.isArray(data.tags) ? data.tags.slice(0, 8) : [],
        url: data.url || '',
        repoUrl: data.repoUrl || '',
        badge: data.badge || '',
        sortOrder: Number.isFinite(data.sortOrder) ? data.sortOrder : 10,
        createdAt: nowIso(),
      };
      state.projects.push(project);
      persist();
      return { ...project };
    },
    updateProject(id, patch) {
      const p = state.projects.find((x) => x.id === id);
      if (!p) return null;
      if (patch.discipline !== undefined) p.discipline = patch.discipline;
      if (patch.title !== undefined) p.title = patch.title;
      if (patch.subtitle !== undefined) p.subtitle = patch.subtitle;
      if (patch.description !== undefined) p.description = patch.description;
      if (patch.tags !== undefined) p.tags = Array.isArray(patch.tags) ? patch.tags.slice(0, 8) : [];
      if (patch.url !== undefined) p.url = patch.url;
      if (patch.repoUrl !== undefined) p.repoUrl = patch.repoUrl;
      if (patch.badge !== undefined) p.badge = patch.badge;
      if (patch.sortOrder !== undefined && Number.isFinite(Number(patch.sortOrder))) p.sortOrder = Number(patch.sortOrder);
      persist();
      return { ...p };
    },
    deleteProject(id) {
      const before = state.projects.length;
      state.projects = state.projects.filter((p) => p.id !== id);
      if (state.projects.length !== before) { persist(); return true; }
      return false;
    },
    listRoadmapPhases: () => [...state.roadmap].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
    updateRoadmapPhase(id, patch) {
      const ph = state.roadmap.find((x) => x.id === id);
      if (!ph) return null;
      if (patch.status !== undefined) ph.status = patch.status;
      if (patch.title !== undefined) ph.title = patch.title;
      if (patch.description !== undefined) ph.description = patch.description;
      if (patch.progress !== undefined) ph.progress = Math.max(0, Math.min(100, Math.round(Number(patch.progress) || 0)));
      ph.updatedAt = nowIso();
      persist();
      return { ...ph };
    },
    listStudyLogs(limit = 20) {
      const safe = Math.max(1, Math.min(100, Number(limit) || 20));
      return [...state.studyLogs].sort((a, b) => b.loggedAt.localeCompare(a.loggedAt) || b.id - a.id).slice(0, safe);
    },
    createStudyLog({ minutes, topic, notes, loggedAt }) {
      const log = {
        id: state.counters.studyLog++,
        minutes: Math.max(1, Math.min(720, Math.round(Number(minutes) || 30))),
        topic,
        notes: notes || '',
        loggedAt: loggedAt || nowIso(),
      };
      state.studyLogs.unshift(log);
      persist();
      return { ...log };
    },
    deleteStudyLog(id) {
      const before = state.studyLogs.length;
      state.studyLogs = state.studyLogs.filter((l) => l.id !== id);
      if (state.studyLogs.length !== before) { persist(); return true; }
      return false;
    },
    getStudySummary: () => computeStudySummary(state.studyLogs),
    getAdminOverview() {
      const messages = { total: state.messages.length, new: 0, read: 0, archived: 0 };
      for (const m of state.messages) messages[m.status] = (messages[m.status] || 0) + 1;
      const active = state.todos.filter((t) => !t.done).length;
      return {
        views: Number(state.stats.views) || 0,
        endorsements: Number(state.stats.endorsements) || 0,
        messages,
        todos: { total: state.todos.length, active, completed: state.todos.length - active },
        projects: state.projects.length,
        study: computeStudySummary(state.studyLogs),
      };
    },
  };
}

const store = createSqliteStore() || createJsonStore();

module.exports = {
  ...store,
  DB_PATH: store.storagePath,
  IS_SERVERLESS,
};
