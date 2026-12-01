/* MRB World — v7 UI: the player is the government. A calm HUD, the Government
   panel (treasury, taxes, welfare, public works), the Registry (citizens, wealth,
   land, homes, businesses, census, news), building & land information. */
'use strict';

Object.assign(NEWS_ICON, { land: '🗺️', landsale: '🏷️', aid: '🤝', unpaid: '😟', permit: '📝', approved: '✅', rejected: '❌', opened: '🎉', bankrupt: '📉', car: '🚗', found: '🏛️' });
const CLASS_COL = ['#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2e86de'];
const _baseTap = UI.handleTap;

Object.assign(UI, {
  /* ================= HUD ================= */
  updateHUD() {
    const s = Game.s; if (!s) return;
    const set = (id, v) => { const el = document.getElementById(id); if (el && el.textContent !== String(v)) { el.textContent = v; const p = el.closest('.pill'); if (p) { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } } };
    set('coins', tkS(s.coins));
    $('#pill-coins').classList.toggle('neg', s.coins < 0);
    $('#pop').textContent = Life.ready ? fmt(Life.livingCount) : '0';
    $('#lvl-num').textContent = s.level;
    $('#town-name').textContent = s.town || 'My Town';
    $('#town-date').textContent = Life.ready ? Life.dateStr(Life.month()) : '';
    $('#clock').textContent = World.clockIcon();
    const hap = Game.happiness();
    $('#happy').textContent = hap + '%';
    $('#happy-face').textContent = Game.happyFace(hap);
    if (Life.ready) this.badge('badge-permits', Life.pendingPermits().length);
  },
  updateQuestMini() {},
  showLevelUp(level) { this.toast(`${Game.s.town || 'The town'} reached level ${level}`, '⭐'); },
  openDaily() {}, openQuests() {}, openAchievements() {}, openOrders() {}, openBarn() {}, openBank() { this.openGov('budget'); },
  openOffice(tab) { this.openGov(tab === 'policy' ? 'welfare' : 'budget'); },

  /* ================= Government ================= */
  openGov(tab) {
    const th = Game.townHall();
    if (th) Render.selected = th;
    const tabs = [
      { id: 'budget', name: 'Treasury', icon: '💰' }, { id: 'taxes', name: 'Taxes', icon: '🧾' },
      { id: 'welfare', name: 'Welfare', icon: '🤝' }, { id: 'works', name: 'Public works', icon: '🏗️' },
    ];
    this.openSheet('🏛️', 'Government', t => this['gov_' + t](), { tabs, tab: tab || 'budget', sig: () => `${Life.month()}|${Math.round(Game.s.coins)}|${JSON.stringify(Gov.g.r)}|${Life.pendingPermits().length}` });
  },
  govTable(o, kinds) {
    const keys = (kinds || Object.keys(o)).filter(k => (o[k] || 0) >= 0.5).sort((a, b) => (o[b] || 0) - (o[a] || 0));
    if (!keys.length) return '<div class="muted" style="font-size:12px">Nothing yet this year.</div>';
    return keys.map(k => `<div class="gov-row"><span class="lbl">${esc(GOV_LABEL[k] || k)}</span><b>${tk(o[k])}</b></div>`).join('');
  },
  gov_budget() {
    const g = Gov.g, s = Game.s;
    const inY = Gov.sum(g.y.in), outY = Gov.sum(g.y.out);
    const last = g.last;
    let h = `<div class="card office-hero"><img class="portrait" src="${this.mayorPortrait()}" alt="">
      <div class="body"><div class="muted">Government of</div><div class="nm" style="font-size:20px">${esc(s.town || 'My Town')}</div>
      <div class="muted" style="font-size:12px">Citizens build the country with their own money. You approve their plans, set taxes and decide how to help people.</div></div></div>`;
    h += `<div class="grid sm" style="margin-top:10px">
      <div class="card"><div class="ic" style="font-size:28px;height:32px">🏛️</div><div class="nm ${s.coins < 0 ? 'tk neg' : ''}">${tk(s.coins)}</div><div class="ds">Treasury</div></div>
      <div class="card"><div class="ic" style="font-size:28px;height:32px">📥</div><div class="nm">${tk(inY)}</div><div class="ds">Income in ${Life.year()}</div></div>
      <div class="card"><div class="ic" style="font-size:28px;height:32px">📤</div><div class="nm">${tk(outY)}</div><div class="ds">Spending in ${Life.year()}</div></div>
      <div class="card"><div class="ic" style="font-size:28px;height:32px">🧾</div><div class="nm">${tk(Life.taxPerMin() * 6)}</div><div class="ds">Taxes per game year (now)</div></div></div>`;
    h += `<div class="cols2" style="margin-top:10px">
      <div class="card" style="text-align:left;align-items:stretch"><div class="nm">📥 Income ${Life.year()}</div>${this.govTable(g.y.in)}</div>
      <div class="card" style="text-align:left;align-items:stretch"><div class="nm">📤 Spending ${Life.year()}</div>${this.govTable(g.y.out)}</div></div>`;
    if (last) h += `<div class="card" style="margin-top:10px;text-align:left;align-items:stretch"><div class="row between"><span class="nm">Last year</span><span class="muted">in ${tk(Gov.sum(last.in))} · out ${tk(Gov.sum(last.out))}</span></div>
      <div class="muted" style="font-size:12px">Result: <b class="tk ${Gov.sum(last.in) < Gov.sum(last.out) ? 'neg' : ''}">${tk(Gov.sum(last.in) - Gov.sum(last.out))}</b></div></div>`;
    const hist = g.hist.slice(-30);
    if (hist.length > 1) {
      const W = 300, H = 90, mx = Math.max(1, ...hist.map(x => Math.max(x.in, x.out)));
      const line = k => hist.map((x, i) => `${(i / (hist.length - 1) * W).toFixed(1)},${(H - x[k] / mx * (H - 8) - 4).toFixed(1)}`).join(' ');
      h += `<div class="section-title">📈 Income & spending by year</div><div class="card"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:110px"><polyline points="${line('in')}" fill="none" stroke="#3a9a2a" stroke-width="3"/><polyline points="${line('out')}" fill="none" stroke="#e74c3c" stroke-width="3" stroke-dasharray="5 4"/></svg>
        <div class="row between muted" style="font-size:12px;width:100%"><span>${hist[0].y}</span><span style="color:#3a9a2a">— income</span><span style="color:#e74c3c">-- spending</span><span>${hist[hist.length - 1].y}</span></div></div>`;
    }
    h += `<div class="row center" style="margin-top:12px;gap:8px"><button class="btn btn-sm" data-act="rename">🏷️ Rename town</button></div>`;
    return h;
  },
  gov_taxes() {
    const r = Gov.g.r, y = Gov.g.y.in, last = Gov.g.last ? Gov.g.last.in : {};
    const row = (k, step, max, desc) => `<div class="gov-row"><span class="lbl"><b>${GOV_LABEL[k]}</b><small>${desc} · this year ${tk(y[k] || 0)}${last[k] ? ` · last year ${tk(last[k])}` : ''}</small></span>
      <span class="stepper"><button class="btn btn-sm btn-grey" data-act="govRate" data-k="${k}" data-d="${-step}" data-max="${max}">−</button><b>${(+r[k]).toFixed(step < 1 ? 1 : 0)}%</b><button class="btn btn-sm btn-grey" data-act="govRate" data-k="${k}" data-d="${step}" data-max="${max}">+</button></span></div>`;
    const hp = Gov.happinessPart();
    return `<div class="card" style="flex-direction:row;gap:10px;text-align:left;margin-bottom:10px"><div class="ic" style="font-size:30px;height:auto">🧾</div>
      <div style="flex:1"><div class="nm">The state taxes everything</div><div class="muted" style="font-size:12px">Wages, business profits, every purchase (VAT), houses, land and land & house sales. Higher taxes fill the treasury but make people unhappy (now ${hp.tax >= 0 ? '+' : ''}${hp.tax} happiness) and leave them less money to build with.</div></div></div>
      <div class="card" style="text-align:left;align-items:stretch">
      ${row('income', 1, 40, 'on wages & rent income')}${row('business', 1, 50, 'on business profits')}${row('vat', 1, 20, 'on everything people buy')}
      ${row('property', 0.2, 5, 'per year, of each house’s value')}${row('land', 0.1, 3, 'per year, on land nobody builds on')}${row('stamp', 1, 15, 'when land or houses are sold')}</div>
      <div class="gov-row" style="margin-top:6px"><span class="lbl">Permit fees</span><b>${tk(y.permit || 0)}</b></div>`;
  },
  gov_welfare() {
    const r = Gov.g.r;
    const adults = Life.living.filter(p => Life.ageM(p) >= 216);
    const poor = adults.filter(p => (p.cls ?? 1) === 0).length;
    const seniors = Life.living.filter(p => Life.age(p) >= LIFE.RETIRE).length;
    const kids = Life.living.filter(p => Life.ageM(p) < 216).length;
    const opt = (k, vals, who, n) => `<div class="gov-row"><span class="lbl"><b>${GOV_LABEL[k]}</b><small>${who}: ${n} people · costs about ${tk((r[k] || 0) * n)}/month</small></span>
      <span class="row wrap" style="gap:4px;justify-content:flex-end">${vals.map(v => `<button class="chip ${+r[k] === v ? 'on' : ''}" data-act="govSet" data-k="${k}" data-v="${v}">${v ? tk(v) : 'Off'}</button>`).join('')}</span></div>`;
    const cls = [0, 0, 0, 0, 0]; for (const p of adults) cls[p.cls ?? 1]++;
    let h = `<div class="card" style="text-align:left;align-items:stretch"><div class="nm">👥 Rich and poor</div>
      <div class="wbar">${cls.map((n, i) => `<i style="width:${adults.length ? n / adults.length * 100 : 0}%;background:${CLASS_COL[i]}" title="${WEALTH_CLASSES[i].name}"></i>`).join('')}</div>
      <div class="row wrap" style="gap:4px">${cls.map((n, i) => `<span class="chip">${WEALTH_CLASSES[i].icon} ${WEALTH_CLASSES[i].name} ${n}</span>`).join('')}</div></div>`;
    h += `<div class="section-title">🤝 Monthly support from the treasury</div><div class="card" style="text-align:left;align-items:stretch">
      ${opt('poor', [0, 4, 8, 16, 32], 'Poor adults', poor)}${opt('pension', [0, 6, 12, 24], 'People 65+', seniors)}${opt('child', [0, 1, 2, 4], 'Children', kids)}</div>`;
    h += `<div class="section-title">🆘 Emergency aid (one time)</div><div class="card" style="text-align:left;align-items:stretch">
      <div class="muted" style="font-size:12px">Give every poor adult (${poor}) money right now from the treasury.</div>
      <div class="row wrap" style="gap:6px;margin-top:6px">${[20, 50, 100].map(v => `<button class="btn btn-sm ${Game.s.coins >= v * poor && poor ? 'btn-green' : 'btn-grey'}" data-act="govAid" data-v="${v}">${tk(v)} each · ${tk(v * poor)}</button>`).join('')}</div></div>`;
    h += `<div class="section-title">📜 Rules</div><div class="card" style="text-align:left;align-items:stretch">
      <div class="gov-row"><span class="lbl"><b>🧳 Open borders</b><small>Young families from elsewhere move in when state homes are free</small></span><button class="btn btn-sm ${Game.hasPolicy('borders') ? 'btn-red' : 'btn-green'}" data-act="govBorders">${Game.hasPolicy('borders') ? 'Close' : 'Open'}</button></div>
      <div class="gov-row"><span class="lbl"><b>🗳️ Citizens may ask for public works</b><small>Schools, clinics, police… paid by the treasury, with your permission</small></span><button class="btn btn-sm ${r.propose ? 'btn-red' : 'btn-green'}" data-act="govSet" data-k="propose" data-v="${r.propose ? 0 : 1}">${r.propose ? 'Turn off' : 'Turn on'}</button></div></div>`;
    const hp = Game.happiness();
    h += `<div class="section-title">${Game.happyFace(hp)} Happiness ${hp}%</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">`;
    for (const p of Game.happinessParts()) h += `<div class="row between"><span>${p.icon} ${p.name}</span><b style="color:${p.v < 0 ? 'var(--red)' : 'var(--green-dark)'}">${p.v > 0 ? '+' : ''}${p.v}</b></div>`;
    return h + '</div>';
  },
  gov_works() {
    const needs = Gov.needs();
    const pub = Game.s.buildings.filter(b => !b.owner && !b.priv && !['road', 'path', 'decor', 'house'].includes(BUILDINGS[b.type].cat) && b.type !== 'field');
    const fields = Game.s.buildings.filter(b => b.type === 'field').length;
    let h = `<div class="card" style="flex-direction:row;gap:10px;text-align:left;margin-bottom:10px"><div class="ic" style="font-size:30px;height:auto">🏗️</div>
      <div style="flex:1"><div class="nm">State property</div><div class="muted" style="font-size:12px">Citizens ask for public buildings when the town needs them; you approve them in the Permits Office and the treasury pays. You can also build on state land yourself.</div></div>
      <button class="btn btn-sm btn-green" data-act="govBuild">🏗️ Build</button></div>`;
    if (needs.length) h += `<div class="section-title">🗳️ What people say the town needs</div>` + needs.map(([t, why]) => `<div class="news"><span class="ni">${em('📣')}</span><div><b>${BUILDINGS[t].name}</b> · about ${tk(Gov.publicCost(t))}<div class="muted" style="font-size:12px">“${esc(why)}”</div></div></div>`).join('');
    h += `<div class="section-title">🏛️ State buildings (${pub.length})</div>`;
    if (fields) {
      const f = Gov.g.farm || {};
      h += `<button class="prow" data-act="bInfo" data-id="${Game.s.buildings.find(b => b.type === 'field').id}"><span class="pe">🌾</span><span class="pn"><b>State farms</b><small>${fields} fields · ${(Life.workers.get('farm') || []).length} farmers${f.rev ? ` · sales ${tk(f.rev)}/yr` : ''}</small></span></button>`;
    }
    h += pub.map(b => `<button class="prow" data-act="bInfo" data-id="${b.id}"><span class="pe"><img src="${this.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span>
      <span class="pn"><b>${BUILDINGS[b.type].name}</b><small>${b.cons !== undefined ? '🚧 Under construction' : `${(Life.workers.get(b.id) || []).length} staff${b.grev ? ` · revenue ${tk(b.grev)}/yr` : ''}`}</small></span></button>`).join('');
    return h;
  },

  /* ================= Registry ================= */
  openRegistry(tab) {
    this.nav = [];
    const tabs = [
      { id: 'people', name: 'Citizens', icon: '👥' }, { id: 'wealth', name: 'Wealth', icon: '💰' }, { id: 'landreg', name: 'Land', icon: '🗺️' },
      { id: 'families', name: 'Homes', icon: '🏠' }, { id: 'biz', name: 'Business', icon: '🏢' }, { id: 'stats', name: 'Census', icon: '📊' }, { id: 'news', name: 'News', icon: '📰' },
    ];
    this.openSheet('📋', `${Game.s.town || 'Town'} Registry`, t => this['reg_' + t](), { tabs, tab: tab || 'people', sig: () => `${Life.month()}` });
    this.bindRegistry();
  },
  wealthOf(p) {
    const cash = p.bal;
    let prop = 0, biz = 0;
    for (const b of Game.s.buildings) if (b.owner === p.id) { if (b.ent) biz += b.ent.value || 0; else prop += b.value || 0; }
    const land = Land.holding(p).vacant * Life.landPrice();
    const car = p.car ? VEHICLES[p.car.m].price * 0.5 : 0;
    return { cash, prop, biz, land, car, total: cash + prop + biz + land + car };
  },
  gini(vals) {
    const v = vals.map(x => Math.max(0, x)).sort((a, b) => a - b), n = v.length;
    const s = v.reduce((a, b) => a + b, 0);
    if (!n || !s) return 0;
    let cum = 0; for (let i = 0; i < n; i++) cum += (i + 1) * v[i];
    return (2 * cum) / (n * s) - (n + 1) / n;
  },
  reg_wealth() {
    const adults = Life.living.filter(p => Life.ageM(p) >= 216);
    const rows = adults.map(p => ({ p, w: this.wealthOf(p) })).sort((a, b) => b.w.total - a.w.total);
    const tot = rows.reduce((a, r) => a + r.w.total, 0);
    const sum = k => rows.reduce((a, r) => a + r.w[k], 0);
    const inc = adults.map(p => p.inc || 0).sort((a, b) => a - b);
    const median = inc.length ? inc[Math.floor(inc.length / 2)] : 0;
    const top10 = rows.slice(0, Math.max(1, Math.ceil(rows.length / 10))).reduce((a, r) => a + r.w.total, 0);
    const g = this.gini(rows.map(r => r.w.total));
    const cls = [0, 0, 0, 0, 0]; for (const p of adults) cls[p.cls ?? 1]++;
    let h = `<div class="grid sm">
      <div class="card"><div class="nm">${tk(tot)}</div><div class="ds">Citizens’ total wealth</div></div>
      <div class="card"><div class="nm">${tk(median)}</div><div class="ds">Median yearly income</div></div>
      <div class="card"><div class="nm">${tot ? Math.round(top10 / tot * 100) : 0}%</div><div class="ds">Owned by the richest 10%</div></div>
      <div class="card"><div class="nm">${g.toFixed(2)}</div><div class="ds">Inequality (Gini 0–1)</div></div></div>`;
    h += `<div class="card" style="margin-top:10px;text-align:left;align-items:stretch"><div class="nm">Where the wealth is</div>
      <div class="wbar">${[['cash', '#2e86de'], ['land', '#8e6e3c'], ['prop', '#27ae60'], ['biz', '#9b59b6'], ['car', '#e67e22']].map(([k, c]) => `<i style="width:${tot ? sum(k) / tot * 100 : 0}%;background:${c}"></i>`).join('')}</div>
      <div class="row wrap" style="gap:4px;font-size:12px"><span class="chip">🏦 Cash ${tkS(sum('cash'))}</span><span class="chip">🗺️ Land ${tkS(sum('land'))}</span><span class="chip">🏠 Homes ${tkS(sum('prop'))}</span><span class="chip">🏢 Businesses ${tkS(sum('biz'))}</span><span class="chip">🚗 Cars ${tkS(sum('car'))}</span></div></div>`;
    h += `<div class="card" style="margin-top:10px;text-align:left;align-items:stretch"><div class="nm">Classes (${adults.length} adults)</div>
      <div class="wbar">${cls.map((n, i) => `<i style="width:${adults.length ? n / adults.length * 100 : 0}%;background:${CLASS_COL[i]}"></i>`).join('')}</div>
      <div class="row wrap" style="gap:4px">${cls.map((n, i) => `<button class="chip" data-act="regFilterGo" data-k="${i >= 3 ? 'rich' : i === 0 ? 'poor' : 'adults'}">${WEALTH_CLASSES[i].icon} ${WEALTH_CLASSES[i].name} ${n}</button>`).join('')}</div></div>`;
    const prow = (r, i) => `<button class="prow" data-act="cit" data-id="${r.p.id}"><span class="rank">${i}</span><span class="pe">${this.personEmoji(r.p)}</span>
      <span class="pn"><b>${esc(Life.name(r.p))}</b><small>${Life.wealthClass(r.p).icon} ${Life.wealthClass(r.p).name} · ${esc(this.statusLine(r.p))} · cash ${tkS(r.w.cash)}${Land.holding(r.p).tiles ? ` · 🗺️ ${Land.holding(r.p).tiles} tiles` : ''}</small></span><span class="pb">${tkS(r.w.total)}</span></button>`;
    h += `<div class="section-title">💎 Richest citizens</div>` + rows.slice(0, 15).map((r, i) => prow(r, i + 1)).join('');
    const poor = rows.slice(-10).reverse();
    if (rows.length > 15) h += `<div class="section-title">🪫 Poorest adults</div>` + poor.map((r, i) => prow(r, rows.length - i)).join('');
    return h;
  },
  reg_landreg() {
    const c = Land.counts();
    let priv = 0, sale = 0; for (const e of c.values()) { priv += e.tiles; sale += e.sale; }
    const state = Land.stateTiles();
    const L = Game.s.life;
    let h = `<div class="grid sm">
      <div class="card"><div class="nm">${tk(Life.landPrice())}</div><div class="ds">Land price per tile</div></div>
      <div class="card"><div class="nm">${priv}</div><div class="ds">Private tiles</div></div>
      <div class="card"><div class="nm">${Gov.govTiles ? Gov.govTiles() : 0}</div><div class="ds">Government land</div></div><div class="card"><div class="nm">${state}</div><div class="ds">Public land (incl. roads)</div></div>
      <div class="card"><div class="nm">${sale}</div><div class="ds">Tiles for sale</div></div>
      <div class="card"><div class="nm">${tk(L.stats.landSold || 0)}</div><div class="ds">State land sold</div></div>
      <div class="card"><div class="nm">${Game.s.chunks.filter(Boolean).length * CHUNK * CHUNK}</div><div class="ds">Land of the town</div></div></div>`;
    h += `<div class="card" style="margin-top:10px;flex-direction:row;gap:10px;text-align:left"><div class="ic" style="font-size:30px;height:auto">📜</div>
      <div style="flex:1;font-size:12px" class="muted">Nobody builds on land they don't own. Families buy plots from the state or from other citizens, then build. Children may build on their parents' land. Land is inherited, and owners sell it when they need money. Developers buy forest next to town, lay streets and sell the plots.</div>
      <button class="btn btn-sm btn-green" data-act="zoneTool">🏘️ Zones</button></div>`;
    const owners = [...c.entries()].map(([id, e]) => ({ p: Life.get(id), e })).filter(x => x.p).sort((a, b) => b.e.tiles - a.e.tiles);
    h += `<div class="section-title">🗺️ Landowners (${owners.length})</div>`;
    h += owners.slice(0, 30).map((x, i) => `<button class="prow ${x.p.dead != null ? 'dead' : ''}" data-act="landOf" data-id="${x.p.id}"><span class="rank">${i + 1}</span><span class="pe">${this.personEmoji(x.p)}</span>
      <span class="pn"><b>${esc(Life.name(x.p))}</b><small>${x.e.tiles} tiles · ${x.e.vacant} unbuilt${x.e.sale ? ` · ${x.e.sale} for sale` : ''}</small></span><span class="pb">${tkS(x.e.tiles * Life.landPrice())}</span></button>`).join('') || '<p class="muted">All land still belongs to the state.</p>';
    h += `<div class="section-title">📜 Land & property ledger</div>`;
    const who = x => x === 'town' ? 'State' : x === 'builders' ? 'Builders' : String(x).split(',').map(id => Life.name(Life.get(+id))).join(', ');
    const rows = Life.ledger.filter(e => ['land', 'house-sale', 'inheritance', 'estate', 'property', 'permit'].includes(e.type)).slice(0, 50);
    h += rows.length ? rows.map(e => `<div class="news"><span class="ni">${{ land: '🗺️', 'house-sale': '🔑', inheritance: '📜', estate: '🏛️', property: '🏠', permit: '📝' }[e.type] || '💱'}</span><div><small>${Life.dateStr(e.m)} · ${e.type}</small><div>${esc(who(e.from))} → ${esc(who(e.to))}: <b>${tk(e.amt)}</b></div><div class="muted" style="font-size:12px">${esc(e.note || '')}</div></div></div>`).join('') : '<p class="muted">No transactions yet.</p>';
    return h;
  },
  reg_biz() {
    const ents = Game.s.buildings.filter(b => b.priv && b.ent).sort((a, b) => (b.ent.value || 0) - (a.ent.value || 0));
    const pub = Game.s.buildings.filter(b => !b.owner && !b.priv && JOBS[b.type] && Gov.isCommercial(b.type) && b.type !== 'field');
    const selfs = Life.living.filter(p => p.job === 'self');
    const kinds = {}; for (const p of selfs) kinds[p.self] = (kinds[p.self] || 0) + 1;
    let h = `<div class="grid sm"><div class="card"><div class="nm">${ents.length}</div><div class="ds">Private businesses</div></div>
      <div class="card"><div class="nm">${pub.length + (Game.s.buildings.some(b => b.type === 'field') ? 1 : 0)}</div><div class="ds">State enterprises</div></div>
      <div class="card"><div class="nm">${selfs.length}</div><div class="ds">Self-employed</div></div>
      <div class="card"><div class="nm">${Life.living.filter(p => !p.job && Life.ageM(p) >= 216 && Life.age(p) < LIFE.RETIRE && !Life.isStudent(p)).length}</div><div class="ds">Looking for work</div></div></div>`;
    if (selfs.length) h += `<div class="row wrap" style="gap:4px;margin-top:8px">${Object.keys(kinds).map(k => `<span class="chip">${INFORMAL[k].icon} ${INFORMAL[k].t} ${kinds[k]}</span>`).join('')}</div>`;
    h += `<div class="section-title">🏢 Private businesses</div>`;
    h += ents.map(b => `<button class="prow" data-act="ent" data-id="${b.id}"><span class="pe"><img src="${this.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span>
      <span class="pn"><b>${esc(b.ent.name)}</b><small>${esc(Life.name(Life.get(b.owner)))} · ${b.cons !== undefined ? '🚧 being built' : `${(Life.workers.get(b.id) || []).length} people · profit ${tkS(b.ent.prof || 0)}/yr`}</small></span><span class="pb">${tkS(b.ent.value || 0)}</span></button>`).join('') || '<p class="muted">No private businesses yet. Ambitious citizens open them when they have saved enough.</p>';
    if (pub.length) h += `<div class="section-title">🏛️ State enterprises</div>` + pub.map(b => `<button class="prow" data-act="bInfo" data-id="${b.id}"><span class="pe"><img src="${this.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span><span class="pn"><b>State ${BUILDINGS[b.type].name}</b><small>${(Life.workers.get(b.id) || []).length} staff${b.grev ? ` · revenue ${tkS(b.grev)}/yr` : ''}</small></span></button>`).join('');
    return h;
  },

  /* ================= buildings & land ================= */
  openBuilding(b) {
    if (!b) return;
    const d = BUILDINGS[b.type];
    if (b.priv && b.ent) { this.nav = []; this.openEnterprise(b); return; }
    if (d.cat === 'house') { this.nav = []; this.openHousehold(b.id); return; }
    if (b.type === 'townhall') { this.openGov(); return; }
    this.openSheet(b.type === 'field' ? '🌾' : '🏛️', b.type === 'field' ? 'State farms' : `State ${d.name}`, () => {
      let h = `<div class="card office-hero"><img src="${this.thumb(b.type)}" class="th-img" alt=""><div class="body">
        <div class="nm">${b.type === 'field' ? 'State farm fields' : d.name}</div><div class="muted">🏛️ Owned by the government · on state land</div>
        ${b.cons !== undefined ? `<div class="bar" data-end="${b.cons}" data-dur="${Math.max(30, ((b.consM || 0) - Life.month()) * 30)}" style="margin-top:6px"><i></i><span></span></div>` : ''}</div></div>`;
      if (b.type === 'field') {
        const fields = Game.s.buildings.filter(x => x.type === 'field');
        const growing = fields.filter(x => x.crop);
        const f = Gov.g.farm || {};
        h += `<div class="grid sm" style="margin-top:10px"><div class="card"><div class="nm">${fields.length}</div><div class="ds">Fields</div></div><div class="card"><div class="nm">${growing.length}</div><div class="ds">Growing now</div></div>
          <div class="card"><div class="nm">${tk(f.rev || 0)}</div><div class="ds">Sales last year</div></div><div class="card"><div class="nm">${tk(JOBS.field[2] / 12)}</div><div class="ds">Farmer’s monthly pay</div></div></div>`;
        if (b.crop) h += `<div class="card" style="margin-top:10px;flex-direction:row;gap:8px"><span class="em" style="font-size:28px">${ITEMS[b.crop].icon}</span><span>${ITEMS[b.crop].name} — ${Game.fieldState(b) === 'ready' ? 'ready, the farmers will harvest it' : 'growing'}</span></div>`;
        const st = Life.workers.get('farm') || [];
        h += `<div class="section-title">👨‍🌾 Farmers (${st.length})</div>` + (st.length ? st.map(p => this.personRow(p)).join('') : '<p class="muted">No farmers: fields stay empty until someone takes the job.</p>');
        return h;
      }
      const staff = Life.workers.get(b.id) || [];
      const slots = JOBS[b.type] ? (b.type === 'townhall' ? '?' : Math.floor(JOBS[b.type][0])) : 0;
      h += `<div class="grid sm" style="margin-top:10px"><div class="card"><div class="nm">${staff.length}/${slots}</div><div class="ds">Staff</div></div>
        ${JOBS[b.type] ? `<div class="card"><div class="nm">${tk(JOBS[b.type][2] / 12)}</div><div class="ds">${JOBS[b.type][1]}’s monthly pay</div></div>` : ''}
        ${b.grev != null ? `<div class="card"><div class="nm">${tk(b.grev)}</div><div class="ds">Revenue last year</div></div>` : ''}
        ${b.gwage != null ? `<div class="card"><div class="nm">${tk(b.gwage)}</div><div class="ds">Salaries last year</div></div>` : ''}</div>`;
      h += `<div class="section-title">👷 Staff</div>` + (staff.length ? staff.map(p => this.personRow(p)).join('') : '<p class="muted">Hiring… citizens take these jobs when they need work.</p>');
      return h;
    }, { sig: () => `${Life.month()}|${b.crop}` });
  },
  landPopover(gx, gy, sx, sy) {
    const o = Land.owner(gx, gy), p = Life.get(o);
    const sale = Land.sale()[gy * MAP + gx];
    const price = Land.price(gx, gy);
    const ob = Game.at(gx, gy);
    this.popover(sx, sy, `<h4>🗺️ Land (${gx}, ${gy})</h4>
      <div class="muted">${p ? `Owned by ${esc(Life.name(p))}` : 'State land'}${ob && Land.isObstacle(ob) ? ' · old trees & rocks (cleared when someone builds)' : ''}</div>
      <div class="row wrap" style="gap:4px;margin:6px 0">${p ? (sale ? `<span class="chip ok">🏷️ For sale ${tk(sale)}</span>` : '<span class="chip">Not for sale</span>') : `<span class="chip">Price ${tk(price)}</span>`}</div>
      ${p ? `<div class="row">${this.chipP(p.id)}</div>` : '<div class="muted" style="font-size:12px">Citizens can buy it to build homes and businesses.</div>'}`);
  },
  showLand(id) {
    const a = Land.arr(), tiles = [];
    for (let i = 0; i < a.length; i++) if (a[i] === id) tiles.push([i % MAP, Math.floor(i / MAP)]);
    if (!tiles.length) { this.toast('No land', '🗺️'); return; }
    this.closeSheet();
    const c = tiles[Math.floor(tiles.length / 2)];
    Render.centerOn(c[0] + 0.5, c[1] + 0.5);
    Render.hl = { tiles, until: Date.now() + 6000 };
    this.toast(`${Life.name(Life.get(id))}'s land: ${tiles.length} tiles`, '🗺️');
  },

  /* ================= taps ================= */
  handleTap(sx, sy) {
    if (Render.ghost || this.mode === 'zone' || this.mode === 'edit' || this.mode === 'place') return _baseTap.call(this, sx, sy);
    this.closePopover();
    const w = Render.pickCitizen(sx, sy);
    if (w) { Audio2.play('pop'); this.nav = []; this.openCitizen(w); return; }
    if (World.hitMayor(sx, sy)) { Audio2.play('pop'); this.openGov(); return; }
    const hit = Render.pick(sx, sy);
    const o = hit.obj;
    const t = Render.screenToTile(sx, sy);
    const gx = Math.floor(t[0]), gy = Math.floor(t[1]);
    if (!o || this.isObstacle(o)) {
      if (gx < 0 || gy < 0 || gx >= MAP || gy >= MAP) return;
      if (!Game.isUnlocked(gx, gy)) { Audio2.play('click'); this.toast('Forest: a citizen developer may buy it, lay streets and sell plots', '🌲'); return; }
      Audio2.play('click'); this.landPopover(gx, gy, sx, sy); return;
    }
    const d = BUILDINGS[o.type];
    if (o.type === 'road' || o.type === 'path') { const by = Life.get(o.builtBy); this.toast(by ? `Public road — paid for by ${Life.name(by)}` : 'Public road', '🛣️'); return; }
    if (o.cons !== undefined && o.owner) {
      const ow = Life.get(o.owner);
      const [ax, ay] = this.anchor(o);
      this.popover(ax, ay, `<h4>🚧 ${o.ent ? esc(o.ent.name) : d.name}</h4><div class="muted">${o.priv ? `${esc(ow ? Life.name(ow) : 'A citizen')} is building a private ${d.name.toLowerCase()} on their land.` : o.rental ? `${esc(ow ? Life.name(ow) : '')} is building homes to rent out.` : `The ${esc(ow ? ow.ln : '')} family is building their home on their own land.`}</div>
        <div class="bar" data-end="${o.cons}" data-dur="${Math.max(30, ((o.consM || 0) - Life.month() + 2) * 30)}" style="margin:0 0 6px"><i></i><span></span></div>${ow ? `<div class="row">${this.chipP(ow.id)}</div>` : ''}`);
      this.tick(); return;
    }
    if (d.cat === 'decor') { Audio2.play('click'); this.decorPopover(o, sx, sy); return; }
    Audio2.play('open');
    this.openBuilding(o);
  },
});

/* ================= actions ================= */
Object.assign(UI.acts, {
  govRate(d) {
    const r = Gov.g.r, k = d.k, step = +d.d;
    r[k] = Math.round(R.clamp(+r[k] + step, 0, +d.max) * 10) / 10;
    Audio2.play('click'); UI.renderPanel(false); UI.updateHUD();
  },
  govSet(d) { Gov.g.r[d.k] = +d.v; Audio2.play('click'); UI.renderPanel(false); UI.updateHUD(); },
  govAid(d) {
    const n = Gov.giveAid(+d.v);
    if (n === -1) { UI.toast('Not enough money in the treasury', '🏛️', true); Audio2.play('error'); return; }
    if (!n) { UI.toast('Nobody is poor right now', '🤝'); return; }
    Audio2.play('coin'); UI.toast(`${n} poor citizens received ${tk(+d.v)} each`, '🤝'); UI.renderPanel(false); UI.updateHUD();
  },
  govBorders() { Game.togglePolicy('borders'); UI.renderPanel(false); },
  govBuild() { Audio2.play('open'); UI.openShop('community'); },
  bInfo(d) { const b = UI.byId(d.id); if (b) { UI.closePopover(); UI.openBuilding(b); } },
  landOf(d) { UI.showLand(+d.id); },
  regFilterGo(d) { UI.regState.filter = d.k; UI.regState.sort = d.k === 'rich' ? 'wealth' : 'age'; UI.panel.tab = 'people'; UI.renderPanel(true); },
});

/* ================= patches ================= */
(function patchUI6() {
  const baseInit = UI.init;
  UI.init = function () {
    baseInit.call(this);
    $('#btn-registry').onclick = () => { Audio2.play('open'); this.openRegistry(); };
    $('#btn-gov').onclick = () => { Audio2.play('open'); this.openGov(); };
    $('#pill-coins').onclick = () => { Audio2.play('open'); this.openGov('budget'); };
    $('#lvl').onclick = () => { Audio2.play('open'); this.openGov(); };
    $('#pill-happy').onclick = () => { Audio2.play('open'); this.openGov('welfare'); };
    $('#pill-pop').onclick = () => { Audio2.play('open'); this.openRegistry(); };
    this.updateHUD();
  };
  // building by the government: only on state land, paid from the treasury
  const baseCan = Game.canPlace;
  Game.canPlace = function (type, gx, gy, ignore) {
    if (!baseCan.call(this, type, gx, gy, ignore)) return false;
    if (Game._govFind || (UI.mode === 'place' && Render.ghost && !Render.ghost.preview && Render.ghost.type === type)) {
      const d = BUILDINGS[type];
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) if (Land.owner(gx + x, gy + y) > 0) return false;   // only government or public land
    }
    return true;
  };
  const baseStart = UI.startPlace;
  UI.startPlace = function (type) { Game._govFind = true; try { baseStart.call(this, type); } finally { Game._govFind = false; } };
  // the state may build as many public buildings as it can pay for
  Game.maxOwned = function (type) { return type === 'field' ? 8 + this.s.level * 3 : Infinity; };
  const basePlace = Game.placeNew;
  Game.placeNew = function (type, gx, gy) {
    const before = this.s.coins;
    const b = basePlace.call(this, type, gx, gy);
    if (b) {
      const spent = before - this.s.coins, d = BUILDINGS[type];
      if (spent > 0) Gov.record('out', 'construction', spent, d.cat === 'road' ? 'Roads' : d.cat === 'decor' ? 'Parks & decoration' : d.cat === 'house' ? 'State housing' : Gov.dept(type) === 'State enterprises' ? 'State enterprises' : 'Public buildings');
      b.pub = true;
      if (d.cat !== 'road') Gov.claim(gx, gy, d.w, d.h);
      if (d.cat !== 'road' && d.cat !== 'decor') Gov.log('🏗️', `Built a state ${d.name.toLowerCase()}`, spent, 'out');
    }
    return b;
  };
  // money texts in old news & events: coins → taka
  const fixTxt = s => String(s).replace(/(\d+(?:\.\d+)?) coins/g, (m, n) => tk(+n));
  const baseNews = UI.reg_news;
  UI.reg_news = function () { return fixTxt(baseNews.call(this)); };
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    let h = fixTxt(baseCit.call(this, p));
    // wealth & land section after the bank account
    const w = UI.wealthOf(p), hold = Land.holding(p);
    const adults = Life.living.filter(x => Life.ageM(x) >= 216);
    const rank = p.dead == null && Life.ageM(p) >= 216 ? adults.filter(x => Life.netWorth(x) > Life.netWorth(p)).length + 1 : null;
    const sec = `<div class="section-title">💰 Wealth & land</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">
      <div class="frow"><span>Net worth</span><b class="big">${tk(w.total)}</b></div>
      ${rank ? `<div class="frow"><span>Rank</span><b>#${rank} of ${adults.length} adults · ${Life.wealthClass(p).icon} ${Life.wealthClass(p).name}</b></div>` : ''}
      <div class="wbar">${[['cash', '#2e86de'], ['land', '#8e6e3c'], ['prop', '#27ae60'], ['biz', '#9b59b6'], ['car', '#e67e22']].map(([k, c]) => `<i style="width:${w.total > 0 ? Math.max(0, w[k]) / w.total * 100 : 0}%;background:${c}"></i>`).join('')}</div>
      <div class="row wrap" style="gap:4px;font-size:12px"><span class="chip">🏦 ${tkS(w.cash)}</span><span class="chip">🗺️ ${tkS(w.land)}</span><span class="chip">🏠 ${tkS(w.prop)}</span><span class="chip">🏢 ${tkS(w.biz)}</span>${w.car ? `<span class="chip">🚗 ${tkS(w.car)}</span>` : ''}</div>
      <div class="frow"><span>Land</span><span>${hold.tiles ? `<b>${hold.tiles} tiles</b> · ${hold.vacant} unbuilt${hold.sale ? ` · ${hold.sale} for sale` : ''} <button class="chip" data-act="landOf" data-id="${p.id}">📍 Show</button>` : '<span class="muted">Owns no land</span>'}</span></div>
      ${p.plan ? `<div class="frow"><span>Plan</span><b>🏗️ ${BUILDINGS[p.plan.type].name}${p.plan.rental ? ' to rent out' : ''} on their land</b></div>` : ''}
      ${p.ben ? `<div class="frow"><span>State support received</span><b>${tk(p.ben)}</b></div>` : ''}</div>`;
    const cut = h.indexOf('<div class="section-title">🏠 Home & property</div>');
    if (cut > 0) h = h.slice(0, cut) + sec + h.slice(cut);
    return h;
  };
})();
