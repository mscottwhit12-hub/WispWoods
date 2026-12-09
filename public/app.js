/* Wispwoods UI: screens, API calls and the bridge between games and the server. */
{
const $ = (id) => document.getElementById(id);
const W3 = window.W3 || { goTo() {}, onArrive() {}, still: false, paused: false };
const COLORS = ['#e9b949', '#3fb8c9', '#d9683a', '#8e7cf0', '#5bc98a', '#e77fb3'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, url, body) {
  const opt = { method, headers: {}, credentials: 'same-origin' };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(url, opt); } catch { throw new Error('Cannot reach Wispwoods. Is the server running?'); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && url !== '/api/login') { me = null; go('picker'); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

let state = { profiles: [], setup: false }, me = null, view = 'picker', current = null, frame = null;

/* ---------- small dialog (replaces confirm/prompt, which the page avoids) ---------- */
function ask({ title, body = '', okText = 'OK', danger = false, input = null, check = null }) {
  return new Promise((resolve) => {
    $('askT').textContent = title; $('askB').textContent = body;
    $('askOk').textContent = okText; $('askOk').className = 'btn ' + (danger ? 'bad' : 'pri');
    $('askInW').classList.toggle('hidden', !input); $('askChkW').classList.toggle('hidden', !check);
    $('askErr').classList.add('hidden');
    if (input) { $('askInL').textContent = input; $('askIn').value = ''; }
    if (check) { $('askChkL').textContent = check; $('askChk').checked = true; }
    $('ask').classList.remove('hidden');
    (input ? $('askIn') : $('askNo')).focus();
    const done = (v) => { $('ask').classList.add('hidden'); $('askForm').onsubmit = null; $('askNo').onclick = null; resolve(v); };
    $('askForm').onsubmit = (e) => {
      e.preventDefault();
      if (input && $('askIn').value.length < 4) { $('askErr').textContent = 'At least 4 characters.'; $('askErr').classList.remove('hidden'); return; }
      done({ value: input ? $('askIn').value : null, checked: check ? $('askChk').checked : null });
    };
    $('askNo').onclick = () => done(null);
  });
}

/* ---------- navigation ---------- */
const VIEWS = ['picker', 'library', 'play', 'manage', 'add', 'create'];
function go(v) {
  if (['library', 'play', 'manage', 'add'].includes(v) && !me) v = 'picker';
  if ((v === 'manage' || v === 'add') && !(me && me.admin)) v = 'library';
  if (view === 'play' && v !== 'play') closeGame();
  view = v;
  VIEWS.forEach((x) => $('v-' + x).classList.toggle('hidden', x !== v));
  $('top').classList.toggle('hidden', v === 'picker' || v === 'create');
  $('navLib').classList.toggle('on', v === 'library');
  $('navMan').classList.toggle('on', v === 'manage' || v === 'add');
  $('navMan').classList.toggle('hidden', !(me && me.admin));
  document.body.classList.toggle('dim', v === 'play');
  W3.paused = false; W3.goTo(v);
  document.body.classList.remove('cine'); $('replay').classList.toggle('hidden', v !== 'library');
  $('place').classList.toggle('gone', v === 'play');
  if (v === 'picker') renderPicker();
  if (v === 'library') loadLib();
  if (v === 'manage') loadManage();
  if (v === 'create') initCreate();
  if (v === 'add') { $('addOut').innerHTML = ''; $('url').value = ''; setTimeout(() => $('url').focus(), 50); }
  scrollTo(0, 0);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); } });
W3.onArrive = (n) => { const el = $('place'); if (n) el.textContent = '— ' + n + ' —'; el.classList.toggle('show', !!n); };
addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('login').classList.add('hidden'); if (!$('ask').classList.contains('hidden')) $('askNo').click(); } });

/* login cinematic: no UI while it plays; Esc or a click skips it */
function playCinematic(){
  if(!W3.cinematic||W3.still){go('library');return}
  view='cine';['picker','library','play','manage','add','create'].forEach(x=>$('v-'+x).classList.add('hidden'));
  $('top').classList.add('hidden');$('replay').classList.add('hidden');document.body.classList.remove('dim');document.body.classList.add('cine');W3.paused=false;
  W3.cinematic(()=>{document.body.classList.remove('cine');go('library')});
}
$('replay').onclick=()=>{$('fade').classList.add('on');setTimeout(()=>{playCinematic();setTimeout(()=>$('fade').classList.remove('on'),120)},460)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('cine'))W3.skipCinematic()});
addEventListener('pointerdown',()=>{if(document.body.classList.contains('cine'))W3.skipCinematic()});

/* free roam: hide the UI, look with the mouse (pointer lock, or drag), move with the arrows, 1–5 speed */
let roamFrom=null,drag=null;
function startRoam(){if(!W3.roam)return;roamFrom=view;W3.roam(true);document.body.classList.add('roam');$('roamSpd').textContent='3';
  try{const p=$('bg').requestPointerLock();p&&p.catch&&p.catch(()=>{})}catch(e){}}
function endRoam(){if(!document.body.classList.contains('roam'))return;W3.roam(false);document.body.classList.remove('roam');try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}const v=roamFrom||'library';roamFrom=null;go(v)}
W3.onRoamSpeed=n=>{$('roamSpd').textContent=n};
$('roamBtn').onclick=startRoam;$('roamExit').onclick=e=>{e.stopPropagation();endRoam()};
$('bg').addEventListener('mousedown',e=>{if(!document.body.classList.contains('roam'))return;if(document.pointerLockElement!==$('bg')){try{const p=$('bg').requestPointerLock();p&&p.catch&&p.catch(()=>{})}catch(x){}}drag={x:e.clientX,y:e.clientY}});
addEventListener('mouseup',()=>{drag=null});
addEventListener('mousemove',e=>{if(!document.body.classList.contains('roam'))return;if(document.pointerLockElement===$('bg'))W3.look(e.movementX,e.movementY);else if(drag){W3.look(e.clientX-drag.x,e.clientY-drag.y);drag={x:e.clientX,y:e.clientY}}});
addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('roam')&&document.pointerLockElement!==$('bg'))endRoam()});
let hadLock=false;document.addEventListener('pointerlockchange',()=>{const on=document.pointerLockElement===$('bg');if(hadLock&&!on&&document.body.classList.contains('roam'))endRoam();hadLock=on});

/* ---------- profiles ---------- */
function initials(n) { const w = String(n).trim().split(/\s+/); return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase(); }
const gemHTML = (p) => `<div class="gemwrap"><div class="gem" style="--c:${esc(p.color)}"><b>${esc(initials(p.name))}</b></div>${p.admin ? '<span class="badge">ADMIN</span>' : ''}</div>`;
function renderPicker() {
  $('plist').innerHTML = state.profiles.map((p) => `<button class="ptile" data-pid="${esc(p.id)}">${gemHTML(p)}<span class="pill">${esc(p.name)}</span></button>`).join('') +
    `<button class="ptile" data-go="create"><div class="gemwrap"><div class="gem add" style="outline:2px dashed rgba(243,238,221,.5)"><b style="font-size:46px;font-family:Nunito">+</b></div></div><span class="pill">Add profile</span></button>`;
}
let pending = null;
$('plist').addEventListener('click', (e) => {
  const t = e.target.closest('[data-pid]'); if (!t) return;
  pending = state.profiles.find((p) => p.id === t.dataset.pid);
  $('lgGem').style.setProperty('--c', pending.color); $('lgGem').firstChild.textContent = initials(pending.name);
  $('lgName').textContent = pending.name; $('lgPw').value = ''; $('lgErr').classList.add('hidden');
  $('login').classList.remove('hidden'); $('lgPw').focus();
});
$('lgCancel').onclick = () => $('login').classList.add('hidden');
$('lgForm').onsubmit = async (e) => {
  e.preventDefault();
  const err = $('lgErr'); err.classList.add('hidden');
  if (!$('lgPw').value) { err.textContent = 'Type your password.'; err.classList.remove('hidden'); return; }
  $('lgGo').disabled = true;
  try {
    const r = await api('POST', '/api/login', { id: pending.id, password: $('lgPw').value, remember: $('lgRemember').checked });
    signedIn(r.me); $('login').classList.add('hidden'); playCinematic();
  } catch (x) { err.textContent = x.message; err.classList.remove('hidden'); $('lgPw').select(); }
  finally { $('lgGo').disabled = false; }
};
function signedIn(p) { me = p; const m = $('me'); m.style.setProperty('--c', p.color); m.textContent = initials(p.name); m.setAttribute('aria-label', `Signed in as ${p.name}. Switch profile`); }
$('me').onclick = async () => { try { await api('POST', '/api/logout'); } catch {} me = null; await refreshState(); go('picker'); };
async function refreshState() { state = await api('GET', '/api/state'); }

/* create profile / first-run admin setup */
let cCol = COLORS[4];
function initCreate() {
  $('cName').value = ''; $('cPw').value = ''; $('cEm').value = ''; $('cErr').classList.add('hidden');
  $('cTitle').textContent = state.setup ? 'Create the admin profile' : 'New profile';
  $('cSetup').classList.toggle('hidden', !state.setup); $('cCancel').classList.toggle('hidden', state.setup);
  cCol = COLORS[state.profiles.length % COLORS.length]; drawSw(); updGem(); setTimeout(() => $('cName').focus(), 50);
}
function drawSw() { $('sw').innerHTML = COLORS.map((c) => `<button type="button" role="radio" aria-checked="${c === cCol}" aria-label="Colour ${c}" data-c="${c}" style="width:44px;height:44px;border-radius:12px;cursor:pointer;background:${c};border:3px solid ${c === cCol ? '#F3EEDD' : 'transparent'}"></button>`).join(''); }
function updGem() { $('cGem').style.setProperty('--c', cCol); $('cGem').firstChild.textContent = initials($('cName').value || '?'); }
$('sw').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (b) { cCol = b.dataset.c; drawSw(); updGem(); } });
$('cName').addEventListener('input', updGem);
$('cForm').onsubmit = async (e) => {
  e.preventDefault();
  const body = { name: $('cName').value.trim(), color: cCol, password: $('cPw').value, email: $('cEm').value.trim() };
  try {
    if (state.setup) { const r = await api('POST', '/api/setup', body); await refreshState(); signedIn(r.me); go('library'); }
    else { await api('POST', '/api/profiles', body); await refreshState(); go('picker'); }
  } catch (x) { $('cErr').textContent = x.message; $('cErr').classList.remove('hidden'); }
};

/* motion switch (remembered on this device) */
try { if (localStorage.getItem('ww-still') === '1') W3.still = true; } catch {}
const mb = $('motionBtn');
const syncMotion = () => { mb.textContent = W3.still ? 'Motion: off' : 'Motion: on'; mb.setAttribute('aria-pressed', String(W3.still)); };
syncMotion();
mb.onclick = () => { W3.still = !W3.still; try { localStorage.setItem('ww-still', W3.still ? '1' : '0'); } catch {} syncMotion(); };

/* ---------- library ---------- */
let games = [];
const pal = (id) => { const h = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); return [['#2D5A5E', '#4F8A47', '#3F7A45', '#E9B949'], ['#24434F', '#2C8794', '#1F5F6A', '#9FF5FF'], ['#3A2E5C', '#6C5BD0', '#4E3FA8', '#C9C0FF'], ['#5C3A26', '#D9783A', '#A9532C', '#FFD98A']][h % 4]; };
const artSvg = (id, cls = 'thumb', style = '') => { const [bg, a, b, c] = pal(id); return `<svg class="${cls}" style="${style}" viewBox="0 0 260 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="260" height="140" fill="${bg}"/><polygon points="0,140 0,84 60,58 130,92 130,140" fill="${a}"/><polygon points="130,140 130,92 196,44 260,74 260,140" fill="${b}"/><polygon points="118,98 130,70 142,98" fill="${c}"/><circle cx="210" cy="30" r="5" fill="${c}"/></svg>`; };
const thumbHTML = (g) => g.thumbnail ? `<img class="thumb" style="object-fit:cover" alt="" src="/games/${esc(g.id)}/${g.thumbnail.split('/').map(encodeURIComponent).join('/')}?v=${esc(g.version)}">` : artSvg(g.id);
const featTags = (g) => [g.features?.highScores && 'High scores', g.features?.saves && 'Saves'].filter(Boolean);
async function loadLib() {
  try { games = await api('GET', '/api/games'); } catch (x) { $('grid').innerHTML = `<div class="panel empty">${esc(x.message)}</div>`; return; }
  renderLib();
}
function renderLib() {
  const q = $('q').value.trim().toLowerCase();
  const list = [...games].sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || a.name.localeCompare(b.name)).filter((g) => !q || g.name.toLowerCase().includes(q));
  const last = [...games].sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))[0];
  $('hero').innerHTML = last ? `<div class="hero panel"><span class="eyebrow">${last.lastPlayed ? 'CONTINUE YOUR JOURNEY' : 'START HERE'}</span><h1 style="font-size:clamp(30px,4vw,40px)">${esc(last.name)}</h1><p style="margin:0;color:var(--mut)">${esc(last.description)}</p>${last.best != null ? `<p style="margin:0;font-size:14px;color:var(--mut)">Your best: <b style="color:var(--ink)">${esc(last.best)}</b></p>` : ''}<button class="btn pri" data-play="${esc(last.id)}" style="align-self:flex-start">▶ ${last.lastPlayed ? 'Resume' : 'Play'}</button></div>` : '';
  if (!games.length) {
    $('grid').innerHTML = `<div class="panel empty" style="grid-column:1/-1;display:flex;flex-direction:column;gap:12px;align-items:center"><h3 style="font-size:22px">No games yet</h3><p style="margin:0;color:var(--mut)">${me && me.admin ? 'Add the first one from its GitHub repo link.' : 'Ask an admin to add some.'}</p>${me && me.admin ? '<button class="btn pri" data-go="add">+ Add game</button>' : ''}</div>`;
    return;
  }
  $('grid').innerHTML = list.length ? list.map((g) => `<button class="card panel" data-play="${esc(g.id)}">${thumbHTML(g)}<span class="tx"><h3 style="font-family:Nunito;font-size:18px">${esc(g.name)}</h3><span style="font-size:14px;color:var(--mut);line-height:1.45">${esc(g.description)}</span><span class="tags">${featTags(g).map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</span></span></button>`).join('')
    : `<div class="panel empty" style="grid-column:1/-1">No games match “${esc(q)}”.</div>`;
}
$('q').addEventListener('input', () => { if (view !== 'library') go('library'); else renderLib(); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-play]'); if (b) openGame(b.dataset.play); });
document.addEventListener('error', (e) => { const t = e.target; if (t.tagName === 'IMG' && t.classList.contains('thumb')) { const id = t.closest('[data-play]')?.dataset.play || 'x'; t.outerHTML = artSvg(id); } }, true);

/* ---------- playing ---------- */
function openGame(id) {
  current = games.find((g) => g.id === id); if (!current) return;
  go('play');
  W3.paused = true; // the world rests while a game runs
  $('pTitle').textContent = current.name; $('pVer').textContent = 'v' + current.version; $('pSaved').textContent = '';
  frame = document.createElement('iframe');
  frame.title = current.name;
  // No allow-same-origin on purpose: it would let a game act as the signed-in profile on the Wispwoods API.
  frame.setAttribute('sandbox', 'allow-scripts allow-pointer-lock allow-downloads');
  frame.setAttribute('allow', 'fullscreen; gamepad; autoplay; clipboard-write');
  frame.src = `/games/${encodeURIComponent(id)}/`;
  $('stage').replaceChildren(frame);
  api('POST', `/api/games/${encodeURIComponent(id)}/played`).catch(() => {});
  renderSide();
  setTimeout(() => frame && frame.focus(), 300);
}
function closeGame() { if (frame) { frame.remove(); frame = null; } $('stage').replaceChildren(); W3.paused = false; }
async function renderSide() {
  if (!current) return;
  const id = encodeURIComponent(current.id);
  try {
    const [rows, sv] = await Promise.all([api('GET', `/api/games/${id}/scores`), api('GET', `/api/games/${id}/save`)]);
    $('scores').innerHTML = rows.length ? rows.slice(0, 8).map((r, i) => `<div class="srow"><span class="r">${i + 1}</span><span class="chip" style="background:${esc(r.color)}">${esc(initials(r.name))}</span><span class="n">${esc(r.name)}${me && r.id === me.id ? ' (you)' : ''}</span><span class="s">${esc(r.score)}</span></div>`).join('')
      : `<p class="hint" style="margin:0">${current.features?.highScores ? 'No scores yet. Be the first.' : 'This game does not keep high scores.'}</p>`;
    $('saveInfo').textContent = sv.at ? 'Last saved: ' + new Date(sv.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : (current.features?.saves ? 'Nothing saved yet.' : 'This game does not save progress.');
  } catch {}
}
$('resetSave').onclick = async () => {
  if (!current) return;
  const ok = await ask({ title: 'Reset your progress?', body: `Deletes your save for ${current.name}. High scores stay.`, okText: 'Reset', danger: true });
  if (!ok) return;
  await api('DELETE', `/api/games/${encodeURIComponent(current.id)}/save`).catch(() => {});
  openGame(current.id);
};
$('fsBtn').onclick = () => { try { const p = $('stage').requestFullscreen(); p && p.catch(() => {}); } catch {} };

// Messages from the game (sent by /sdk/wispwoods-sdk.js inside the game frame)
addEventListener('message', async (e) => {
  if (!frame || e.source !== frame.contentWindow) return;
  const d = e.data;
  if (!d || d.wispwoods !== 1 || typeof d.id !== 'number') return;
  const reply = (result, error) => frame && frame.contentWindow.postMessage({ wispwoods: 1, id: d.id, result, error }, '*');
  const id = encodeURIComponent(current.id);
  try {
    if (d.method === 'ready') return reply({ profile: me ? me.name : null });
    if (d.method === 'load') return reply((await api('GET', `/api/games/${id}/save`)).data);
    if (d.method === 'save') { const r = await api('PUT', `/api/games/${id}/save`, { data: d.arg }); $('pSaved').textContent = '✓ Progress saved'; renderSide(); return reply({ at: r.at }); }
    if (d.method === 'submitScore') { const r = await api('POST', `/api/games/${id}/scores`, { score: d.arg }); renderSide(); return reply({ best: r.score }); }
    if (d.method === 'getScores') { const rows = await api('GET', `/api/games/${id}/scores`); return reply(rows.slice(0, Math.max(1, Math.min(20, Number(d.arg) || 10))).map((r) => ({ profile: r.name, score: r.score, at: r.at }))); }
    reply(null, 'Unknown method');
  } catch (x) { reply(null, x.message); }
});

/* ---------- manage (admin) ---------- */
let adminGames = [], adminProfiles = [];
async function loadManage() {
  try { [adminGames, adminProfiles] = await Promise.all([api('GET', '/api/admin/games'), api('GET', '/api/admin/profiles')]); }
  catch (x) { $('gRows').innerHTML = `<tr><td colspan="5">${esc(x.message)}</td></tr>`; return; }
  renderManage();
}
const busy = new Map();
function renderManage() {
  $('gRows').innerHTML = adminGames.map((g) => {
    const b = busy.get(g.id), up = g.latest && g.latest !== g.version;
    const st = b ? `<span class="st busy">${esc(b)}</span>` : g.status ? `<span class="st up" title="${esc(g.status)}">${esc(g.status.slice(0, 60))}</span>` : g.pinned ? `<span class="st ok">Pinned to ${esc(g.pinned)}</span>` : up ? `<span class="st up">v${esc(g.latest)} available</span>` : '<span class="st ok">Up to date</span>';
    return `<tr><td><div style="display:flex;gap:12px;align-items:center"><span style="width:56px;height:36px;flex:none;border-radius:8px;overflow:hidden;display:block">${g.thumbnail ? `<img alt="" style="width:56px;height:36px;object-fit:cover;display:block" src="/games/${esc(g.id)}/${g.thumbnail.split('/').map(encodeURIComponent).join('/')}?v=${esc(g.version)}">` : artSvg(g.id, '', 'display:block;width:56px;height:36px')}</span><b>${esc(g.name)}</b></div></td>
      <td class="mono"><a href="https://github.com/${esc(g.repo)}" target="_blank" rel="noopener">${esc(g.repo)}</a></td><td>v${esc(g.version)}</td><td>${st}</td>
      <td><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn ${up && !b ? 'pri' : ''}" data-upd="${esc(g.id)}" ${b || g.pinned ? 'disabled' : ''}>Update</button><button class="btn bad" data-rm="${esc(g.id)}" ${b ? 'disabled' : ''}>Remove</button></div></td></tr>`;
  }).join('') || '<tr><td colspan="5" class="hint">No games yet. Add one from a GitHub repo link.</td></tr>';
  $('pRows').innerHTML = adminProfiles.map((p) => `<tr><td><div style="display:flex;gap:10px;align-items:center"><span class="chip" style="background:${esc(p.color)}">${esc(initials(p.name))}</span><b>${esc(p.name)}</b></div></td><td>${p.admin ? 'Admin' : 'Player'}</td><td>${p.hasEmail ? 'Linked' : '<span class="hint">None</span>'}</td>
    <td><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-rpw="${esc(p.id)}">Set new password</button>${me && p.id !== me.id ? `<button class="btn bad" data-rmp="${esc(p.id)}">Delete</button>` : ''}</div></td></tr>`).join('');
}
$('gRows').addEventListener('click', async (e) => {
  const u = e.target.closest('[data-upd]'), r = e.target.closest('[data-rm]');
  if (u) {
    const id = u.dataset.upd; busy.set(id, 'Downloading and unpacking…'); renderManage();
    try { const res = await api('POST', `/api/admin/games/${encodeURIComponent(id)}/update`); busy.set(id, res.updated ? `Updated to v${res.version}` : 'Already up to date'); renderManage(); await sleep(1200); }
    catch (x) { busy.set(id, x.message); renderManage(); await sleep(2500); }
    busy.delete(id); loadManage();
  }
  if (r) {
    const g = adminGames.find((x) => x.id === r.dataset.rm);
    const ok = await ask({ title: `Remove ${g.name}?`, body: 'Deletes the game files from Wispwoods. You can add it again from its repo link.', okText: 'Remove', danger: true, check: 'Keep everyone’s saves and high scores' });
    if (!ok) return;
    try { await api('DELETE', `/api/admin/games/${encodeURIComponent(g.id)}${ok.checked ? '?keep=1' : ''}`); } catch (x) { await ask({ title: 'Could not remove it', body: x.message }); }
    loadManage();
  }
});
$('pRows').addEventListener('click', async (e) => {
  const a = e.target.closest('[data-rpw]'), d = e.target.closest('[data-rmp]');
  if (a) {
    const p = adminProfiles.find((x) => x.id === a.dataset.rpw);
    const r = await ask({ title: `New password for ${p.name}`, body: 'They will be signed out on every device.', okText: 'Set password', input: 'New password' });
    if (!r) return;
    try { await api('POST', `/api/admin/profiles/${encodeURIComponent(p.id)}/password`, { password: r.value }); a.textContent = 'Password set ✓'; }
    catch (x) { await ask({ title: 'Could not set it', body: x.message }); }
  }
  if (d) {
    const p = adminProfiles.find((x) => x.id === d.dataset.rmp);
    const ok = await ask({ title: `Delete ${p.name}?`, body: 'Their saves and high scores are deleted too. This cannot be undone.', okText: 'Delete', danger: true });
    if (!ok) return;
    try { await api('DELETE', `/api/admin/profiles/${encodeURIComponent(p.id)}`); await refreshState(); } catch (x) { await ask({ title: 'Could not delete', body: x.message }); }
    loadManage();
  }
});
$('checkAll').onclick = async () => {
  const b = $('checkAll'); b.disabled = true; b.textContent = 'Checking GitHub…';
  try { await api('POST', '/api/admin/games/check'); } catch (x) { await ask({ title: 'Check failed', body: x.message }); }
  b.disabled = false; b.textContent = '⟳ Check for updates'; loadManage();
};

/* ---------- add game (admin) ---------- */
$('addForm').onsubmit = async (e) => {
  e.preventDefault();
  const out = $('addOut'), url = $('url').value.trim(), btn = $('addForm').querySelector('button[type=submit]');
  if (!url) return;
  btn.disabled = true;
  out.innerHTML = '<div class="panel checks"><div class="ck"><i>…</i>Finding the release on GitHub, downloading and checking game.zip…</div></div>';
  try {
    const r = await api('POST', '/api/admin/games/inspect', { url });
    const m = r.manifest, mb = (r.size / 1e6).toFixed(1);
    const rows = [['Repo found', r.repo], [r.pinned ? 'Release (pinned)' : 'Latest release', r.tag], ['Zip found', `${r.asset} · ${mb} MB`], ['index.html at the top of the zip', '']];
    if (!m.generated) rows.push(['game.json valid', `${m.id} · v${m.version}`]);
    out.innerHTML = `<div class="panel checks">${rows.map(([a, b]) => `<div class="ck"><i style="color:#8FEBBE">✓</i>${esc(a)}<span class="d">${esc(b)}</span></div>`).join('')}${r.warnings.map((w) => `<div class="ck"><i style="color:var(--amber)">!</i>${esc(w)}</div>`).join('')}</div>
      <div class="panel prev" style="margin-top:20px">${m.thumbnail ? `<img class="thumb" alt="" style="object-fit:cover;width:220px" src="/api/admin/staging/${esc(r.stage)}/thumb">` : artSvg(m.id)}
        <div style="flex:1 1 240px;padding:18px 20px;display:flex;flex-direction:column;gap:8px"><span class="eyebrow">${m.generated ? 'HOW IT WILL APPEAR' : 'PREVIEW FROM game.json'}</span>${m.generated
          ? `<div class="field"><label for="gName">Name</label><input class="inp" id="gName" maxlength="60" value="${esc(m.name)}"></div><div class="field"><label for="gDesc">Description</label><input class="inp" id="gDesc" maxlength="300" value="${esc(m.description)}" placeholder="One or two sentences for the library card"></div>`
          : `<h2 style="font-family:Nunito;font-size:22px">${esc(m.name)}</h2><p class="hint" style="margin:0">${esc(m.description)}</p>`}
        <div class="tags">${featTags(m).map((f) => `<span class="tag">${esc(f)}</span>`).join('')}</div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:6px"><button class="btn pri" id="inst">${r.existing ? 'Replace installed version' : 'Install game'}</button><span class="hint">Nothing from the repo runs on the server.</span></div></div></div>`;
    $('inst').onclick = async () => {
      $('inst').disabled = true; $('inst').textContent = 'Installing…';
      const edits = m.generated ? { name: $('gName').value, description: $('gDesc').value } : {};
      try { await api('POST', '/api/admin/games/install', { stage: r.stage, ...edits }); go('library'); }
      catch (x) { $('inst').disabled = false; $('inst').textContent = 'Install game'; out.insertAdjacentHTML('beforeend', `<p class="hint" style="color:var(--bad)">${esc(x.message)}</p>`); }
    };
  } catch (x) {
    out.innerHTML = `<div class="panel checks"><div class="ck"><i style="color:var(--bad)">✕</i>${esc(x.message)}</div></div>`;
  } finally { btn.disabled = false; }
};

/* ---------- start ---------- */
(async () => {
  try { await refreshState(); } catch (x) { $('plist').innerHTML = `<p class="pill">${esc(x.message)}</p>`; }
  if (state.setup) return go('create');
  if (state.me) { signedIn(state.me); return go('library'); }
  go('picker');
})();
}
