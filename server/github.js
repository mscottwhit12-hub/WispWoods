'use strict';
// Finds a game's release on GitHub and downloads its game.zip.
const fs = require('node:fs');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { UserError } = require('./errors');

const API = 'https://api.github.com';

// Accepts:
//   https://github.com/owner/repo
//   https://github.com/owner/repo/releases/tag/v1.2.0
//   https://github.com/owner/repo/releases/download/v1.2.0/game.zip
function parseUrl(input) {
  const m = String(input || '').trim().match(
    /^https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/releases\/(?:tag|download)\/([^/?#]+)[^?#]*)?\/?(?:[?#].*)?$/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2], tag: m[3] ? decodeURIComponent(m[3]) : null };
}

function headers(token, accept) {
  const h = {
    'User-Agent': 'wispwoods',
    Accept: accept || 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function findRelease(src, token) {
  const which = src.tag ? `tags/${encodeURIComponent(src.tag)}` : 'latest';
  let res;
  try {
    res = await fetch(`${API}/repos/${src.owner}/${src.repo}/releases/${which}`, { headers: headers(token) });
  } catch {
    throw new UserError('Could not reach GitHub. Check the server has internet access.');
  }
  if (res.status === 404) {
    throw new UserError(src.tag
      ? `No release "${src.tag}" in ${src.owner}/${src.repo}.`
      : `No published release found in ${src.owner}/${src.repo}. If the repo is private, set WISPWOODS_GITHUB_TOKEN.`);
  }
  if (res.status === 401) throw new UserError('GitHub rejected the token in WISPWOODS_GITHUB_TOKEN.');
  if (res.status === 403 || res.status === 429) throw new UserError('GitHub rate limit reached. Try again in an hour, or set WISPWOODS_GITHUB_TOKEN.');
  if (!res.ok) throw new UserError(`GitHub answered ${res.status}.`);
  const rel = await res.json();
  const assets = rel.assets || [];
  // Prefer an asset called game.zip; otherwise take the first .zip (e.g. a Unity "Sniper-Web.zip").
  const asset = assets.find((a) => a.name === 'game.zip') || assets.find((a) => /\.zip$/i.test(a.name));
  if (!asset) throw new UserError(`Release ${rel.tag_name} has no .zip file attached.`);
  return { tag: rel.tag_name, asset };
}

// The repo's own description, used when a game has no game.json. Best effort.
async function repoInfo(src, token) {
  try {
    const res = await fetch(`${API}/repos/${src.owner}/${src.repo}`, { headers: headers(token) });
    if (!res.ok) return {};
    const j = await res.json();
    return { description: j.description || '', name: j.name || src.repo };
  } catch { return {}; }
}

async function downloadAsset(asset, token, dest, maxBytes) {
  if (asset.size > maxBytes) throw new UserError(`${asset.name} is ${Math.round(asset.size / 1e6)} MB; the limit is ${Math.round(maxBytes / 1e6)} MB.`);
  let res;
  try {
    // Public repos: the plain download link. Private repos need the API URL with the token.
    res = token
      ? await fetch(asset.url, { headers: headers(token, 'application/octet-stream'), redirect: 'follow' })
      : await fetch(asset.browser_download_url, { headers: { 'User-Agent': 'wispwoods' }, redirect: 'follow' });
  } catch {
    throw new UserError('Download from GitHub failed.');
  }
  if (!res.ok || !res.body) throw new UserError(`Download from GitHub failed (${res.status}).`);
  let seen = 0;
  const limit = new Transform({
    transform(chunk, _enc, cb) {
      seen += chunk.length;
      if (seen > maxBytes) cb(new UserError(`${asset.name} is larger than the size limit.`));
      else cb(null, chunk);
    },
  });
  await pipeline(Readable.fromWeb(res.body), limit, fs.createWriteStream(dest));
  return seen;
}

module.exports = { parseUrl, findRelease, downloadAsset, repoInfo };
