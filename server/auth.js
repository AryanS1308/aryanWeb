const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ENV_PATH = path.join(__dirname, '..', '.env');
const COOKIE_NAME = 'aryan_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function parseEnvFile(filePath) {
  const result = {};
  if (!fs.existsSync(filePath)) return result;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

function loadConfig() {
  const fileEnv = parseEnvFile(ENV_PATH);
  let adminKey = process.env.ADMIN_KEY || fileEnv.ADMIN_KEY || '';
  let sessionSecret = process.env.SESSION_SECRET || fileEnv.SESSION_SECRET || '';
  let generatedNew = false;

  if (!adminKey) {
    adminKey = 'aryan-' + crypto.randomBytes(9).toString('base64url');
    generatedNew = true;
  }
  if (!sessionSecret) {
    sessionSecret = crypto.randomBytes(32).toString('hex');
    generatedNew = true;
  }

  // Persist generated secrets locally in .env (gitignored) so sessions stay stable across restarts
  if (generatedNew && !process.env.ADMIN_KEY && !process.env.SESSION_SECRET) {
    const existingLines = fs.existsSync(ENV_PATH)
      ? fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)
      : [];
    const filtered = existingLines.filter(
      (l) => !l.trim().startsWith('ADMIN_KEY=') && !l.trim().startsWith('SESSION_SECRET=')
    );
    if (!filtered.some((l) => l.trim().startsWith('PORT='))) {
      filtered.push('PORT=' + (process.env.PORT || fileEnv.PORT || '3000'));
    }
    filtered.push('ADMIN_KEY=' + adminKey);
    filtered.push('SESSION_SECRET=' + sessionSecret);
    fs.writeFileSync(ENV_PATH, filtered.filter((l, i, arr) => i < arr.length - 1 || l !== '').join('\n') + '\n', {
      encoding: 'utf8',
      mode: 0o600,
    });
  }

  const port = Number(process.env.PORT || fileEnv.PORT || 3001);
  const host = process.env.HOST || fileEnv.HOST || '';

  return {
    adminKey,
    sessionSecret,
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    host,
    generatedAdminKey: generatedNew,
  };
}

const config = loadConfig();

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function verifyAdminKey(candidate) {
  if (typeof candidate !== 'string' || candidate.length === 0) return false;
  const a = sha256Buffer(candidate);
  const b = sha256Buffer(config.adminKey);
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payloadB64) {
  return crypto
    .createHmac('sha256', config.sessionSecret)
    .update(payloadB64)
    .digest('base64url');
}

function createSessionToken() {
  const payload = {
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return null;
  const expectedSig = signPayload(payloadB64);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (payload.role !== 'admin' || typeof payload.exp !== 'number') return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] || null;
}

function requireAdmin(req, res, next) {
  const token = extractToken(req);
  const payload = verifySessionToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Unauthorized. Please log in to the Admin Dashboard.' });
  }
  req.adminSession = payload;
  return next();
}

function setSessionCookie(res, token) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = process.env.NODE_ENV === 'production' && process.env.HTTPS_COOKIE !== 'false';
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Max-Age=${maxAge}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (secure) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; SameSite=Strict`);
}

function hashIp(ip) {
  return crypto
    .createHmac('sha256', config.sessionSecret)
    .update(String(ip || 'unknown'))
    .digest('hex')
    .slice(0, 16);
}

module.exports = {
  config,
  ENV_PATH,
  COOKIE_NAME,
  verifyAdminKey,
  createSessionToken,
  verifySessionToken,
  extractToken,
  requireAdmin,
  setSessionCookie,
  clearSessionCookie,
  hashIp,
};
