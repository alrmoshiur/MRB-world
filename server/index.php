<?php
// MRB World — restricted admin dashboard. Shows a login screen until the admin password is entered.
declare(strict_types=1);
session_name('mrbadmin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off']);
session_start();
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');
$admin = !empty($_SESSION['admin']);
?><!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>MRB World Admin</title>
<style>
  :root { --bg: #f4f7fb; --card: #fff; --ink: #1f2a37; --soft: #6b7785; --line: #e3e8ef; --acc: #2f80ed; --ok: #2e9b4f; --bad: #d64545; }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #10151c; --card: #18202a; --ink: #e8edf3; --soft: #93a0ae; --line: #2a3542; --acc: #5ea2ff; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  header { padding: 18px 16px 8px; max-width: 1200px; margin: auto; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; }
  h1 { margin: 0; font-size: 24px; }
  main { max-width: 1200px; margin: auto; padding: 0 16px 40px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px; }
  input, select { font: inherit; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); color: var(--ink); }
  button { font: inherit; padding: 8px 14px; border-radius: 10px; border: 0; background: var(--acc); color: #fff; cursor: pointer; }
  button.ghost { background: transparent; color: var(--soft); border: 1px solid var(--line); }
  .login { max-width: 360px; margin: 12vh auto; display: grid; gap: 12px; text-align: center; }
  .err { color: var(--bad); font-size: 13px; min-height: 18px; }
  .stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin: 12px 0; }
  .stat b { display: block; font-size: 22px; }
  .stat span { font-size: 12px; color: var(--soft); }
  .tabs { display: flex; gap: 6px; margin: 8px 0; flex-wrap: wrap; }
  .tabs button { background: var(--card); color: var(--ink); border: 1px solid var(--line); }
  .tabs button.on { background: var(--acc); color: #fff; }
  .cols { display: grid; grid-template-columns: 2fr 1fr; gap: 14px; }
  @media (max-width: 860px) { .cols { grid-template-columns: 1fr; } }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 7px 6px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { font-size: 12px; color: var(--soft); }
  tr.p { cursor: pointer; }
  tr.p:hover { background: var(--bg); }
  .dead { color: var(--soft); }
  .tbl { max-height: 620px; overflow: auto; }
  .small { font-size: 12px; color: var(--soft); }
  .news div { padding: 6px 0; border-bottom: 1px solid var(--line); font-size: 14px; }
  .news small { color: var(--soft); display: block; font-size: 11px; }
  dialog { border: 0; border-radius: 16px; background: var(--card); color: var(--ink); width: min(640px, 95vw); padding: 18px; }
  dialog::backdrop { background: rgba(0,0,0,.45); }
  .kv { display: grid; grid-template-columns: 150px 1fr; gap: 4px 10px; font-size: 14px; }
  .kv span { color: var(--soft); }
  a.pl { color: var(--acc); cursor: pointer; text-decoration: none; margin-right: 6px; }
  .bar { height: 10px; background: var(--line); border-radius: 6px; overflow: hidden; }
  .bar i { display: block; height: 100%; background: var(--acc); }
</style>
</head>
<body>
<?php if (!$admin): ?>
<form class="card login" id="login">
  <div style="font-size:42px">🔒</div>
  <h1>MRB World Admin</h1>
  <p class="small">This area is restricted. Enter the admin password.</p>
  <input type="password" id="pw" placeholder="Password" autocomplete="current-password" required autofocus>
  <button>Log in</button>
  <div class="err" id="err"></div>
</form>
<script>
document.getElementById('login').addEventListener('submit', async e => {
  e.preventDefault();
  const r = await fetch('api.php?action=login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: document.getElementById('pw').value }) });
  const j = await r.json().catch(() => ({}));
  if (j.ok) location.reload(); else document.getElementById('err').textContent = j.error || 'Login failed';
});
</script>
<?php else: ?>
<header>
  <h1>🏘️ <a href="#" id="home" style="color:inherit;text-decoration:none">MRB World</a> <span id="townName" class="small"></span> <small id="date" class="small"></small></h1>
  <div style="display:flex;gap:8px;align-items:center"><button class="ghost" id="allBtn">📋 All profiles</button><button class="ghost" id="logout">Log out</button></div>
</header>
<main>
  <div id="profiles"></div>
  <div id="townView" style="display:none">
    <div class="stats" id="stats"></div>
    <div class="tabs" id="tabs">
      <button data-t="overview" class="on">📊 Overview</button><button data-t="gov">🏛️ Government</button><button data-t="market">🛒 Market</button>
      <button data-t="citizens">👥 Citizens</button><button data-t="enterprises">🏢 Enterprises</button><button data-t="permits">📝 Permits</button>
      <button data-t="properties">🏠 Properties</button><button data-t="ledger">📜 Ledger</button><button data-t="admin">⚙️ Profile</button>
    </div>
    <div class="cols">
      <div class="card" id="panel"></div>
      <div class="card news"><b>📰 Town news</b><div id="news"></div></div>
    </div>
  </div>
</main>
<dialog id="dlg"></dialog>
<script>
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = v => (+v || 0).toLocaleString('en-IN');
const tk = v => v == null ? '—' : '৳' + num(v);
let town = new URLSearchParams(location.search).get('town') || '', tab = 'overview', q = '', filter = 'alive', sort = 'age', meta = {};
async function api(action, params = {}, body) {
  const r = await fetch('api.php?' + new URLSearchParams({ action, id: town, ...params }), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (r.status === 401) location.reload();
  if (!j.ok) throw new Error(j.error || 'Server error');
  return j;
}
function ago(t) { const d = (Date.now() - new Date(t.replace(' ', 'T') + 'Z')) / 60000; return d < 2 ? 'now' : d < 60 ? Math.round(d) + ' min ago' : d < 1440 ? Math.round(d / 60) + ' h ago' : Math.round(d / 1440) + ' days ago'; }
/* ---------- all profiles ---------- */
async function showProfiles() {
  town = ''; history.replaceState(null, '', location.pathname);
  $('townView').style.display = 'none'; $('profiles').style.display = ''; $('townName').textContent = ''; $('date').textContent = '';
  const { towns } = await api('admin_towns');
  const addr = location.origin + location.pathname.replace(/index\.php$/, '').replace(/\/$/, '');
  const live = towns.filter(t => (Date.now() - new Date(t.updated_at.replace(' ', 'T') + 'Z')) < 10 * 60000).length;
  $('profiles').innerHTML = `<div class="stats"><div class="card stat">📋<b>${towns.length}</b><span>Game profiles</span></div><div class="card stat">🟢<b>${live}</b><span>Live now (10 min)</span></div>
    <div class="card stat">👥<b>${num(towns.reduce((a, t) => a + (+t.population || 0), 0))}</b><span>Citizens in all towns</span></div><div class="card stat">🗄️<b>${num(towns.reduce((a, t) => a + (+t.records || 0), 0))}</b><span>Citizen records</span></div></div>
    <div class="card">${towns.length ? `<input id="pq" placeholder="Search Game ID or town…" style="width:100%;margin-bottom:8px"><div class="tbl"><table><thead><tr><th>Game ID</th><th>Town</th><th>Game date</th><th>People</th><th>Treasury</th><th>Food</th><th>Happy</th><th>Businesses</th><th>Created</th><th>Last sync</th></tr></thead><tbody id="ptb">${towns.map(t => `<tr class="p tw" data-town="${esc(t.id)}" data-s="${esc((t.id + ' ' + t.name).toLowerCase())}"><td style="font-family:monospace">${esc(t.id)}</td><td><b>${esc(t.name)}</b><div class="small">Level ${t.summary.level ?? '–'}</div></td><td>${esc(t.game_date || '—')}</td><td>${num(t.population)}<div class="small">${num(t.records)} records</div></td><td>${tk(t.summary.treasuryTaka)}</td><td>${t.summary.food != null ? t.summary.food + '%' : '—'}</td><td>${t.summary.happiness != null ? t.summary.happiness + '%' : '—'}</td><td>${t.summary.enterprises ?? '—'}</td><td class="small">${esc(t.created_at.slice(0, 10))}</td><td class="small">${ago(t.updated_at)}</td></tr>`).join('')}</tbody></table></div>`
      : `<h2 style="margin-top:0">📱 No game profiles yet</h2><p>In the MRB World app open <b>⚙️ Settings › ☁️ Online database</b> and tap <b>⚡ Auto connect to database</b>. The game creates its own profile (Game ID + secret key) here.</p><p class="small">Server address used by the app: <code>${esc(addr)}</code></p>`}</div>`;
  const pq = $('pq'); if (pq) pq.oninput = () => { const v = pq.value.toLowerCase(); document.querySelectorAll('#ptb tr').forEach(r => r.style.display = r.dataset.s.includes(v) ? '' : 'none'); };
}
/* ---------- one profile ---------- */
async function openTown(id) {
  town = id; history.replaceState(null, '', '?town=' + encodeURIComponent(id));
  $('profiles').style.display = 'none'; $('townView').style.display = '';
  await refresh();
}
async function refresh() {
  if (!town) return;
  const [t, n] = await Promise.all([api('town'), api('news', { limit: 80 })]);
  meta = t.town.meta || {};
  const m = meta;
  $('townName').textContent = `${t.town.name} · ${t.town.id}`; $('date').textContent = (t.town.game_date || '') + ' · synced ' + ago(t.town.updated_at);
  const st = [['👥', num(m.population), 'Living citizens'], ['🧒', num(m.children), 'Children'], ['💼', `${num(m.employed)}`, 'Employed'], ['🔎', num(m.unemployed), 'Unemployed'],
    ['🏛️', tk(m.treasuryTaka), 'Treasury'], ['🍚', m.market ? m.market.foodNeedsMet + '%' : '—', 'Food needs met'], ['😄', (m.happiness || 0) + '%', 'Happiness'],
    ['🏢', m.enterprises ?? '–', 'Private businesses'], ['🗺️', m.privateLandTiles ?? '–', 'Private land tiles'], ['⚰️', num(m.deceased), 'Deceased']];
  $('stats').innerHTML = st.map(([i, v, l]) => `<div class="card stat">${i}<b>${v ?? 0}</b><span>${l}</span></div>`).join('');
  $('news').innerHTML = n.news.map(x => `<div><small>${esc(x.date)}</small>${esc(x.text)}</div>`).join('');
  await renderTab();
}
const kvTable = (o, money) => `<table><tbody>${Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${esc(k)}</td><td style="text-align:right">${money ? tk(v) : esc(v)}</td></tr>`).join('') || '<tr><td class="small">—</td></tr>'}</tbody></table>`;
/* ---------- history charts (one point per game month, kept by the server) ---------- */
function spark(rows, key, label, color, fmt) {
  const pts = rows.map(r => +r[key]).filter(v => !isNaN(v));
  if (pts.length < 2) return '';
  const W = 520, H = 110, min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
  const d = pts.map((v, i) => `${(i / (pts.length - 1) * W).toFixed(1)},${(H - 8 - (v - min) / span * (H - 20)).toFixed(1)}`).join(' ');
  return `<div class="card" style="padding:8px 10px;margin:0"><div><b>${label}</b> <span class="small">${fmt(pts[0])} → <b>${fmt(pts[pts.length - 1])}</b></span></div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:110px"><polyline fill="none" stroke="${color}" stroke-width="2.5" points="${d}"/></svg>
    <div class="small" style="display:flex;justify-content:space-between"><span>${esc(rows[0].game_date || '')}</span><span>${esc(rows[rows.length - 1].game_date || '')}</span></div></div>`;
}
function charts(rows, total) {
  if (!rows || rows.length < 2) return '<p class="small">The history fills up as the game syncs (one point per game month).</p>';
  return `<p class="small">📈 History kept by the server: ${num(total)} game months.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;margin-bottom:12px">
    ${spark(rows, 'population', '👥 Population', '#2e86de', num)}${spark(rows, 'treasury', '🏛️ Treasury', '#27ae60', tk)}
    ${spark(rows, 'businesses', '🏢 Private businesses', '#e67e22', num)}${spark(rows, 'food', '🍚 Food needs met %', '#c0392b', v => v + '%')}</div>`;
}
async function renderTab() {
  const P = $('panel'), m = meta;
  if (tab === 'overview') {
    const rows = [['Town', m.town], ['Game date', m.date], ['Level', m.level], ['Population', num(m.population)], ['Men / women', `${num(m.men)} / ${num(m.women)}`], ['Children / seniors', `${num(m.children)} / ${num(m.seniors)}`],
      ['Couples', num(m.couples)], ['Homeless', num(m.homeless)], ['Citizens’ savings', tk((m.wealth || 0) * 250)], ['Self-employed', m.selfEmployed ?? '—'], ['Cars', m.cars ?? '—'],
      ['Land price / tile', tk(m.landPriceTaka)], ['Government land', m.governmentLandTiles ?? '—'], ['Births / deaths / marriages', m.stats ? `${num(m.stats.births)} / ${num(m.stats.deaths)} / ${num(m.stats.marriages)}` : '—'],
      ['Homes built / sold', m.stats ? `${num(m.stats.housesBuilt)} / ${num(m.stats.housesSold)}` : '—']];
    P.innerHTML = `<h3 style="margin-top:0">📊 ${esc(m.town || '')}</h3><div id="charts" class="small">Loading the town's history…</div><div class="kv">${rows.map(([k, v]) => `<span>${k}</span><div>${esc(v ?? '—')}</div>`).join('')}</div>`;
    if (m.familyLines && m.familyLines.length) P.insertAdjacentHTML('beforeend', `<h3>🏆 Family lines, richest first</h3><div class="tbl"><table><thead><tr><th>#</th><th>Family</th><th>Members</th><th>Total wealth</th><th>Per member</th><th>Businesses</th><th>Land tiles</th></tr></thead><tbody>${m.familyLines.map((c, i) => `<tr><td>${['🥇', '🥈', '🥉'][i] || i + 1}</td><td><b>${c.newLine ? '🌱 ' : ''}${esc(c.name)}</b></td><td>${num(c.members)}</td><td>${tk(c.wealthTaka)}</td><td>${tk(Math.round(c.wealthTaka / Math.max(1, c.members)))}</td><td>${num(c.businesses)}</td><td>${num(c.landTiles)}</td></tr>`).join('')}</tbody></table></div>`);
    api('history').then(h => { const el = $('charts'); if (el) el.innerHTML = charts(h.history, h.total); }).catch(e => { const el = $('charts'); if (el) el.textContent = 'History: ' + e.message + ' (upload the new api.php and schema.sql)'; });
  } else if (tab === 'gov') {
    const b = m.budgetLastMonth || {}, y = m.budgetThisYear || {}, r = m.taxRates || {};
    P.innerHTML = `<h3 style="margin-top:0">🏛️ Government</h3><div class="stats"><div class="card stat">🏛️<b>${tk(m.treasuryTaka)}</b><span>Treasury</span></div><div class="card stat">📥<b>${tk(b.income)}</b><span>Income last month</span></div>
      <div class="card stat">📤<b>${tk(b.spending)}</b><span>Spending last month</span></div><div class="card stat">🧾<b>${tk(b.vat)}</b><span>VAT last month</span></div><div class="card stat">📆<b>${tk(y.income)} / ${tk(y.spending)}</b><span>This year in / out</span></div></div>
      <div class="cols" style="grid-template-columns:1fr 1fr"><div><b>Income last month</b>${kvTable(b.incomeByKind, true)}</div><div><b>Spending last month</b>${kvTable(b.spendingByKind, true)}</div></div>
      <p><b>Tax rates</b> · income ${r.income ?? '–'}% · VAT ${r.vat ?? '–'}% · business ${r.business ?? '–'}% · property ${r.property ?? '–'}% · land ${r.land ?? '–'}% · stamp ${r.stamp ?? '–'}% · import duty ${r.duty ?? '–'}% · loans ${r.loanRate ?? 10}%</p>`;
  } else if (tab === 'market') {
    const mk = m.market || {};
    P.innerHTML = `<h3 style="margin-top:0">🛒 Market</h3><div class="stats"><div class="card stat">🍚<b>${mk.foodNeedsMet ?? '—'}%</b><span>Food needs met</span></div><div class="card stat">🌾<b>${mk.foodGrownHere ?? '—'}%</b><span>Food grown here</span></div>
      <div class="card stat">📦<b>${tk(mk.importsTaka)}</b><span>Imports / month</span></div><div class="card stat">🚢<b>${tk(mk.exportsTaka)}</b><span>Exports / month</span></div></div>
      ${mk.shortages && mk.shortages.length ? `<p><b>Short:</b> ${mk.shortages.map(esc).join(', ')}</p>` : ''}<b>Prices (৳ per unit)</b>${kvTable(mk.pricesTaka, true)}`;
  } else if (tab === 'citizens') {
    const { citizens } = await api('citizens', { filter, sort, q, limit: 5000 });
    P.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap"><input id="q" placeholder="Search name or account…" value="${esc(q)}" style="flex:1">
      <select id="f"><option value="alive">Living</option><option value="dead">Deceased</option><option value="all">Everyone</option></select>
      <select id="s"><option value="age">Oldest</option><option value="young">Youngest</option><option value="name">Name</option><option value="rank">Richest</option><option value="land">Most land</option></select></div>
      <div class="small">${citizens.length} people · tap anyone for the full record</div>
      <div class="tbl"><table><thead><tr><th>Name</th><th>Age</th><th>Class</th><th>Job</th><th>Pay / month</th><th>Cash</th><th>Net worth</th><th>Land</th></tr></thead><tbody>${citizens.map(p => `<tr class="p ${+p.alive ? '' : 'dead'}" data-id="${p.id}"><td>${p.gender === 'male' ? '♂' : '♀'} ${esc(p.first + ' ' + p.last)}</td><td>${p.age}</td><td>${esc(p.wealthClass || '')}${p.wealthRank ? ` <span class="small">#${p.wealthRank}</span>` : ''}</td><td>${esc(p.job || '—')}<div class="small">${esc(p.activity || '')}</div></td><td>${+p.monthlyPayTaka ? tk(p.monthlyPayTaka) : '—'}</td><td>${tk(p.cashTaka)}</td><td>${tk(p.netWorthTaka)}</td><td>${+p.landTiles || 0}</td></tr>`).join('')}</tbody></table></div>`;
    $('f').value = filter; $('s').value = sort;
    $('q').oninput = () => { q = $('q').value; clearTimeout(window.qt); window.qt = setTimeout(renderTab, 350); };
    $('f').onchange = () => { filter = $('f').value; renderTab(); }; $('s').onchange = () => { sort = $('s').value; renderTab(); };
  } else if (tab === 'enterprises') {
    const { enterprises } = await api('enterprises');
    P.innerHTML = `<div class="tbl"><table><thead><tr><th>Business</th><th>Owner</th><th>Staff</th><th>Revenue/yr</th><th>Profit/yr</th><th>Value</th></tr></thead><tbody>${enterprises.map(e => `<tr><td>${esc(e.name)}<div class="small">${esc(e.type)} · since ${esc(e.founded)} · ${esc(e.status)}</div></td><td><a class="pl" data-id="${e.ownerId}">${esc(e.owner)}</a></td><td>${e.employees}</td><td>${tk(e.revenue * 250)}</td><td>${tk(e.profit * 250)}</td><td>${tk(e.value * 250)}</td></tr>`).join('') || '<tr><td colspan="6" class="small">No private businesses yet.</td></tr>'}</tbody></table></div>`;
  } else if (tab === 'permits') {
    const { permits } = await api('permits');
    P.innerHTML = `<p class="small">Permits are approved or rejected in the game (📝 Permits Office).</p><div class="tbl"><table><thead><tr><th>#</th><th>Project</th><th>Applicant</th><th>Investment</th><th>Jobs</th><th>Applied</th><th>Status</th></tr></thead><tbody>${permits.map(x => `<tr><td>${x.id}</td><td>${esc(x.name)}<div class="small">${esc(x.type)}</div></td><td><a class="pl" data-id="${x.applicantId}">${esc(x.applicant)}</a></td><td>${tk(x.investment * 250)}</td><td>${x.jobs}</td><td>${esc(x.applied)}</td><td>${esc(x.status)}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (tab === 'properties') {
    const { properties } = await api('properties');
    P.innerHTML = `<div class="tbl"><table><thead><tr><th>#</th><th>Type</th><th>Owner</th><th>Residents</th><th>Value</th><th>For sale</th></tr></thead><tbody>${properties.map(x => `<tr><td>${x.id}</td><td>${esc(x.type)}</td><td>${x.ownerId ? `<a class="pl" data-id="${x.ownerId}">${esc(x.owner)}</a>` : esc(x.owner)}</td><td>${x.residents}/${x.capacity}</td><td>${tk(x.value * 250)}</td><td>${+x.forSale ? tk(x.forSale * 250) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (tab === 'ledger') {
    const { ledger } = await api('ledger', { limit: 400 });
    P.innerHTML = `<div class="tbl"><table><thead><tr><th>Type</th><th>From</th><th>To</th><th>Amount</th><th>Note</th></tr></thead><tbody>${ledger.map(x => `<tr><td>${esc(x.type)}</td><td>${esc(x.from)}</td><td>${esc(x.to)}</td><td>${tk(x.amount * 250)}</td><td class="small">${esc(x.note)}</td></tr>`).join('')}</tbody></table></div>`;
  } else {
    P.innerHTML = `<h3 style="margin-top:0">⚙️ Game profile</h3><div class="kv"><span>Game ID</span><div style="font-family:monospace">${esc(town)}</div><span>Town</span><div>${esc(m.town || '')}</div></div>
      <p class="small">The secret key is stored only as a hash and cannot be shown. If the player lost it, create a new one and give it to them; the old key stops working and the game must load the profile with the new key.</p>
      <p><button id="rekey">🔑 Create a new secret key</button> <button id="del" style="background:var(--bad)">🗑️ Delete this profile</button></p><div id="adminOut"></div>`;
    $('rekey').onclick = async () => { if (!confirm('Create a new secret key for ' + town + '?')) return; const j = await api('admin_rekey', {}, {}); $('adminOut').innerHTML = `<div class="card">New secret key for <b>${esc(j.town_id)}</b>: <b style="font-family:monospace;font-size:18px">${esc(j.token)}</b></div>`; };
    $('del').onclick = async () => { if (!confirm('Delete ' + town + ' and all its citizens? This cannot be undone.')) return; await api('admin_delete', {}, {}); showProfiles(); };
  }
}
async function person(cid) {
  if (!cid || cid === 'null') return;
  const { citizen: c } = await api('citizen', { cid });
  const rel = c.relatives || {}, x = c.full || {};
  const link = id => id && rel[id] ? `<a class="pl" data-id="${id}">${esc(rel[id].name)}</a>` : '—';
  const tr = (c.traits || '').split('/');
  const tn = ['Ambition', 'Thrift', 'Intelligence', 'Sociability', 'Risk-taking'];
  const spent = Array.isArray(x.spentM) ? x.spentM.reduce((a, v) => a + v, 0) * 250 : null;
  $('dlg').innerHTML = `<h2 style="margin:0 0 4px">${esc(c.first_name + ' ' + c.last_name)} <span class="small">#${c.cid}</span></h2>
    <p style="margin:0 0 12px" class="small">${c.gender} · ${+c.alive ? c.age + ' years old' : 'died ' + esc(c.died_label) + ' aged ' + c.age} · born ${esc(c.born_label)} · ${esc(c.wealth_class || '')}${c.wealth_rank ? ' · rank #' + c.wealth_rank : ''}</p>
    <div class="kv">
      ${+c.alive ? `<span>Now</span><div>${esc(c.activity || '')}</div><span>Wish</span><div>${esc(c.wish || '')}</div><span>Mood</span><div>${c.mood ?? '–'}%</div>` : ''}
      <span>Spouse</span><div>${link(c.spouse_id)}</div><span>Father</span><div>${link(c.father_id)}</div><span>Mother</span><div>${link(c.mother_id)}</div>
      <span>Children</span><div>${(c.children || []).map(link).join(' ') || '—'}</div><span>Job</span><div>${esc(c.job || '—')}${c.employer ? ' · ' + esc(c.employer) : ''}</div><span>Education</span><div>${esc(c.education)}</div>
      <span>Pay</span><div>${+c.monthly_pay_taka ? tk(c.monthly_pay_taka) + '/month' : '—'}</div>${spent != null ? `<span>Spending</span><div>${tk(Math.round(spent))}/month · food ${x.fed != null ? Math.round(x.fed * 100) + '%' : '—'}</div>` : ''}
      <span>Bank account</span><div>${esc(c.account_no)}</div><span>Cash</span><div>${tk(c.cash_taka)}</div><span>Net worth</span><div>${tk(c.net_worth_taka)}</div>
      <span>Land</span><div>${c.land_tiles || 0} tiles · ${tk(c.land_value_taka)}</div>${x.loan ? `<span>Bank loan</span><div>${tk(Math.round(x.loan * 250))}</div>` : ''}${x.bond ? `<span>Government bonds</span><div>${tk(Math.round(x.bond * 250))}</div>` : ''}
      <span>Earned / taxes</span><div>${tk(c.earned * 250)} / ${tk(c.tax_paid * 250)}</div><span>Vehicle</span><div>${esc(c.vehicle || '—')}</div><span>Home</span><div>${esc(c.home || '—')}</div>
    </div>
    ${tr.length === 5 ? `<h3>Personality</h3>${tn.map((n, i) => `<div style="display:grid;grid-template-columns:110px 1fr 30px;gap:8px;align-items:center;font-size:13px"><span>${n}</span><div class="bar"><i style="width:${tr[i]}%"></i></div><span>${tr[i]}</span></div>`).join('')}` : ''}
    ${c.story && c.story.length ? `<h3>Life story</h3>${c.story.slice().reverse().map(e => `<div style="font-size:13px;padding:3px 0">• ${esc(e[1])}</div>`).join('')}` : ''}
    <p style="text-align:right"><button onclick="dlg.close()">Close</button></p>`;
  if (!$('dlg').open) $('dlg').showModal();
}
document.addEventListener('click', e => {
  const tw = e.target.closest('tr.tw[data-town]'); if (tw) { openTown(tw.dataset.town); return; }
  const tr = e.target.closest('tr.p[data-id]'); if (tr) person(tr.dataset.id);
  const a = e.target.closest('a.pl[data-id]'); if (a) { e.preventDefault(); person(a.dataset.id); }
  const t = e.target.closest('#tabs button'); if (t) { tab = t.dataset.t; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b === t)); renderTab(); }
});
$('home').onclick = e => { e.preventDefault(); showProfiles(); };
$('allBtn').onclick = () => showProfiles();
$('logout').onclick = async () => { await fetch('api.php?action=logout'); location.reload(); };
(town ? openTown(town) : showProfiles()).catch(e => { $('profiles').textContent = e.message; });
setInterval(() => { if ($('dlg').open || document.activeElement.id === 'q' || document.activeElement.id === 'pq') return; (town ? refresh() : showProfiles()).catch(() => {}); }, 30000);
</script>
<?php endif; ?>
</body>
</html>
