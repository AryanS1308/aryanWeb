const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'portfolio.db');

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function nowIso() {
  return new Date().toISOString();
}

function initSchema() {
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
}

function seedIfEmpty() {
  const ts = nowIso();

  // Seed stats
  const insertStat = db.prepare(
    'INSERT OR IGNORE INTO stats (key, value, updated_at) VALUES (?, ?, ?)'
  );
  insertStat.run('views', 0, ts);
  insertStat.run('endorsements', 0, ts);

  // Seed starter todos matching Aryan's existing showcase
  const todoCount = db.prepare('SELECT COUNT(*) AS c FROM todos').get().c;
  if (todoCount === 0) {
    const insertTodo = db.prepare(
      'INSERT INTO todos (title, category, done, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    );
    insertTodo.run('Complete Day 2 Python lists & loops lesson', 'AI & Python', 0, ts, ts);
    insertTodo.run('Push updated To-Do UI to GitHub (@AryanS1308)', 'Web Dev', 1, ts, ts);
    insertTodo.run('Coordinate Aarogya Club campus session', 'Leadership', 0, ts, ts);
  }

  // Seed portfolio projects
  const projectCount = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
  if (projectCount === 0) {
    const insertProject = db.prepare(`
      INSERT INTO projects (discipline, title, subtitle, description, tags_json, url, repo_url, badge, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertProject.run(
      'web',
      'Personal Portfolio (Blue Edition)',
      'HTML5 • CSS3 • Responsive JS',
      'Custom four-color blue theme (#1B365D -> #005A9C -> #60C1E5 -> #A0E0EF) paired with smooth motion, responsive layout, and direct LinkedIn integration.',
      JSON.stringify(['HTML5', 'CSS3', 'Responsive UI', 'Motion']),
      '',
      'https://github.com/AryanS1308',
      'LIVE THEME',
      1,
      ts
    );
    insertProject.run(
      'web',
      'Full-Stack To-Do Web App',
      'Express • SQLite • Modern DOM',
      'Interactive task manager upgraded from pure client-side JS to a persistent REST API backed by SQLite, supporting filters, categories, and instant CRUD.',
      JSON.stringify(['Node.js', 'Express', 'SQLite', 'REST API']),
      '#showcase',
      'https://github.com/AryanS1308',
      'FULL-STACK',
      2,
      ts
    );
    insertProject.run(
      'ai',
      'Daily AI Engineering Curriculum',
      '30-Min Structured Track',
      'Systematic hands-on journey from Python fundamentals and structured prompts to LLM APIs, retrieval-augmented generation (RAG), evaluations, and tool-using agents.',
      JSON.stringify(['Python', 'LLMs', 'RAG', 'Agents']),
      '',
      'https://github.com/AryanS1308',
      'ACTIVE TRACK',
      1,
      ts
    );
    insertProject.run(
      'electronics',
      'Analog, Digital & Control',
      'CORE ENGINEERING',
      'Hands-on coursework in circuit analysis, sensors & elastic/optical transducers, BJTs, JFETs, MOSFETs, 555 timers, scaling amplifiers, multiplexers, and digital logic.',
      JSON.stringify(['Sensors', 'Transducers', 'Analog Circuits', 'Digital Logic']),
      '',
      '',
      'CORE ENGINEERING',
      1,
      ts
    );
    insertProject.run(
      'electronics',
      'Aarogya Club Lead',
      'LEADERSHIP',
      'Serving as Management Lead for the Aarogya Club at NIT Jalandhar — coordinating campus wellness initiatives, team logistics, and student events.',
      JSON.stringify(['Management', 'Events', 'NIT Jalandhar']),
      '',
      '',
      'LEADERSHIP',
      2,
      ts
    );
    insertProject.run(
      'electronics',
      'Badminton & Film',
      'BEYOND CODE',
      'Active member of the NIT Jalandhar badminton program and the Photography & Movie Club — sharpening focus on court and framing behind the lens.',
      JSON.stringify(['Badminton', 'Photography', 'Filmmaking']),
      '',
      '',
      'BEYOND CODE',
      3,
      ts
    );
  }

  // Seed AI & Python roadmap phases
  const roadmapCount = db.prepare('SELECT COUNT(*) AS c FROM roadmap_phases').get().c;
  if (roadmapCount === 0) {
    const insertPhase = db.prepare(`
      INSERT INTO roadmap_phases (phase_code, status, title, description, progress, sort_order, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertPhase.run(
      'PHASE 01',
      'ACTIVE',
      'Python & LLM Foundations',
      'Variables, dictionaries for structured prompts, lists, loops, and foundational LLM mental models.',
      35,
      1,
      ts
    );
    insertPhase.run(
      'PHASE 02',
      'NEXT',
      'API Integrations & Structured Outputs',
      'Calling model APIs cleanly, JSON schemas, and connecting Python scripts to web interfaces.',
      10,
      2,
      ts
    );
    insertPhase.run(
      'PHASE 03',
      'CORE',
      'RAG & Retrieval Pipelines',
      'Embeddings, chunking strategies, grounded retrieval, and automated evaluation loops.',
      0,
      3,
      ts
    );
    insertPhase.run(
      'PHASE 04',
      'BUILD',
      'Agentic Workflows & Automation',
      'Tool-using autonomous agents, end-to-end automation pipelines, and full-stack AI apps.',
      0,
      4,
      ts
    );
  }

  // Seed initial Day 1 log entry
  const logCount = db.prepare('SELECT COUNT(*) AS c FROM study_logs').get().c;
  if (logCount === 0) {
    db.prepare(
      'INSERT INTO study_logs (minutes, topic, notes, logged_at) VALUES (?, ?, ?, ?)'
    ).run(
      30,
      'Day 1: Python variables, dicts & LLM basics',
      'Structured prompt templates using Python dictionaries and reviewed token mental models.',
      ts
    );
  }
}

initSchema();
seedIfEmpty();

// --- Stats ---
function getStats() {
  const rows = db.prepare('SELECT key, value FROM stats').all();
  const map = { views: 0, endorsements: 0 };
  for (const row of rows) {
    map[row.key] = Number(row.value) || 0;
  }
  return map;
}

function incrementStat(key) {
  const allowed = new Set(['views', 'endorsements']);
  if (!allowed.has(key)) throw new Error('Invalid stat key');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO stats (key, value, updated_at) VALUES (?, 1, ?)
    ON CONFLICT(key) DO UPDATE SET value = value + 1, updated_at = excluded.updated_at
  `).run(key, ts);
  return db.prepare('SELECT value FROM stats WHERE key = ?').get(key).value;
}

// --- Todos ---
function mapTodo(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    done: Boolean(row.done),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listTodos() {
  const rows = db.prepare('SELECT * FROM todos ORDER BY done ASC, id DESC').all();
  return rows.map(mapTodo);
}

function createTodo({ title, category }) {
  const ts = nowIso();
  const cleanCat = (category || 'General').trim().slice(0, 32) || 'General';
  const result = db.prepare(
    'INSERT INTO todos (title, category, done, created_at, updated_at) VALUES (?, ?, 0, ?, ?)'
  ).run(title, cleanCat, ts, ts);
  const row = db.prepare('SELECT * FROM todos WHERE id = ?').get(result.lastInsertRowid);
  return mapTodo(row);
}

function updateTodo(id, patch) {
  const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
  if (!existing) return null;
  const title = patch.title !== undefined ? patch.title : existing.title;
  const category = patch.category !== undefined ? patch.category : existing.category;
  const done = patch.done !== undefined ? (patch.done ? 1 : 0) : existing.done;
  const ts = nowIso();
  db.prepare(
    'UPDATE todos SET title = ?, category = ?, done = ?, updated_at = ? WHERE id = ?'
  ).run(title, category, done, ts, id);
  return mapTodo(db.prepare('SELECT * FROM todos WHERE id = ?').get(id));
}

function deleteTodo(id) {
  const res = db.prepare('DELETE FROM todos WHERE id = ?').run(id);
  return res.changes > 0;
}

function clearCompletedTodos() {
  const res = db.prepare('DELETE FROM todos WHERE done = 1').run();
  return res.changes;
}

// --- Messages ---
function mapMessage(row) {
  return {
    id: row.id,
    refCode: row.ref_code,
    name: row.name,
    email: row.email || '',
    topic: row.topic,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

function createMessage({ name, email, topic, message, ipHash }) {
  const ts = nowIso();
  const refCode = 'MSG-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const result = db.prepare(`
    INSERT INTO messages (ref_code, name, email, topic, message, status, ip_hash, created_at)
    VALUES (?, ?, ?, ?, ?, 'new', ?, ?)
  `).run(refCode, name, email || null, topic, message, ipHash || null, ts);
  return mapMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(result.lastInsertRowid));
}

function listMessages(status) {
  if (status && ['new', 'read', 'archived'].includes(status)) {
    return db.prepare('SELECT * FROM messages WHERE status = ? ORDER BY id DESC').all(status).map(mapMessage);
  }
  return db.prepare('SELECT * FROM messages ORDER BY id DESC').all().map(mapMessage);
}

function updateMessageStatus(id, status) {
  if (!['new', 'read', 'archived'].includes(status)) return null;
  const res = db.prepare('UPDATE messages SET status = ? WHERE id = ?').run(status, id);
  if (res.changes === 0) return null;
  return mapMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(id));
}

function deleteMessage(id) {
  const res = db.prepare('DELETE FROM messages WHERE id = ?').run(id);
  return res.changes > 0;
}

// --- Projects ---
function mapProject(row) {
  let tags = [];
  try {
    tags = JSON.parse(row.tags_json || '[]');
    if (!Array.isArray(tags)) tags = [];
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    discipline: row.discipline,
    title: row.title,
    subtitle: row.subtitle || '',
    description: row.description,
    tags,
    url: row.url || '',
    repoUrl: row.repo_url || '',
    badge: row.badge || '',
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

function listProjects(discipline) {
  if (discipline && ['web', 'ai', 'electronics'].includes(discipline)) {
    return db
      .prepare('SELECT * FROM projects WHERE discipline = ? ORDER BY sort_order ASC, id DESC')
      .all(discipline)
      .map(mapProject);
  }
  return db
    .prepare('SELECT * FROM projects ORDER BY discipline ASC, sort_order ASC, id DESC')
    .all()
    .map(mapProject);
}

function createProject(data) {
  const ts = nowIso();
  const tagsJson = JSON.stringify(Array.isArray(data.tags) ? data.tags.slice(0, 8) : []);
  const res = db.prepare(`
    INSERT INTO projects (discipline, title, subtitle, description, tags_json, url, repo_url, badge, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.discipline,
    data.title,
    data.subtitle || '',
    data.description,
    tagsJson,
    data.url || '',
    data.repoUrl || '',
    data.badge || '',
    Number.isFinite(data.sortOrder) ? data.sortOrder : 10,
    ts
  );
  return mapProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(res.lastInsertRowid));
}

function updateProject(id, patch) {
  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!existing) return null;
  const discipline = patch.discipline !== undefined ? patch.discipline : existing.discipline;
  const title = patch.title !== undefined ? patch.title : existing.title;
  const subtitle = patch.subtitle !== undefined ? patch.subtitle : existing.subtitle;
  const description = patch.description !== undefined ? patch.description : existing.description;
  const tagsJson =
    patch.tags !== undefined
      ? JSON.stringify(Array.isArray(patch.tags) ? patch.tags.slice(0, 8) : [])
      : existing.tags_json;
  const url = patch.url !== undefined ? patch.url : existing.url;
  const repoUrl = patch.repoUrl !== undefined ? patch.repoUrl : existing.repo_url;
  const badge = patch.badge !== undefined ? patch.badge : existing.badge;
  const sortOrder =
    patch.sortOrder !== undefined && Number.isFinite(Number(patch.sortOrder))
      ? Number(patch.sortOrder)
      : existing.sort_order;

  db.prepare(`
    UPDATE projects
    SET discipline = ?, title = ?, subtitle = ?, description = ?, tags_json = ?, url = ?, repo_url = ?, badge = ?, sort_order = ?
    WHERE id = ?
  `).run(discipline, title, subtitle, description, tagsJson, url, repoUrl, badge, sortOrder, id);

  return mapProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(id));
}

function deleteProject(id) {
  const res = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return res.changes > 0;
}

// --- Roadmap Phases ---
function mapPhase(row) {
  return {
    id: row.id,
    phaseCode: row.phase_code,
    status: row.status,
    title: row.title,
    description: row.description,
    progress: Number(row.progress) || 0,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  };
}

function listRoadmapPhases() {
  return db
    .prepare('SELECT * FROM roadmap_phases ORDER BY sort_order ASC, id ASC')
    .all()
    .map(mapPhase);
}

function updateRoadmapPhase(id, patch) {
  const existing = db.prepare('SELECT * FROM roadmap_phases WHERE id = ?').get(id);
  if (!existing) return null;
  const status = patch.status !== undefined ? patch.status : existing.status;
  const title = patch.title !== undefined ? patch.title : existing.title;
  const description = patch.description !== undefined ? patch.description : existing.description;
  const progress =
    patch.progress !== undefined
      ? Math.max(0, Math.min(100, Math.round(Number(patch.progress) || 0)))
      : existing.progress;
  const ts = nowIso();
  db.prepare(`
    UPDATE roadmap_phases
    SET status = ?, title = ?, description = ?, progress = ?, updated_at = ?
    WHERE id = ?
  `).run(status, title, description, progress, ts, id);
  return mapPhase(db.prepare('SELECT * FROM roadmap_phases WHERE id = ?').get(id));
}

// --- Study Logs ---
function mapStudyLog(row) {
  return {
    id: row.id,
    minutes: Number(row.minutes) || 0,
    topic: row.topic,
    notes: row.notes || '',
    loggedAt: row.logged_at,
  };
}

function listStudyLogs(limit = 20) {
  const safeLimit = Math.max(1, Math.min(100, Number(limit) || 20));
  return db
    .prepare('SELECT * FROM study_logs ORDER BY logged_at DESC, id DESC LIMIT ?')
    .all(safeLimit)
    .map(mapStudyLog);
}

function createStudyLog({ minutes, topic, notes, loggedAt }) {
  const ts = loggedAt || nowIso();
  const safeMins = Math.max(1, Math.min(720, Math.round(Number(minutes) || 30)));
  const res = db.prepare(
    'INSERT INTO study_logs (minutes, topic, notes, logged_at) VALUES (?, ?, ?, ?)'
  ).run(safeMins, topic, notes || '', ts);
  return mapStudyLog(db.prepare('SELECT * FROM study_logs WHERE id = ?').get(res.lastInsertRowid));
}

function deleteStudyLog(id) {
  const res = db.prepare('DELETE FROM study_logs WHERE id = ?').run(id);
  return res.changes > 0;
}

function getStudySummary() {
  const rows = db.prepare('SELECT minutes, logged_at FROM study_logs ORDER BY logged_at DESC').all();
  const totalMinutes = rows.reduce((acc, r) => acc + (Number(r.minutes) || 0), 0);
  const sessions = rows.length;

  // Unique UTC/IST day keys (YYYY-MM-DD) for streak calculation
  const daySet = new Set();
  for (const r of rows) {
    try {
      const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(
        new Date(r.logged_at)
      );
      daySet.add(dayKey);
    } catch {
      daySet.add(String(r.logged_at).slice(0, 10));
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
      // Allow streak to continue if user hasn't logged today yet
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  return {
    totalMinutes,
    sessions,
    streakDays,
    activeDays: daySet.size,
  };
}

function getAdminOverview() {
  const stats = getStats();
  const msgRows = db.prepare('SELECT status, COUNT(*) AS c FROM messages GROUP BY status').all();
  const msgCounts = { total: 0, new: 0, read: 0, archived: 0 };
  for (const r of msgRows) {
    msgCounts[r.status] = Number(r.c);
    msgCounts.total += Number(r.c);
  }
  const todoStats = db
    .prepare(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN done = 0 THEN 1 ELSE 0 END) AS active, SUM(CASE WHEN done = 1 THEN 1 ELSE 0 END) AS completed FROM todos'
    )
    .get();
  const projectCount = db.prepare('SELECT COUNT(*) AS c FROM projects').get().c;
  const study = getStudySummary();
  return {
    views: stats.views,
    endorsements: stats.endorsements,
    messages: msgCounts,
    todos: {
      total: Number(todoStats.total) || 0,
      active: Number(todoStats.active) || 0,
      completed: Number(todoStats.completed) || 0,
    },
    projects: Number(projectCount) || 0,
    study,
  };
}

module.exports = {
  DB_PATH,
  getStats,
  incrementStat,
  listTodos,
  createTodo,
  updateTodo,
  deleteTodo,
  clearCompletedTodos,
  createMessage,
  listMessages,
  updateMessageStatus,
  deleteMessage,
  listProjects,
  createProject,
  updateProject,
  deleteProject,
  listRoadmapPhases,
  updateRoadmapPhase,
  listStudyLogs,
  createStudyLog,
  deleteStudyLog,
  getStudySummary,
  getAdminOverview,
};
