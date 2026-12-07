'use strict';
// The "game" content type: fetch a release, unpack it, check game.json, install / update / remove.
// Other kinds of hosted content can be added later as modules with the same shape.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const yauzl = require('yauzl');
const gh = require('./github');
const { UserError } = require('./errors');

const MAX_ZIP = 200e6;          // bytes downloaded
const MAX_UNPACKED = 500e6;     // bytes after unpacking
const MAX_FILES = 20000;
const STAGE_TTL = 30 * 60e3;    // inspected-but-not-installed downloads are kept 30 min
const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

function create({ db, dataDir, token }) {
  const gamesDir = path.join(dataDir, 'games');
  const stageDir = path.join(dataDir, 'staging');
  fs.mkdirSync(gamesDir, { recursive: true });
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(stageDir, { recursive: true });
  const staged = new Map();   // stageId -> { root, manifest, src, tag, at }
  const busy = new Set();

  function unzip(zipPath, dest) {
    return new Promise((resolve, reject) => {
      yauzl.open(zipPath, { lazyEntries: true, validateEntrySizes: true }, (err, zip) => {
        if (err) return reject(new UserError('game.zip is not a valid zip file.'));
        let files = 0, total = 0, done = false;
        const fail = (m) => { if (done) return; done = true; zip.close(); reject(new UserError(`Could not unpack game.zip: ${m}`)); };
        zip.on('error', (e) => fail(e.message));
        zip.on('end', () => { if (!done) { done = true; resolve(); } });
        zip.on('entry', (e) => {
          const name = e.fileName.replace(/\\/g, '/');
          if (++files > MAX_FILES) return fail('too many files');
          const out = path.resolve(dest, name);
          if (out !== dest && !out.startsWith(dest + path.sep)) return fail(`unsafe path "${name}"`);
          if (name.endsWith('/')) { fs.mkdirSync(out, { recursive: true }); return zip.readEntry(); }
          total += e.uncompressedSize;
          if (total > MAX_UNPACKED) return fail('unpacked size is over the limit');
          fs.mkdirSync(path.dirname(out), { recursive: true });
          zip.openReadStream(e, (err2, rs) => {
            if (err2) return fail(err2.message);
            const ws = fs.createWriteStream(out);
            rs.on('error', (x) => fail(x.message));
            ws.on('error', (x) => fail(x.message));
            ws.on('finish', () => zip.readEntry());
            rs.pipe(ws);
          });
        });
        zip.readEntry();
      });
    });
  }

  // index.html must be at the zip's top level; one wrapping folder is also accepted.
  function findRoot(dir) {
    const ok = (d) => fs.existsSync(path.join(d, 'index.html'));
    if (ok(dir)) return dir;
    const subs = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory());
    if (subs.length === 1 && ok(path.join(dir, subs[0].name))) return path.join(dir, subs[0].name);
    throw new UserError('The zip has no index.html at its top level.');
  }

  // game.json is optional. Without it (e.g. a plain Unity web build) the details come from the repo and release.
  function readManifest(root, src, tag) {
    const repoSlug = src.repo.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'game';
    const fallback = {
      id: repoSlug, name: src.repo.replace(/[-_.]+/g, ' ').trim().slice(0, 60),
      description: '', version: tag.replace(/^v/i, ''), thumbnail: null,
      features: { saves: false, highScores: false }, generated: true, warnings: [],
    };
    const file = path.join(root, 'game.json');
    if (!fs.existsSync(file)) return fallback;
    let m;
    try { m = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch { throw new UserError('game.json is not valid JSON.'); }
    if (m.id !== undefined && (typeof m.id !== 'string' || !ID_RE.test(m.id))) throw new UserError('game.json "id" must be lowercase letters, digits and "-".');
    const warnings = [];
    let thumb = null;
    if (typeof m.thumbnail === 'string' && m.thumbnail) {
      const t = path.resolve(root, m.thumbnail);
      if (!t.startsWith(root + path.sep) || !fs.existsSync(t)) warnings.push(`Thumbnail "${m.thumbnail}" is not in the zip.`);
      else thumb = path.relative(root, t).split(path.sep).join('/');
    }
    const str = (v, n) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);
    const f = m.features || {};
    return {
      id: m.id || fallback.id, name: str(m.name, 60) || fallback.name, description: str(m.description, 300) || '',
      version: (str(m.version, 40) || fallback.version).replace(/^v/i, ''), thumbnail: thumb,
      features: { saves: !!f.saves, highScores: !!f.highScores }, generated: false, warnings,
    };
  }

  async function fetchAndUnpack(src, tagOverride) {
    const rel = await gh.findRelease(tagOverride ? { ...src, tag: tagOverride } : src, token);
    const sid = crypto.randomBytes(9).toString('hex');
    const dir = path.join(stageDir, sid);
    await fsp.mkdir(path.join(dir, 'files'), { recursive: true });
    try {
      const zipPath = path.join(dir, 'game.zip');
      const size = await gh.downloadAsset(rel.asset, token, zipPath, MAX_ZIP);
      await unzip(zipPath, path.join(dir, 'files'));
      await fsp.rm(zipPath, { force: true });
      const root = findRoot(path.join(dir, 'files'));
      const manifest = readManifest(root, src, rel.tag);
      return { sid, dir, root, manifest, tag: rel.tag, size, asset: rel.asset.name };
    } catch (e) {
      await fsp.rm(dir, { recursive: true, force: true });
      throw e;
    }
  }

  function sweep() {
    const now = Date.now();
    for (const [sid, s] of staged) if (now - s.at > STAGE_TTL) { staged.delete(sid); fsp.rm(s.dir, { recursive: true, force: true }); }
  }

  async function swapIn(id, root) {
    const target = path.join(gamesDir, id);
    const old = `${target}.old-${Date.now()}`;
    if (fs.existsSync(target)) await fsp.rename(target, old);
    await fsp.rename(root, target);
    await fsp.rm(old, { recursive: true, force: true });
  }

  const row = (id) => db.prepare('SELECT * FROM games WHERE id = ?').get(id);

  return {
    gamesDir,

    async inspect(url) {
      sweep();
      const src = gh.parseUrl(url);
      if (!src) throw new UserError('That is not a GitHub repo link. Use https://github.com/owner/repo');
      const r = await fetchAndUnpack(src);
      if (r.manifest.generated) r.manifest.description = (await gh.repoInfo(src, token)).description || '';
      staged.set(r.sid, { ...r, src, at: Date.now() });
      const existing = row(r.manifest.id);
      const warnings = [...r.manifest.warnings];
      if (r.manifest.generated) warnings.push('No game.json in the zip: name and description come from the repo (edit them below). Saves and high scores are off for this game.');
      else if (r.tag.replace(/^v/i, '') !== r.manifest.version) warnings.push(`Release tag ${r.tag} does not match game.json version ${r.manifest.version}.`);
      if (existing && existing.repo.toLowerCase() !== `${src.owner}/${src.repo}`.toLowerCase()) warnings.push(`A different repo (${existing.repo}) already uses the id "${r.manifest.id}". Installing replaces it.`);
      const { warnings: _w, ...manifest } = r.manifest;
      return { stage: r.sid, repo: `${src.owner}/${src.repo}`, tag: r.tag, asset: r.asset, size: r.size, pinned: !!src.tag, manifest, existing: !!existing, warnings };
    },

    stagedThumb(sid) {
      const s = staged.get(sid);
      return s && s.manifest.thumbnail ? path.join(s.root, s.manifest.thumbnail) : null;
    },

    async install(sid, edits = {}) {
      const s = staged.get(sid);
      if (!s) throw new UserError('That download expired. Check the repo again.');
      const m = { ...s.manifest };
      if (typeof edits.name === 'string' && edits.name.trim()) m.name = edits.name.trim().slice(0, 60);
      if (typeof edits.description === 'string') m.description = edits.description.trim().slice(0, 300);
      if (busy.has(m.id)) throw new UserError('That game is busy. Try again in a moment.');
      busy.add(m.id);
      try {
        await swapIn(m.id, s.root);
        const now = Date.now();
        db.prepare(`INSERT INTO games (id,name,description,version,latest,repo,pinned,thumbnail,features,added,updated,status)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL)
          ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description, version=excluded.version,
            latest=excluded.latest, repo=excluded.repo, pinned=excluded.pinned, thumbnail=excluded.thumbnail,
            features=excluded.features, updated=excluded.updated, status=NULL`)
          .run(m.id, m.name, m.description, m.version, m.version, `${s.src.owner}/${s.src.repo}`, s.src.tag, m.thumbnail, JSON.stringify(m.features), now, now);
        return m.id;
      } finally {
        busy.delete(m.id);
        staged.delete(sid);
        fsp.rm(s.dir, { recursive: true, force: true });
      }
    },

    async update(id) {
      const g = row(id);
      if (!g) throw new UserError('No such game.', 404);
      if (g.pinned) throw new UserError(`This game is pinned to ${g.pinned}. Remove it and add the repo link to follow new releases.`);
      if (busy.has(id)) throw new UserError('That game is busy. Try again in a moment.');
      busy.add(id);
      let r;
      try {
        const [owner, repo] = g.repo.split('/');
        r = await fetchAndUnpack({ owner, repo, tag: null });
        const m = r.manifest;
        if (m.id !== id) throw new UserError(`The new release's game.json id is "${m.id}", expected "${id}".`);
        if (m.generated) { m.name = g.name; m.description = g.description; } // keep the admin's wording
        if (m.version === g.version) {
          db.prepare('UPDATE games SET latest=?, status=NULL WHERE id=?').run(m.version, id);
          return { updated: false, version: m.version };
        }
        await swapIn(id, r.root);
        db.prepare('UPDATE games SET name=?, description=?, version=?, latest=?, thumbnail=?, features=?, updated=?, status=NULL WHERE id=?')
          .run(m.name, m.description, m.version, m.version, m.thumbnail, JSON.stringify(m.features), Date.now(), id);
        return { updated: true, version: m.version };
      } catch (e) {
        db.prepare('UPDATE games SET status=? WHERE id=?').run(`Update failed: ${e.message}`.slice(0, 300), id);
        throw e;
      } finally {
        busy.delete(id);
        if (r) fsp.rm(r.dir, { recursive: true, force: true });
      }
    },

    // Looks up the newest release of every game that follows its repo. Downloads nothing.
    async checkAll() {
      const list = db.prepare('SELECT * FROM games WHERE pinned IS NULL').all();
      const out = [];
      for (const g of list) {
        const [owner, repo] = g.repo.split('/');
        try {
          const rel = await gh.findRelease({ owner, repo, tag: null }, token);
          const latest = rel.tag.replace(/^v/i, '');
          db.prepare('UPDATE games SET latest=?, status=NULL WHERE id=?').run(latest, g.id);
          out.push({ id: g.id, latest });
        } catch (e) {
          db.prepare('UPDATE games SET status=? WHERE id=?').run(`Check failed: ${e.message}`.slice(0, 300), g.id);
          out.push({ id: g.id, error: e.message });
        }
      }
      return out;
    },

    async remove(id, keepData) {
      if (!row(id)) throw new UserError('No such game.', 404);
      await fsp.rm(path.join(gamesDir, id), { recursive: true, force: true });
      db.prepare('DELETE FROM games WHERE id=?').run(id);
      if (!keepData) {
        for (const t of ['saves', 'scores', 'played']) db.prepare(`DELETE FROM ${t} WHERE game=?`).run(id);
      }
    },
  };
}

module.exports = { create, ID_RE };
