'use strict';
// Wispwoods server: the UI, a small JSON API, and the installed games' static files.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { UserError } = require('./errors');
const dbm = require('./db');
const gamesMod = require('./games');

const PORT = Number(process.env.PORT || 8080);
const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const PUBLIC = path.resolve(__dirname, '..', 'public');
const TOKEN = (process.env.WISPWOODS_GITHUB_TOKEN || '').trim() || null;
const DAY = 86400e3;

fs.mkdirSync(DATA, { recursive: true });
const db = dbm.open(DATA);
const games = gamesMod.create({ db, dataDir: DATA, token: TOKEN });

/* ---------- helpers ---------- */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
};
const send = (res, status, body, type = 'application/json; charset=utf-8', extra = {}) => {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const json = (res, body, status = 200, extra) => send(res, status, body, undefined, extra);
// A handler returns withHeaders(body, headers) when it must also set headers (cookies).
const HEADERS = Symbol('headers');
const withHeaders = (body, headers) => ({ [HEADERS]: headers, body });

function serveFile(req, res, base, rel, opts = {}) {
  let p;
  try { p = path.resolve(base, '.' + path.posix.normalize('/' + decodeURIComponent(rel))); } catch { return send(res, 400, 'Bad path', 'text/plain'); }
  if (p !== base && !p.startsWith(base + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
  fs.stat(p, (err, st) => {
    if (!err && st.isDirectory()) { p = path.join(p, 'index.html'); try { st = fs.statSync(p); err = null; } catch (e) { err = e; } }
    if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain', opts.headers);
    const type = MIME[path.extname(p).toLowerCase()] || 'application/octet-stream';
    const headers = { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': opts.cache || 'no-cache', ...opts.headers };
    if (opts.inject && type.startsWith('text/html')) {
      let html = fs.readFileSync(p, 'utf8');
      const tag = '<script src="/sdk/wispwoods-sdk.js?v=2"></script>';
      html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html;
      res.writeHead(200, headers);
      return res.end(req.method === 'HEAD' ? undefined : html);
    }
    headers['Content-Length'] = st.size;
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(p).pipe(res);
  });
}

function readBody(req, limit = 2e6) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json/i.test(req.headers['content-type'] || '')) {
      if (req.method === 'DELETE' || req.headers['content-length'] === '0') return resolve({});
      return reject(new UserError('Expected JSON.', 415));
    }
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new UserError('Request too large.', 413)); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new UserError('Invalid JSON.')); } });
    req.on('error', reject);
  });
}

/* ---------- profiles and sessions ---------- */
const hashPw = (pw) => { const salt = crypto.randomBytes(16); return `${salt.toString('hex')}:${crypto.scryptSync(pw, salt, 32).toString('hex')}`; };
const checkPw = (pw, stored) => {
  const [s, h] = String(stored).split(':');
  const a = crypto.scryptSync(pw, Buffer.from(s, 'hex'), 32), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const pub = (p) => ({ id: p.id, name: p.name, color: p.color, admin: !!p.admin });
const cookies = (req) => Object.fromEntries((req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((c) => c[0]).map(([k, ...v]) => [k, v.join('=')]));
function me(req) {
  const t = cookies(req).ww_session;
  if (!t) return null;
  const row = db.prepare('SELECT p.* FROM sessions s JOIN profiles p ON p.id = s.profile WHERE s.token = ? AND s.expires > ?').get(t, Date.now());
  return row || null;
}
function startSession(res, profileId, remember) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token, profile, expires) VALUES (?,?,?)').run(token, profileId, Date.now() + (remember ? 60 : 1) * DAY);
  const age = remember ? `; Max-Age=${60 * 86400}` : '';
  return { 'Set-Cookie': `ww_session=${token}; HttpOnly; SameSite=Strict; Path=/${age}` };
}
function validProfile(b) {
  const name = String(b.name || '').trim();
  if (!name || name.length > 16) throw new UserError('Name must be 1–16 characters.');
  if (!/^#[0-9a-f]{6}$/i.test(String(b.color || ''))) throw new UserError('Pick a colour.');
  const pw = String(b.password || '');
  if (pw.length < 4 || pw.length > 200) throw new UserError('Password must be at least 4 characters (a 4-digit PIN works).');
  const email = String(b.email || '').trim();
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new UserError('That email address does not look right.');
  return { name, color: b.color.toLowerCase(), pw, email: email || null };
}
const fails = new Map(); // profile id -> { n, until }
const needMe = (req) => { const p = me(req); if (!p) throw new UserError('Please sign in.', 401); return p; };
const needAdmin = (req) => { const p = needMe(req); if (!p.admin) throw new UserError('Admins only.', 403); return p; };
const gameRow = (id) => { const g = db.prepare('SELECT * FROM games WHERE id = ?').get(id); if (!g) throw new UserError('No such game.', 404); return g; };

/* ---------- API routes ---------- */
const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), fn });

route('GET', '/api/health', () => ({ ok: true }));

route('GET', '/api/state', (req) => {
  const p = me(req);
  const profiles = db.prepare('SELECT * FROM profiles ORDER BY created').all().map(pub);
  return { setup: profiles.length === 0, me: p ? pub(p) : null, profiles };
});

route('POST', '/api/setup', async (req, res) => {
  if (db.prepare('SELECT COUNT(*) n FROM profiles').get().n > 0) throw new UserError('Setup is already done.', 409);
  const v = validProfile(await readBody(req));
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO profiles (id,name,color,admin,pw,email,created) VALUES (?,?,?,1,?,?,?)').run(id, v.name, v.color, hashPw(v.pw), v.email, Date.now());
  return withHeaders({ me: pub(db.prepare('SELECT * FROM profiles WHERE id=?').get(id)) }, startSession(res, id, true));
});

route('POST', '/api/profiles', async (req) => {
  if (db.prepare('SELECT COUNT(*) n FROM profiles').get().n >= 16) throw new UserError('Profile limit (16) reached.');
  const v = validProfile(await readBody(req));
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO profiles (id,name,color,admin,pw,email,created) VALUES (?,?,?,0,?,?,?)').run(id, v.name, v.color, hashPw(v.pw), v.email, Date.now());
  return { id };
});

route('POST', '/api/login', async (req, res) => {
  const b = await readBody(req);
  const p = db.prepare('SELECT * FROM profiles WHERE id = ?').get(String(b.id || ''));
  if (!p) throw new UserError('No such profile.', 404);
  const f = fails.get(p.id);
  if (f && f.until > Date.now()) throw new UserError(`Too many wrong tries. Wait ${Math.ceil((f.until - Date.now()) / 1000)} seconds.`, 429);
  if (!checkPw(String(b.password || ''), p.pw)) {
    const n = (f ? f.n : 0) + 1;
    fails.set(p.id, { n, until: n >= 5 ? Date.now() + 30e3 * 2 ** Math.min(n - 5, 5) : 0 });
    throw new UserError('Wrong password.', 401);
  }
  fails.delete(p.id);
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  return withHeaders({ me: pub(p) }, startSession(res, p.id, !!b.remember));
});

route('POST', '/api/logout', (req) => {
  const t = cookies(req).ww_session;
  if (t) db.prepare('DELETE FROM sessions WHERE token = ?').run(t);
  return withHeaders({ ok: true }, { 'Set-Cookie': 'ww_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
});

/* games for players */
route('GET', '/api/games', (req) => {
  const p = needMe(req);
  return db.prepare(`SELECT g.id, g.name, g.description, g.version, g.thumbnail, g.features,
      s.score AS best, pl.at AS lastPlayed
    FROM games g LEFT JOIN scores s ON s.game = g.id AND s.profile = ? LEFT JOIN played pl ON pl.game = g.id AND pl.profile = ?
    ORDER BY g.name COLLATE NOCASE`).all(p.id, p.id).map((g) => ({ ...g, features: JSON.parse(g.features || '{}') }));
});
route('POST', '/api/games/:id/played', (req, _res, { id }) => {
  const p = needMe(req); gameRow(id);
  db.prepare('INSERT INTO played (profile,game,at) VALUES (?,?,?) ON CONFLICT(profile,game) DO UPDATE SET at=excluded.at').run(p.id, id, Date.now());
  return { ok: true };
});
route('GET', '/api/games/:id/save', (req, _res, { id }) => {
  const p = needMe(req);
  const s = db.prepare('SELECT data, at FROM saves WHERE profile=? AND game=?').get(p.id, id);
  return s ? { data: JSON.parse(s.data), at: s.at } : { data: null, at: null };
});
route('PUT', '/api/games/:id/save', async (req, _res, { id }) => {
  const p = needMe(req); gameRow(id);
  const b = await readBody(req, 1.2e6);
  const data = JSON.stringify(b.data === undefined ? null : b.data);
  if (data.length > 1e6) throw new UserError('Save is larger than 1 MB.', 413);
  const at = Date.now();
  db.prepare('INSERT INTO saves (profile,game,data,at) VALUES (?,?,?,?) ON CONFLICT(profile,game) DO UPDATE SET data=excluded.data, at=excluded.at').run(p.id, id, data, at);
  return { at };
});
route('DELETE', '/api/games/:id/save', (req, _res, { id }) => {
  const p = needMe(req);
  db.prepare('DELETE FROM saves WHERE profile=? AND game=?').run(p.id, id);
  return { ok: true };
});
route('GET', '/api/games/:id/scores', (req, _res, { id }) => {
  needMe(req);
  return db.prepare('SELECT p.id, p.name, p.color, s.score, s.at FROM scores s JOIN profiles p ON p.id = s.profile WHERE s.game = ? ORDER BY s.score DESC LIMIT 20').all(id);
});
route('POST', '/api/games/:id/scores', async (req, _res, { id }) => {
  const p = needMe(req); gameRow(id);
  const score = Number((await readBody(req)).score);
  if (!Number.isFinite(score) || Math.abs(score) > 1e15) throw new UserError('Score must be a number.');
  db.prepare('INSERT INTO scores (profile,game,score,at) VALUES (?,?,?,?) ON CONFLICT(profile,game) DO UPDATE SET score=excluded.score, at=excluded.at WHERE excluded.score > scores.score').run(p.id, id, score, Date.now());
  return db.prepare('SELECT score FROM scores WHERE profile=? AND game=?').get(p.id, id);
});

/* admin: profiles */
route('GET', '/api/admin/profiles', (req) => {
  needAdmin(req);
  return db.prepare('SELECT id, name, color, admin, email IS NOT NULL AS hasEmail FROM profiles ORDER BY created').all()
    .map((p) => ({ ...p, admin: !!p.admin, hasEmail: !!p.hasEmail }));
});
route('POST', '/api/admin/profiles/:id/password', async (req, _res, { id }) => {
  needAdmin(req);
  const pw = String((await readBody(req)).password || '');
  if (pw.length < 4) throw new UserError('Password must be at least 4 characters.');
  const r = db.prepare('UPDATE profiles SET pw=? WHERE id=?').run(hashPw(pw), id);
  if (!r.changes) throw new UserError('No such profile.', 404);
  db.prepare('DELETE FROM sessions WHERE profile=?').run(id);
  fails.delete(id);
  return { ok: true };
});
route('DELETE', '/api/admin/profiles/:id', (req, _res, { id }) => {
  const a = needAdmin(req);
  if (a.id === id) throw new UserError('You cannot delete your own profile.');
  db.prepare('DELETE FROM profiles WHERE id=?').run(id);
  return { ok: true };
});

/* admin: games */
route('GET', '/api/admin/games', (req) => {
  needAdmin(req);
  return db.prepare('SELECT * FROM games ORDER BY name COLLATE NOCASE').all().map((g) => ({ ...g, features: JSON.parse(g.features || '{}') }));
});
route('POST', '/api/admin/games/inspect', async (req) => { needAdmin(req); return games.inspect((await readBody(req)).url); });
route('GET', '/api/admin/staging/:sid/thumb', (req, res, { sid }) => {
  needAdmin(req);
  const p = games.stagedThumb(sid);
  if (!p) throw new UserError('Not found', 404);
  return () => serveFile(req, res, path.dirname(p), path.basename(p));
});
route('POST', '/api/admin/games/install', async (req) => { needAdmin(req); const b = await readBody(req); return { id: await games.install(String(b.stage || ''), { name: b.name, description: b.description }) }; });
route('POST', '/api/admin/games/check', async (req) => { needAdmin(req); return games.checkAll(); });
route('POST', '/api/admin/games/:id/update', async (req, _res, { id }) => { needAdmin(req); return games.update(id); });
route('DELETE', '/api/admin/games/:id', async (req, _res, { id }) => {
  needAdmin(req);
  const keep = new URL(req.url, 'http://x').searchParams.get('keep') === '1';
  await games.remove(id, keep);
  return { ok: true };
});

/* ---------- server ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p.startsWith('/api/')) {
      for (const r of routes) {
        if (r.method !== req.method) continue;
        const m = p.match(r.re);
        if (!m) continue;
        const out = await r.fn(req, res, Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)])));
        if (typeof out === 'function') return out();
        if (out && out[HEADERS]) return json(res, out.body, 200, out[HEADERS]);
        return json(res, out);
      }
      return json(res, { error: 'Not found' }, 404);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    const g = p.match(/^\/games\/([a-z0-9][a-z0-9-]{0,63})(\/.*)?$/);
    if (g) {
      if (!g[2]) { res.writeHead(301, { Location: `/games/${g[1]}/` }); return res.end(); }
      // Games run in a sandboxed frame with no origin of their own, so their files need CORS to load.
      return serveFile(req, res, path.join(games.gamesDir, g[1]), g[2], { inject: true, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    const cache = /^\/(vendor|sdk)\//.test(p) ? 'public, max-age=86400' : 'no-cache';
    return serveFile(req, res, PUBLIC, p === '/' ? '/index.html' : p, { cache });
  } catch (e) {
    const status = e instanceof UserError ? e.status : 500;
    if (status === 500) console.error(e);
    if (!res.headersSent) json(res, { error: status === 500 ? 'Something went wrong on the server.' : e.message }, status);
    else res.end();
  }
});

server.listen(PORT, () => console.log(`Wispwoods listening on :${PORT}, data in ${DATA}${TOKEN ? ', GitHub token set' : ''}`));

/* nightly check for new game releases (looks only; updating stays a click in Manage) */
const nightly = () => games.checkAll().then((r) => console.log(`Update check: ${r.length} game(s) checked`)).catch((e) => console.error('Update check failed', e.message));
setTimeout(() => { nightly(); setInterval(nightly, DAY); }, 5 * 60e3).unref();

const stop = () => { server.close(); db.close(); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
