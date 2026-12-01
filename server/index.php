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
  <h1>🏘️ <span id="townName">MRB World</span> <small id="date" class="small"></small></h1>
  <div style="display:flex;gap:8px;align-items:center"><select id="town"></select><button class="ghost" id="logout">Log out</button></div>
</header>
<main>
  <div class="stats" id="stats"></div>
  <div class="tabs" id="tabs">
    <button data-t="citizens" class="on">👥 Citizens</button><button data-t="enterprises">🏢 Enterprises</button>
    <button data-t="permits">📝 Permits</button><button data-t="properties">🏠 Properties</button><button data-t="ledger">📜 Ledger</button>
  </div>
  <div class="cols">
    <div class="card" id="panel"></div>
    <div class="card news"><b>📰 Town news</b><div id="news"></div></div>
  </div>
</main>
<dialog id="dlg"></dialog>
<script>
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = v => (+v || 0).toLocaleString();
let town = new URLSearchParams(location.search).get('town') || localStorage.getItem('mrbTown') || '', tab = 'citizens', q = '', filter = 'alive', sort = 'age';
async function api(action, params = {}) {
  const r = await fetch('api.php?' + new URLSearchParams({ action, id: town, ...params }));
  const j = await r.json();
  if (r.status === 401) location.reload();
  if (!j.ok) throw new Error(j.error || 'Server error');
  return j;
}
async function loadTowns() {
  const { towns } = await api('towns');
  if (!town && towns[0]) town = towns[0].id;
  $('town').innerHTML = towns.map(t => `<option value="${t.id}" ${t.id === town ? 'selected' : ''}>${esc(t.name)} · ${t.population} people</option>`).join('') || '<option>No towns yet</option>';
  if (!towns.length) {
    const addr = location.origin + location.pathname.replace(/index\.php$/, '').replace(/\/$/, '');
    $('stats').innerHTML = '';
    $('panel').innerHTML = `<h2 style="margin-top:0">📱 Connect your game</h2>
      <p>No town has been connected yet. In the MRB World app open <b>⚙️ Settings › ☁️ Online database › MRB Server (MySQL)</b> and enter:</p>
      <p><b>Server address</b><br><input readonly value="${esc(addr)}" style="width:100%;font-size:17px" onclick="this.select()"></p>
      <p><b>Admin password</b><br>the same password you used to log in here.</p>
      <p>Tap <b>🩺 Test connection</b> — it should say “database OK” — then <b>🔗 Connect &amp; upload</b>. Your town appears here within a minute.</p>`;
    $('news').innerHTML = '';
  }
}
async function refresh() {
  if (!town) { await loadTowns(); if (!town) return; }
  localStorage.setItem('mrbTown', town);
  const [t, n] = await Promise.all([api('town'), api('news', { limit: 80 })]);
  const m = t.town.meta || {};
  $('townName').textContent = t.town.name; $('date').textContent = (t.town.game_date || '') + ' · updated ' + t.town.updated_at + ' UTC';
  const st = [['👥', m.population, 'Living citizens'], ['👨', m.men, 'Men'], ['👩', m.women, 'Women'], ['🧒', m.children, 'Children'], ['👴', m.seniors, 'Seniors'],
    ['💍', m.couples, 'Couples'], ['💼', m.employed, 'Employed'], ['🔎', m.unemployed, 'Unemployed'], ['🏚️', m.homeless, 'Homeless'], ['⚰️', m.deceased, 'Deceased'],
    ['💰', num(m.wealth), 'Citizens’ savings'], ['🏛️', num(m.taxPerMin) + '/min', 'Tax income'], ['😄', (m.happiness || 0) + '%', 'Happiness'],
    ['🚗', m.cars ?? '–', 'Cars'], ['🏢', m.enterprises ?? '–', 'Private enterprises']];
  $('stats').innerHTML = st.map(([i, v, l]) => `<div class="card stat">${i}<b>${v ?? 0}</b><span>${l}</span></div>`).join('');
  $('news').innerHTML = n.news.map(x => `<div><small>${esc(x.date)}</small>${esc(x.text)}</div>`).join('');
  await renderTab();
}
async function renderTab() {
  const P = $('panel');
  if (tab === 'citizens') {
    const { citizens } = await api('citizens', { filter, sort, q, limit: 3000 });
    P.innerHTML = `<div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap"><input id="q" placeholder="Search name or account…" value="${esc(q)}" style="flex:1">
      <select id="f"><option value="alive">Living</option><option value="dead">Deceased</option><option value="all">Everyone</option></select>
      <select id="s"><option value="age">Oldest</option><option value="young">Youngest</option><option value="name">Name</option><option value="wealth">Richest</option><option value="land">Most land</option></select></div>
      <div class="small">${citizens.length} people</div>
      <div class="tbl"><table><thead><tr><th>Name</th><th>Age</th><th>Class</th><th>Job</th><th>Now</th><th>Net worth</th></tr></thead><tbody>${citizens.map(p => `<tr class="p ${+p.alive ? '' : 'dead'}" data-id="${p.id}"><td>${p.gender === 'male' ? '♂' : '♀'} ${esc(p.first + ' ' + p.last)}</td><td>${p.age}</td><td>${esc(p.wealthClass || '')}</td><td>${esc(p.job || '—')}</td><td class="small">${esc(p.activity || '')}</td><td>${p.netWorthTaka ? '৳' + num(p.netWorthTaka) : num(p.netWorth)}</td></tr>`).join('')}</tbody></table></div>`;
    $('f').value = filter; $('s').value = sort;
    $('q').oninput = () => { q = $('q').value; clearTimeout(window.qt); window.qt = setTimeout(renderTab, 350); };
    $('f').onchange = () => { filter = $('f').value; renderTab(); }; $('s').onchange = () => { sort = $('s').value; renderTab(); };
  } else if (tab === 'enterprises') {
    const { enterprises } = await api('enterprises');
    P.innerHTML = `<div class="tbl"><table><thead><tr><th>Business</th><th>Owner</th><th>Staff</th><th>Revenue/yr</th><th>Profit/yr</th><th>Value</th></tr></thead><tbody>${enterprises.map(e => `<tr><td>${esc(e.name)}<div class="small">${esc(e.type)} · since ${esc(e.founded)}</div></td><td><a class="pl" data-id="${e.ownerId}">${esc(e.owner)}</a></td><td>${e.employees}</td><td>${num(e.revenue)}</td><td>${num(e.profit)}</td><td>${num(e.value)}</td></tr>`).join('') || '<tr><td colspan="6" class="small">No private enterprises yet.</td></tr>'}</tbody></table></div>`;
  } else if (tab === 'permits') {
    const { permits } = await api('permits');
    P.innerHTML = `<p class="small">Approve or reject permits in the game (📝 Permits Office).</p><div class="tbl"><table><thead><tr><th>#</th><th>Project</th><th>Applicant</th><th>Investment</th><th>Jobs</th><th>Applied</th><th>Status</th></tr></thead><tbody>${permits.map(x => `<tr><td>${x.id}</td><td>${esc(x.name)}</td><td><a class="pl" data-id="${x.applicantId}">${esc(x.applicant)}</a></td><td>${num(x.investment)}</td><td>${x.jobs}</td><td>${esc(x.applied)}</td><td>${esc(x.status)}</td></tr>`).join('')}</tbody></table></div>`;
  } else if (tab === 'properties') {
    const { properties } = await api('properties');
    P.innerHTML = `<div class="tbl"><table><thead><tr><th>#</th><th>Type</th><th>Owner</th><th>Residents</th><th>Value</th><th>For sale</th></tr></thead><tbody>${properties.map(x => `<tr><td>${x.id}</td><td>${esc(x.type)}</td><td>${x.ownerId ? `<a class="pl" data-id="${x.ownerId}">${esc(x.owner)}</a>` : esc(x.owner)}</td><td>${x.residents}/${x.capacity}</td><td>${num(x.value)}</td><td>${+x.forSale ? num(x.forSale) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  } else {
    const { ledger } = await api('ledger', { limit: 300 });
    P.innerHTML = `<div class="tbl"><table><thead><tr><th>Type</th><th>From</th><th>To</th><th>Amount</th><th>Note</th></tr></thead><tbody>${ledger.map(x => `<tr><td>${esc(x.type)}</td><td>${esc(x.from)}</td><td>${esc(x.to)}</td><td>${num(x.amount)}</td><td class="small">${esc(x.note)}</td></tr>`).join('')}</tbody></table></div>`;
  }
}
async function person(cid) {
  if (!cid || cid === 'null') return;
  const { citizen: c } = await api('citizen', { cid });
  const rel = c.relatives || {};
  const link = id => id && rel[id] ? `<a class="pl" data-id="${id}">${esc(rel[id].name)}</a>` : '—';
  const tr = (c.traits || '').split('/');
  const tn = ['Ambition', 'Thrift', 'Intelligence', 'Sociability', 'Risk-taking'];
  $('dlg').innerHTML = `<h2 style="margin:0 0 4px">${esc(c.first_name + ' ' + c.last_name)} <span class="small">#${c.cid}</span></h2>
    <p style="margin:0 0 12px" class="small">${c.gender} · ${+c.alive ? c.age + ' years old' : 'died ' + esc(c.died_label) + ' aged ' + c.age} · born ${esc(c.born_label)} · ${esc(c.wealth_class || '')}</p>
    <div class="kv">
      ${+c.alive ? `<span>Now</span><div>${esc(c.activity || '')}</div><span>Wish</span><div>${esc(c.wish || '')}</div><span>Mood</span><div>${c.mood ?? '–'}%</div>` : ''}
      <span>Spouse</span><div>${link(c.spouse_id)}</div><span>Father</span><div>${link(c.father_id)}</div><span>Mother</span><div>${link(c.mother_id)}</div>
      <span>Children</span><div>${(c.children || []).map(link).join(' ') || '—'}</div><span>Job</span><div>${esc(c.job || '—')}</div><span>Education</span><div>${esc(c.education)}</div>
      <span>Bank account</span><div>${esc(c.account_no)}</div><span>Balance</span><div>${c.cash_taka ? '৳' + num(c.cash_taka) : num(c.balance)}</div><span>Net worth</span><div>${c.net_worth_taka ? '৳' + num(c.net_worth_taka) : num(c.net_worth)}${c.wealth_rank ? ' · rank #' + c.wealth_rank : ''}</div><span>Land</span><div>${c.land_tiles || 0} tiles · ৳${num(c.land_value_taka || 0)}</div><span>Pay</span><div>${c.monthly_pay_taka ? '৳' + num(c.monthly_pay_taka) + '/month · ' + esc(c.employer || '') : '—'}</div>
      <span>Earned / taxes</span><div>${num(c.earned)} / ${num(c.tax_paid)}</div><span>Vehicle</span><div>${esc(c.vehicle || '—')}</div><span>Home</span><div>${esc(c.home || '—')}</div>
    </div>
    ${tr.length === 5 ? `<h3>Personality</h3>${tn.map((n, i) => `<div style="display:grid;grid-template-columns:110px 1fr 30px;gap:8px;align-items:center;font-size:13px"><span>${n}</span><div class="bar"><i style="width:${tr[i]}%"></i></div><span>${tr[i]}</span></div>`).join('')}` : ''}
    ${c.story && c.story.length ? `<h3>Life story</h3>${c.story.slice().reverse().map(e => `<div style="font-size:13px;padding:3px 0">• ${esc(e[1])}</div>`).join('')}` : ''}
    <p style="text-align:right"><button onclick="dlg.close()">Close</button></p>`;
  if (!$('dlg').open) $('dlg').showModal();
}
document.addEventListener('click', e => {
  const tr = e.target.closest('tr.p[data-id]'); if (tr) person(tr.dataset.id);
  const a = e.target.closest('a.pl[data-id]'); if (a) { e.preventDefault(); person(a.dataset.id); }
  const t = e.target.closest('#tabs button'); if (t) { tab = t.dataset.t; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b === t)); renderTab(); }
});
$('town').onchange = () => { town = $('town').value; refresh(); };
$('logout').onclick = async () => { await fetch('api.php?action=logout'); location.reload(); };
loadTowns().then(refresh).catch(e => { $('panel').textContent = e.message; });
setInterval(() => { if (!$('dlg').open && document.activeElement.id !== 'q') refresh(); }, 20000);
</script>
<?php endif; ?>
</body>
</html>
