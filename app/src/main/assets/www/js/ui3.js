/* MRB World — citizens UI: registry, profiles, households, land registry, zoning, cloud. */
'use strict';

const LOOK = {
  skin: ['#f5d0a9', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'],
  hair: ['#2b1d12', '#3b2a1a', '#5a3a22', '#1a1a1a', '#7a4e2d'],
  shirt: ['#e74c3c', '#3498db', '#f1c40f', '#9b59b6', '#2ecc71', '#e67e22', '#1abc9c', '#ff6fae'],
};
const NEWS_ICON = { found: '🏛️', birth: '👶', marriage: '💍', death: '🕯️', job: '💼', grad: '🎓', house: '🏡', build: '🏗️', buy: '🔑', sale: '🏷️', rent: '🏠', move: '🚚', immigrant: '🧳' };

Object.assign(UI, {
  regState: { filter: 'all', sort: 'age', q: '', limit: 60 },
  nav: [],

  personEmoji(p) {
    if (p.dead != null) return '⚰️';
    const a = Life.age(p);
    if (a < 3) return '👶';
    if (a < 18) return p.g === 'm' ? '👦' : '👧';
    if (a >= 65) return p.g === 'm' ? '👴' : '👵';
    return p.g === 'm' ? '👨' : '👩';
  },
  statusLine(p) {
    if (p.dead != null) return `Died ${Life.dateStr(p.dead)} at ${Life.age(p)}`;
    const a = Life.age(p);
    const st = Life.isStudent(p);
    if (p.job) return `${Life.jobTitle(p)}`;
    if (st) return st === 'school' ? 'School student' : 'University student';
    if (a < 6) return 'Child';
    if (a < 18) return 'Child';
    if (a >= LIFE.RETIRE) return 'Retired';
    return 'Unemployed';
  },
  portrait(p, size = 120) {
    const key = `cp:${p.id}:${p.dead != null}:${Life.age(p) < 13 ? 'k' : Life.age(p) >= 60 ? 'o' : 'a'}:${size}`;
    this.thumbs2 = this.thumbs2 || {};
    if (this.thumbs2[key]) return this.thumbs2[key];
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const x = c.getContext('2d');
    const s = size / 120;
    x.scale(s, s);
    const g = x.createRadialGradient(60, 50, 10, 60, 60, 70);
    g.addColorStop(0, p.dead != null ? '#e8e8e8' : '#ffffff'); g.addColorStop(1, p.dead != null ? '#bdbdbd' : (p.g === 'm' ? '#bfe3ff' : '#ffd6ea'));
    x.fillStyle = g; x.beginPath(); x.arc(60, 60, 60, 0, 7); x.fill();
    const age = Life.age(p), kid = age < 13, old = age >= 60;
    const skin = LOOK.skin[p.look[0] % 5], hair = old ? '#d9d9d9' : LOOK.hair[p.look[1] % 5], shirt = LOOK.shirt[p.look[2] % 8];
    const k = kid ? 0.82 : 1;
    x.translate(60, 70); x.scale(k, k);
    if (p.g === 'f') { x.fillStyle = hair; x.beginPath(); x.ellipse(0, 0, 30, 38, 0, 0, 7); x.fill(); }
    x.fillStyle = shirt; x.beginPath(); x.ellipse(0, 52, 42, 30, 0, Math.PI, 0); x.fill();
    x.fillRect(-42, 52, 84, 20);
    x.fillStyle = skin; x.fillRect(-8, 18, 16, 14);
    x.beginPath(); x.ellipse(0, -2, 25, 28, 0, 0, 7); x.fill();
    x.fillStyle = hair;
    if (p.g === 'm') { x.beginPath(); x.ellipse(0, -18, 26, 16, 0, Math.PI, 0); x.fill(); x.fillRect(-26, -18, 6, 12); x.fillRect(20, -18, 6, 12); }
    else { x.beginPath(); x.ellipse(0, -16, 27, 18, 0, Math.PI, 0); x.fill(); }
    x.fillStyle = '#2a1a10';
    x.beginPath(); x.arc(-9, 0, 3, 0, 7); x.arc(9, 0, 3, 0, 7); x.fill();
    x.strokeStyle = '#a0522d'; x.lineWidth = 2.5; x.beginPath(); x.arc(0, 8, 9, 0.2, Math.PI - 0.2); x.stroke();
    if (old) { x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(-14, -10); x.lineTo(-6, -11); x.moveTo(6, -11); x.lineTo(14, -10); x.stroke(); }
    if (p.g === 'f' && !kid) { x.fillStyle = '#ff7eb6'; x.beginPath(); x.arc(-20, -16, 4, 0, 7); x.fill(); }
    return (this.thumbs2[key] = c.toDataURL());
  },
  chipP(id, label) {
    const p = Life.get(id);
    if (!p) return '';
    return `<button class="chip pchip ${p.dead != null ? 'dead' : ''}" data-act="cit" data-id="${p.id}">${em(this.personEmoji(p))}${esc(label || Life.name(p))}${p.dead == null ? ` · ${Life.age(p)}` : ''}</button>`;
  },

  /* ================= registry ================= */
  openRegistry(tab) {
    this.nav = [];
    const tabs = [
      { id: 'people', name: 'Citizens', icon: '👥' }, { id: 'families', name: 'Homes', icon: '🏠' },
      { id: 'stats', name: 'Census', icon: '📊' }, { id: 'news', name: 'News', icon: '📰' }, { id: 'land', name: 'Land', icon: '🗺️' },
    ];
    this.openSheet('👥', `${Game.s.town || 'Town'} Registry`, t => this['reg_' + t](), { tabs, tab: tab || 'people', sig: () => `${Life.month()}` });
    this.bindRegistry();
  },
  bindRegistry() {
    const inp = document.getElementById('reg-q');
    if (inp && !inp._bound) {
      inp._bound = true;
      inp.addEventListener('input', () => { this.regState.q = inp.value; this.regState.limit = 60; const l = document.getElementById('reg-list'); if (l) l.innerHTML = this.regList(); });
    }
  },
  regFiltered() {
    const st = this.regState;
    const q = st.q.trim().toLowerCase();
    let arr = [...Life.people.values()];
    const f = st.filter;
    arr = arr.filter(p => {
      const alive = p.dead == null, a = Life.age(p);
      if (f === 'dead') return !alive;
      if (!alive) return false;
      if (f === 'kids') return a < 18;
      if (f === 'adults') return a >= 18 && a < 65;
      if (f === 'seniors') return a >= 65;
      if (f === 'single') return a >= 18 && !p.spouse;
      if (f === 'married') return !!p.spouse;
      if (f === 'jobless') return a >= 18 && a < 65 && !p.job && !Life.isStudent(p);
      if (f === 'homeless') return !p.home;
      return true;
    });
    if (q) arr = arr.filter(p => (Life.name(p) + ' ' + p.acct + ' #' + p.id).toLowerCase().includes(q));
    if (st.sort === 'age') arr.sort((a, b) => a.born - b.born);
    else if (st.sort === 'name') arr.sort((a, b) => Life.name(a).localeCompare(Life.name(b)));
    else if (st.sort === 'wealth') arr.sort((a, b) => b.bal - a.bal);
    else if (st.sort === 'young') arr.sort((a, b) => b.born - a.born);
    return arr;
  },
  regList() {
    const arr = this.regFiltered();
    const st = this.regState;
    let h = `<div class="muted" style="margin:2px 2px 8px">${arr.length} ${arr.length === 1 ? 'person' : 'people'}</div>`;
    for (const p of arr.slice(0, st.limit)) {
      h += `<button class="prow ${p.dead != null ? 'dead' : ''}" data-act="cit" data-id="${p.id}">
        <span class="pe">${this.personEmoji(p)}</span>
        <span class="pn"><b>${esc(Life.name(p))}</b><small>${Life.age(p)} yrs · ${esc(this.statusLine(p))}${p.spouse ? ' · 💍' : ''}</small></span>
        <span class="pb">${p.dead == null ? `${tkS(p.bal)}` : ''}</span></button>`;
    }
    if (arr.length > st.limit) h += `<div class="row center" style="margin-top:8px"><button class="btn btn-sm" data-act="regMore">Show more (${arr.length - st.limit})</button></div>`;
    return h;
  },
  reg_people() {
    const st = this.regState;
    const filters = [['all', 'All'], ['kids', 'Children'], ['adults', 'Adults'], ['seniors', 'Seniors'], ['single', 'Single'], ['married', 'Married'], ['jobless', 'Jobless'], ['homeless', 'Homeless'], ['dead', 'Deceased']];
    const sorts = [['age', 'Oldest'], ['young', 'Youngest'], ['name', 'Name'], ['wealth', 'Richest']];
    setTimeout(() => this.bindRegistry(), 0);
    return `<input id="reg-q" class="text" placeholder="🔎 Search name, ID or account…" value="${esc(st.q)}" style="font-size:15px;padding:8px 12px">
      <div class="fchips">${filters.map(([k, n]) => `<button class="chip ${st.filter === k ? 'on' : ''}" data-act="regFilter" data-k="${k}">${n}</button>`).join('')}</div>
      <div class="fchips">${sorts.map(([k, n]) => `<button class="chip ${st.sort === k ? 'on' : ''}" data-act="regSort" data-k="${k}">↕ ${n}</button>`).join('')}</div>
      <div id="reg-list">${this.regList()}</div>`;
  },
  reg_families() {
    const houses = Game.s.buildings.filter(b => BUILDINGS[b.type].cat === 'house').sort((a, b) => Life.residentsOf(b).length - Life.residentsOf(a).length);
    const homeless = Life.living.filter(p => !p.home);
    let h = '';
    if (Game.s.life.noLand && Life.month() - Game.s.life.noLand < 6) h += `<div class="card" style="text-align:left;align-items:stretch;border-color:#ffd27a;background:#fff8e6;margin-bottom:10px"><div class="nm">🏗️ Families need building land</div><div class="muted" style="font-size:12px">Citizens with savings want to buy plots, but no free land touches a road${Object.keys(Game.s.zones || {}).length ? ' inside your zones' : ''}. Build roads into empty areas, paint residential zones or expand the island.</div></div>`;
    if (homeless.length) h += `<div class="card" style="text-align:left;align-items:stretch;border-color:#f5b3ab;background:#fff3f1;margin-bottom:10px"><div class="nm">🏚️ ${homeless.length} without a home</div><div class="muted" style="font-size:12px">Build houses for rent, add roads & zones so families can build homes.</div><div class="row wrap" style="gap:4px;margin-top:6px">${homeless.slice(0, 12).map(p => this.chipP(p.id)).join('')}</div></div>`;
    h += '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">';
    for (const b of houses) {
      const res = Life.residentsOf(b);
      const owner = Life.get(b.owner);
      const fams = [...new Set(res.map(p => p.ln))];
      h += `<button class="card tap" style="text-align:left;align-items:stretch" data-act="household" data-id="${b.id}">
        <div class="row" style="gap:8px"><img src="${this.thumb(b.type)}" style="width:48px;height:40px;object-fit:contain">
        <div style="flex:1;min-width:0"><div class="nm" style="font-size:14px">${BUILDINGS[b.type].name} #${b.id}</div>
        <div class="muted" style="font-size:12px">${b.cons !== undefined ? '🚧 Under construction' : owner ? '🔑 ' + esc(Life.name(owner)) : '🏛️ State rental'}</div></div></div>
        <div class="row between" style="margin-top:6px"><span class="muted" style="font-size:12px">${fams.length ? esc(fams.join(', ')) + ' family' : 'Empty'}</span><span class="chip ${res.length > Life.capacity(b) ? 'bad' : ''}">👥 ${res.length}/${Life.capacity(b)}</span></div>
        ${b.forSale ? `<span class="chip" style="margin-top:4px">🏷️ For sale ${tkS(b.forSale)}</span>` : ''}</button>`;
    }
    return h + '</div>';
  },
  reg_stats() {
    const sm = Life.summary(), L = Game.s.life;
    const box = (i, v, n) => `<div class="card"><div class="ic" style="font-size:26px;height:30px">${i}</div><div class="nm">${v}</div><div class="ds">${n}</div></div>`;
    let h = `<div class="card" style="flex-direction:row;gap:10px;text-align:left;margin-bottom:10px"><div class="ic" style="font-size:30px;height:auto">📅</div>
      <div style="flex:1"><div class="nm">${Life.dateStr(Life.month())}</div><div class="muted" style="font-size:12px">1 month = 30 s · 1 year = 6 min · life expectancy ≈ 80 years (8 h)</div></div></div>`;
    h += `<div class="grid sm">${box('👥', sm.pop, 'Living')}${box('👨', sm.men, 'Men')}${box('👩', sm.women, 'Women')}${box('🧒', sm.kids, 'Children')}
      ${box('👴', sm.seniors, 'Seniors')}${box('💍', sm.couples, 'Couples')}${box('💼', `${sm.employed}/${sm.adults}`, 'Employed')}${box('🏚️', sm.homeless, 'Homeless')}
      ${box('🎂', sm.avgAge.toFixed(1), 'Average age')}${box('💰', fmt(sm.wealth), 'Citizens’ savings')}${box('🏛️', Math.round(Life.taxPerMin()) + '/min', 'Tax income')}${box('🧰', sm.jobsTotal, 'Job places')}
      ${box('👶', L.stats.births, 'Births')}${box('🕯️', L.stats.deaths, 'Deaths')}${box('💒', L.stats.marriages, 'Marriages')}${box('🏗️', L.stats.housesBuilt, 'Homes built')}</div>`;
    // age pyramid
    const groups = [];
    for (let g = 0; g < 10; g++) groups.push({ m: 0, f: 0 });
    for (const p of Life.living) { const i = Math.min(9, Math.floor(Life.age(p) / 10)); groups[i][p.g]++; }
    const max = Math.max(1, ...groups.map(g => Math.max(g.m, g.f)));
    h += `<div class="section-title">🧬 Age pyramid</div><div class="card pyramid">`;
    for (let i = 9; i >= 0; i--) {
      const g = groups[i];
      h += `<div class="pyr"><span class="l"><i style="width:${g.m / max * 100}%"></i><em>${g.m || ''}</em></span><span class="ag">${i * 10}${i === 9 ? '+' : '–' + (i * 10 + 9)}</span><span class="r"><i style="width:${g.f / max * 100}%"></i><em>${g.f || ''}</em></span></div>`;
    }
    h += `<div class="row between muted" style="font-size:12px;margin-top:4px"><span>👨 Men</span><span>Women 👩</span></div></div>`;
    // population history
    const hist = L.hist.slice(-40);
    if (hist.length > 1) {
      const W = 300, H = 90, mx = Math.max(...hist.map(x => x.pop), 1);
      const pts = hist.map((x, i) => `${(i / (hist.length - 1) * W).toFixed(1)},${(H - x.pop / mx * (H - 10) - 4).toFixed(1)}`).join(' ');
      h += `<div class="section-title">📈 Population by year</div><div class="card"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:110px"><polyline points="${pts}" fill="none" stroke="#3a9a2a" stroke-width="3" stroke-linejoin="round"/></svg>
        <div class="row between muted" style="font-size:12px;width:100%"><span>${hist[0].y}</span><span>max ${mx}</span><span>${hist[hist.length - 1].y}</span></div></div>`;
    }
    return h;
  },
  reg_news() {
    if (!Life.news.length) return '<p class="muted" style="text-align:center">No news yet.</p>';
    return Life.news.slice(0, 150).map(n => `<div class="news"><span class="ni">${NEWS_ICON[n.t] || '📰'}</span><div><small>${Life.dateStr(n.m)}</small><div>${esc(n.txt)}</div>
      ${n.p && n.p.length ? `<div class="row wrap" style="gap:4px;margin-top:4px">${n.p.slice(0, 4).map(id => this.chipP(id)).join('')}</div>` : ''}</div></div>`).join('');
  },
  reg_land() {
    const L = Game.s.life;
    const houses = Game.s.buildings.filter(b => BUILDINGS[b.type].cat === 'house');
    const owned = houses.filter(b => b.owner), forSale = houses.filter(b => b.forSale);
    let h = `<div class="grid sm"><div class="card"><div class="nm">${tkS(Life.landPrice())}</div><div class="ds">Land price / tile</div></div>
      <div class="card"><div class="nm">${owned.length}</div><div class="ds">Private homes</div></div>
      <div class="card"><div class="nm">${houses.length - owned.length}</div><div class="ds">Town rentals</div></div>
      <div class="card"><div class="nm">${tkS(L.stats.landSold || 0)}</div><div class="ds">Land sold to citizens</div></div></div>
      <div class="card" style="margin-top:10px;flex-direction:row;gap:10px;text-align:left"><div class="ic" style="font-size:30px;height:auto">🏘️</div>
      <div style="flex:1"><div class="nm">Zones: 🏘️ homes · 🏭 industry · 🏪 shops</div><div class="muted" style="font-size:12px">${Object.keys(Game.s.zones || {}).length ? Object.keys(Game.s.zones).length + ' tiles zoned. Citizens build homes, factories and shops in their own zones.' : 'No zones yet: citizens choose places by the neighbourhood (factories together, homes away from them, shops near homes).'}</div></div>
      <button class="btn btn-sm btn-green" data-act="zoneTool">Zone</button></div>`;
    if (forSale.length) h += `<div class="section-title">🏷️ For sale</div>` + forSale.map(b => `<button class="prow" data-act="household" data-id="${b.id}"><span class="pe">🏷️</span><span class="pn"><b>${BUILDINGS[b.type].name} #${b.id}</b><small>Seller: ${esc(Life.name(Life.get(b.owner)))}</small></span><span class="pb">${tkS(b.forSale)}</span></button>`).join('');
    h += `<div class="section-title">📜 Property & money ledger</div>`;
    if (!Life.ledger.length) h += '<p class="muted">No transactions yet.</p>';
    const who = x => x === 'town' ? 'Town' : x === 'builders' ? 'Builders' : String(x).split(',').map(id => Life.name(Life.get(+id))).join(', ');
    h += Life.ledger.slice(0, 60).map(e => `<div class="news"><span class="ni">${{ land: '🗺️', construction: '🏗️', 'house-sale': '🔑', inheritance: '📜', estate: '🏛️', property: '🏠' }[e.type] || '💱'}</span><div><small>${Life.dateStr(e.m)} · ${e.type}</small><div>${esc(who(e.from))} → ${esc(who(e.to))}: <b>${tkS(e.amt)}</b></div><div class="muted" style="font-size:12px">${esc(e.note || '')}</div></div></div>`).join('');
    return h;
  },

  /* ================= profile ================= */
  openCitizen(id, fromNav) {
    const p = Life.get(id);
    if (!p) return;
    if (!fromNav) this.nav.push(id);
    const render = () => this.citizenHTML(Life.get(id));
    this.closePopover();
    $('#sheet-icon').textContent = this.personEmoji(p);
    $('#sheet-title').textContent = Life.name(p);
    $('#sheet-wrap').classList.remove('hidden');
    document.body.classList.add('sheet-open');
    this.panel = { render, sig: () => `${Life.month()}`, tabs: null, tab: null };
    this.renderPanel(true);
  },
  citizenHTML(p) {
    const alive = p.dead == null;
    const sp = Life.get(p.spouse), fa = Life.get(p.father), mo = Life.get(p.mother);
    const sibs = new Set();
    for (const par of [fa, mo]) if (par) for (const k of par.kids) if (k !== p.id) sibs.add(k);
    const home = p.home ? Life.bmap.get(p.home) : null;
    const owned = Game.s.buildings.filter(b => b.owner === p.id);
    const st = Life.isStudent(p);
    const jt = Life.jobType(p);
    let h = this.nav.length > 1 ? `<button class="btn btn-grey btn-sm" data-act="navBack" style="margin-bottom:8px">‹ Back</button>` : '';
    h += `<div class="card office-hero"><img class="portrait" src="${this.portrait(p)}" style="width:84px;height:84px;border-radius:50%" alt="">
      <div class="body"><div class="nm" style="font-size:20px">${esc(Life.name(p))}</div>
      <div class="muted">${p.g === 'm' ? '♂ Male' : '♀ Female'} · ${alive ? Life.age(p) + ' years old' : 'Deceased'} · ID #${p.id}</div>
      <div class="row wrap" style="gap:4px;margin-top:4px"><span class="chip">🎂 ${Life.dateStr(p.born)}</span>${alive ? `<span class="chip ok">${esc(this.statusLine(p))}</span>` : `<span class="chip">⚰️ ${Life.dateStr(p.dead)} (age ${Life.age(p)})</span>`}</div></div></div>`;
    h += `<div class="section-title">👪 Family</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">
      <div class="frow"><span>💍 Spouse</span><span>${sp ? this.chipP(sp.id) : p.widow ? `Widowed ${this.chipP(p.widow)}` : '<span class="muted">Single</span>'}</span></div>
      <div class="frow"><span>👨 Father</span><span>${fa ? this.chipP(fa.id) : '<span class="muted">Founder generation</span>'}</span></div>
      <div class="frow"><span>👩 Mother</span><span>${mo ? this.chipP(mo.id) : '<span class="muted">Founder generation</span>'}</span></div>
      <div class="frow"><span>🧒 Children (${p.kids.length}${alive && p.g === 'f' && p.spouse ? ` of ~${p.wantKids} wished` : ''})</span><span class="wrapchips">${p.kids.map(id => this.chipP(id, Life.get(id) ? Life.get(id).fn : '')).join('') || '<span class="muted">None</span>'}</span></div>
      ${sibs.size ? `<div class="frow"><span>🤝 Siblings (${sibs.size})</span><span class="wrapchips">${[...sibs].map(id => this.chipP(id, Life.get(id) ? Life.get(id).fn : '')).join('')}</span></div>` : ''}
      ${p.due != null && alive ? `<div class="frow"><span>🤰 Expecting</span><span>due ${Life.dateStr(p.due)}</span></div>` : ''}</div>`;
    h += `<div class="section-title">💼 Work & education</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">
      <div class="frow"><span>Job</span><b>${p.job ? `${esc(Life.jobTitle(p))} · ${esc(Life.workplaceName(p))}` : st ? (st === 'school' ? 'Student (school)' : 'Student (university)') : alive && Life.age(p) >= LIFE.RETIRE ? 'Retired' : '—'}</b></div>
      ${p.job ? `<div class="frow"><span>Pay</span><b>${tk(Life.wageFor(p) / 12)}/month · from ${esc(Life.employerName(p))}</b></div>${p.pay ? `<div class="frow"><span>Last payday</span><b>${Life.dateStr(p.pay[0])} · ${tk(p.pay[1])}</b></div>` : ''}` : ''}
      <div class="frow"><span>Education</span><b>${EDU_NAMES[p.edu]}</b></div></div>`;
    h += `<div class="section-title">🏦 Bank account</div><div class="card bank" style="text-align:left;align-items:stretch;gap:6px">
      <div class="frow"><span>Account</span><b style="font-family:monospace">${p.acct}</b></div>
      <div class="frow"><span>Balance</span><b class="big">${tkS(p.bal)}</b></div>
      <div class="frow"><span>Income last year</span><b>${tkS(p.inc)}</b></div>
      <div class="frow"><span>Lifetime earnings</span><b>${tkS(p.earned)}</b></div>
      <div class="frow"><span>Taxes paid</span><b>${tkS(p.tax)}</b></div></div>`;
    h += `<div class="section-title">🏠 Home & property</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">
      <div class="frow"><span>Lives at</span><span>${home ? `<button class="chip" data-act="household" data-id="${home.id}">🏠 ${BUILDINGS[home.type].name} #${home.id}</button> <span class="muted">${home.owner === p.id ? 'owner' : home.owner ? 'family home' : 'renting'}</span>` : alive ? '<span class="chip bad">Homeless</span>' : '—'}</span></div>
      <div class="frow"><span>Owns</span><span class="wrapchips">${owned.length ? owned.map(b => `<button class="chip" data-act="household" data-id="${b.id}">🔑 ${BUILDINGS[b.type].name} #${b.id} · ${tkS(b.value || 0)}${b.forSale ? ' 🏷️' : ''}</button>`).join('') : '<span class="muted">No property</span>'}</span></div>
      ${home ? `<button class="btn btn-sm" data-act="showOnMap" data-id="${home.id}" style="align-self:center">📍 Show home on map</button>` : ''}</div>`;
    h += `<div class="section-title">📖 Life story</div><div class="timeline">${p.ev.slice().reverse().map(([m, t]) => `<div class="tl"><small>${Life.dateStr(m)}</small><div>${esc(t)}</div></div>`).join('')}</div>`;
    return h;
  },

  openHousehold(id) {
    const b = Game.s.buildings.find(x => x.id === +id);
    if (!b) return;
    const d = BUILDINGS[b.type];
    this.openSheet('🏠', `${d.name} #${b.id}`, () => {
      const res = Life.residentsOf(b);
      const owner = Life.get(b.owner);
      let h = this.nav.length ? `<button class="btn btn-grey btn-sm" data-act="navBack" style="margin-bottom:8px">‹ Back</button>` : '';
      h += `<div class="card office-hero"><img src="${this.thumb(b.type)}" class="th-img" alt=""><div class="body">
        <div class="nm">${d.name} #${b.id}</div>
        <div class="muted">${b.cons !== undefined ? '🚧 Under construction' : owner ? '🔑 Privately owned' : '🏛️ State rental housing'}</div>
        <div class="row wrap" style="gap:4px;margin-top:4px"><span class="chip">👥 ${res.length}/${Life.capacity(b) || d.pop}</span>${b.value ? `<span class="chip">💎 Value ${tkS(b.value)}</span>` : ''}${b.forSale ? `<span class="chip">🏷️ ${tkS(b.forSale)}</span>` : ''}${b.rental ? '<span class="chip">🏘️ Homes for rent</span>' : ''}${b.rentY ? `<span class="chip">Rent earned ${tkS(b.rentY)}</span>` : ''}</div></div></div>`;
      if (owner) h += `<div class="section-title">🔑 Owner</div><div class="row wrap" style="gap:4px">${this.chipP(owner.id)}</div>`;
      h += `<div class="section-title">👪 Residents</div>`;
      h += res.length ? res.sort((a, c) => a.born - c.born).map(p => `<button class="prow" data-act="cit" data-id="${p.id}"><span class="pe">${this.personEmoji(p)}</span><span class="pn"><b>${esc(Life.name(p))}</b><small>${Life.age(p)} yrs · ${esc(this.statusLine(p))}</small></span><span class="pb">${tkS(p.bal)}</span></button>`).join('') : '<p class="muted">Nobody lives here right now.</p>';
      h += `<div class="row center" style="margin-top:12px"><button class="btn btn-sm" data-act="showOnMap" data-id="${b.id}">📍 Show on map</button></div>`;
      return h;
    }, { sig: () => `${Life.month()}` });
  },
  housePopover(b) {
    const [sx, sy] = this.anchor(b);
    const d = BUILDINGS[b.type];
    const res = Life.residentsOf(b);
    const owner = Life.get(b.owner);
    this.popover(sx, sy, `<h4>${d.name} #${b.id}</h4>
      <div class="muted">${owner ? '🔑 ' + esc(Life.name(owner)) : '🏛️ State rental'} · 👥 ${res.length}/${d.pop}${!b.owner ? ` · rent ${tkS(Math.floor(b.rentPool || 0))}` : ''}</div>
      <div class="row wrap" style="gap:3px;margin-bottom:8px">${res.slice(0, 6).map(p => `<span class="em" style="font-size:20px">${this.personEmoji(p)}</span>`).join('')}${res.length > 6 ? '…' : ''}</div>
      <div class="row"><button class="btn btn-sm btn-green" data-act="household" data-id="${b.id}">👪 Residents</button><button class="btn btn-sm btn-grey" data-act="moveB" data-id="${b.id}">✋ Move</button></div>`);
  },

  /* ================= cloud ================= */
  openCloud() {
    this.openSheet('☁️', 'Online Database', () => {
      const c = Cloud.cfg();
      const prov = this.cloudTab || c.provider || 'server';
      const st = Cloud.status;
      const live = Cloud.enabled() && c.provider === prov;
      const badge = !live ? '<span class="chip">Not connected</span>' : st === 'ok' ? '<span class="chip ok">● Live</span>' : st === 'error' ? '<span class="chip bad">Error</span>' : `<span class="chip">${st}</span>`;
      let h = `<div class="fchips" style="margin-bottom:8px"><button class="chip ${prov === 'server' ? 'on' : ''}" data-act="cloudTab" data-k="server">🐬 MRB Server (MySQL)</button><button class="chip ${prov === 'firebase' ? 'on' : ''}" data-act="cloudTab" data-k="firebase">🔥 Firebase</button></div>`;
      if (prov === 'server') {
        h += `<div class="card" style="text-align:left;align-items:stretch;gap:8px">
          <div class="row between"><span class="nm">🐬 Your MySQL database</span>${badge}</div>
          <div class="muted" style="font-size:12px">Citizens, families, bank accounts, homes, news and the land ledger are stored live in your MySQL database through the MRB World server API on your website.</div>
          <label class="lbl">Server address</label><input id="cl-server" class="text" inputmode="url" autocapitalize="off" spellcheck="false" placeholder="https://yourwebsite.com/mrbworld" value="${esc((c.server || '').replace(/\/api\.php$/, ''))}">
          <div class="muted" style="font-size:12px">Type the exact address you open in your browser to see the MRB World admin page.</div>
          ${this.cloudTest ? `<div class="chip ${this.cloudTest.ok ? 'ok' : 'bad'}" style="white-space:normal;text-align:left">${this.cloudTest.ok ? '✅' : '⚠️'} ${esc(this.cloudTest.msg)}</div>` : ''}
          ${!(c.townId && c.provider === 'server') ? `<label class="lbl">Admin password (only needed once, to register this town)</label><input id="cl-pass" class="text" type="password" placeholder="••••••••">` : ''}
          ${c.townId && c.provider === 'server' ? `<label class="lbl">Town ID</label><div class="chip" style="user-select:text;-webkit-user-select:text;font-size:14px;justify-content:center">${esc(c.townId)}</div>
          <label class="lbl">Secret key (keep private — needed to load this town on another phone)</label><div class="chip" style="user-select:text;-webkit-user-select:text;font-size:11px;word-break:break-all;justify-content:center">${esc(c.token || '')}</div>` : ''}
          ${c.lastSync && c.provider === 'server' ? `<div class="muted" style="font-size:12px">Last sync: ${new Date(c.lastSync).toLocaleTimeString()} · ${c.lastCount || 0} citizen records</div>` : ''}
          ${Cloud.lastError && c.provider === 'server' ? `<div class="chip bad" style="white-space:normal">${esc(Cloud.lastError)}</div>` : ''}
          <div class="row wrap center" style="gap:8px;margin-top:4px">
            <button class="btn btn-sm" data-act="cloudTest">🩺 Test connection</button>
            <button class="btn btn-green btn-sm" data-act="cloudConnect">${live ? '🔄 Sync now' : '🔗 Connect & upload'}</button>
            ${live && Cloud.dashboardUrl() ? `<button class="btn btn-sm" data-act="cloudDash">🌐 Web dashboard</button>` : ''}
            ${live ? '<button class="btn btn-red btn-sm" data-act="cloudOff">Disconnect</button>' : ''}</div></div>
          <div class="section-title">⬇️ Load a town from the server</div>
          <div class="card" style="text-align:left;align-items:stretch;gap:8px">
          <label class="lbl">Town ID</label><input id="cl-town" class="text" placeholder="town-…">
          <label class="lbl">Secret key</label><input id="cl-token" class="text" placeholder="secret key">
          <button class="btn btn-sm" data-act="cloudRestore" style="align-self:center">⬇️ Load town</button></div>
          <div class="section-title">How it works</div>
          <div class="card" style="text-align:left;align-items:stretch"><ol class="steps">
            <li>Upload the <b>mrbworld</b> server folder to your website (e.g. <b>public_html/mrbworld</b>) with your <b>config.php</b>.</li>
            <li>Type the folder address above (e.g. https://yourdomain.com/mrbworld) and tap <b>Connect</b>.</li>
            <li>The server creates the tables automatically and gives this town an ID and secret key.</li>
            <li>Open the web dashboard to watch your citizens live from any browser.</li></ol></div>`;
      } else {
        h += `<div class="card" style="text-align:left;align-items:stretch;gap:8px">
          <div class="row between"><span class="nm">🔥 Firebase Realtime Database</span>${badge}</div>
          <label class="lbl">Database URL</label><input id="cl-url" class="text" placeholder="https://your-project-default-rtdb.firebaseio.com" value="${esc(c.url || '')}">
          <label class="lbl">Web API key (for secure sign-in)</label><input id="cl-key" class="text" placeholder="AIza…" value="${esc(c.apiKey || '')}">
          <label class="lbl">Town ID</label><input id="cl-town" class="text" placeholder="created automatically" value="${esc(c.provider === 'firebase' ? c.townId || '' : '')}">
          ${Cloud.lastError && c.provider === 'firebase' ? `<div class="chip bad" style="white-space:normal">${esc(Cloud.lastError)}</div>` : ''}
          <div class="row wrap center" style="gap:8px;margin-top:4px">
            <button class="btn btn-green btn-sm" data-act="cloudConnect">${live ? '🔄 Sync now' : '🔗 Connect & upload'}</button>
            <button class="btn btn-sm" data-act="cloudRestore">⬇️ Load town</button>
            ${live ? '<button class="btn btn-red btn-sm" data-act="cloudOff">Disconnect</button>' : ''}</div></div>
          <div class="section-title">Setup (free)</div>
          <div class="card" style="text-align:left;align-items:stretch"><ol class="steps">
            <li>console.firebase.google.com › create a project › <b>Realtime Database</b>.</li>
            <li>Authentication › Sign-in method › enable <b>Anonymous</b>.</li>
            <li>Database Rules:<pre>{ "rules": { "towns": { "$town": {
  ".read": "auth != null",
  ".write": "auth != null" } } } }</pre></li>
            <li>Paste the database URL and Web API key above, then Connect.</li></ol></div>`;
      }
      return h;
    }, { sig: () => `${Cloud.status}|${Cloud.cfg().lastSync}|${this.cloudTab}` });
  },

  /* ================= zoning ================= */
  enterZone() {
    this.exitMode();
    this.closeSheet();
    this.mode = 'zone'; this.zoneErase = false;
    this.updateZoneBar();
  },
  updateZoneBar() {
    this.setModebar(`<div class="lbl">${em(this.zoneErase ? '🧽' : '🏘️')}<span>${this.zoneErase ? 'Erase zones' : 'Paint homes zone'} · 2 fingers to move</span></div>
      <button class="rnd alt" data-act="zoneToggle">${this.zoneErase ? '🖌️' : '🧽'}</button><button class="rnd ok" data-act="exitMode">✓</button>`);
  },
  paintZone(gx, gy) {
    if (!Game.isUnlocked(gx, gy)) return;
    const z = Game.s.zones || (Game.s.zones = {});
    const k = gy * MAP + gx;
    if (this.zoneErase) delete z[k]; else z[k] = 1;
  },
});

Object.assign(UI.acts, {
  cit(d) { Audio2.play('click'); UI.openCitizen(+d.id); },
  navBack() {
    Audio2.play('close');
    UI.nav.pop();
    const prev = UI.nav[UI.nav.length - 1];
    if (prev !== undefined) UI.openCitizen(prev, true); else UI.openRegistry();
  },
  household(d) { Audio2.play('open'); UI.closePopover(); UI.openHousehold(+d.id); },
  regFilter(d) { UI.regState.filter = d.k; UI.regState.limit = 60; UI.renderPanel(false); Audio2.play('click'); },
  regSort(d) { UI.regState.sort = d.k; UI.renderPanel(false); Audio2.play('click'); },
  regMore() { UI.regState.limit += 80; const l = document.getElementById('reg-list'); if (l) l.innerHTML = UI.regList(); },
  showOnMap(d) {
    const b = Game.s.buildings.find(x => x.id === +d.id);
    if (!b) return;
    UI.closeSheet();
    const bd = BUILDINGS[b.type];
    Render.centerOn(b.gx + bd.w / 2, b.gy + bd.h / 2);
    Render.selected = b;
    setTimeout(() => { if (Render.selected === b) Render.selected = null; }, 4000);
  },
  zoneTool() { Audio2.play('click'); UI.enterZone(); },
  zoneToggle() { UI.zoneErase = !UI.zoneErase; UI.updateZoneBar(); Audio2.play('click'); },
  openCloud() { UI.openCloud(); },
  async cloudTest() {
    const server = $('#cl-server').value.trim();
    if (!server) { UI.toast('Enter your server address first', '🐬', true); return; }
    UI.cloudTest = { ok: true, msg: 'Testing…' }; UI.renderPanel(false);
    UI.cloudTest = await Cloud.test(server);
    Audio2.play(UI.cloudTest.ok ? 'unlock' : 'error');
    UI.renderPanel(false);
  },
  cloudTab(d) { UI.cloudTab = d.k; UI.renderPanel(false); Audio2.play('click'); },
  cloudDash() { const u = Cloud.dashboardUrl(); if (!u) return; if (window.AndroidBridge && AndroidBridge.openUrl) AndroidBridge.openUrl(u); else window.open(u, '_blank'); },
  async cloudConnect() {
    const prov = UI.cloudTab || Cloud.cfg().provider || 'server';
    let opts;
    if (prov === 'server') {
      const server = $('#cl-server').value.trim();
      if (!server) { UI.toast('Enter your server address', '🐬', true); return; }
      const pe = $('#cl-pass');
      opts = { provider: 'server', server, password: pe ? pe.value : '' };
    } else {
      const url = $('#cl-url').value.trim();
      if (!url) { UI.toast('Enter your Firebase database URL', '🔥', true); return; }
      opts = { provider: 'firebase', url, apiKey: $('#cl-key').value, townId: $('#cl-town').value };
    }
    UI.toast('Connecting to the database…', '☁️');
    const ok = await Cloud.connect(opts);
    UI.toast(ok ? 'Your town is live in the database!' : 'Database error: ' + Cloud.lastError, ok ? '✅' : '⚠️', !ok);
    UI.renderPanel(false);
  },
  cloudRestore() {
    const prov = UI.cloudTab || Cloud.cfg().provider || 'server';
    const town = ($('#cl-town') || {}).value || '';
    let opts;
    if (prov === 'server') {
      const server = $('#cl-server').value.trim(), token = $('#cl-token').value.trim();
      if (!server || !town.trim() || !token) { UI.toast('Enter the server address, Town ID and secret key', '🐬', true); return; }
      opts = { provider: 'server', server, townId: town, token };
    } else {
      const url = $('#cl-url').value.trim();
      if (!url || !town.trim()) { UI.toast('Enter the database URL and the Town ID to load', '☁️', true); return; }
      opts = { provider: 'firebase', url, apiKey: $('#cl-key').value, townId: town };
    }
    UI.confirm('Load town?', 'Your current town on this phone will be replaced by the online copy.', 'Load', async () => {
      try {
        const n = await Cloud.restore(opts);
        UI.toast(`Loaded ${n} citizens`, '✅');
        setTimeout(() => location.reload(), 800);
      } catch (e) { UI.toast(e.message, '⚠️', true); }
    });
  },
  cloudOff() { Cloud.disconnect(); UI.renderPanel(false); },
  toggleLifeToasts(d, el) { const s = Game.s.settings; s.lifeToasts = s.lifeToasts === false; el.classList.toggle('on', s.lifeToasts !== false); Game.save(); },
});

/* life news → toasts (throttled) */
Events.on('lifeNews', n => {
  if (Life.quiet) return;
  if (Game.s.settings.lifeToasts === false) return;
  if (!['marriage', 'birth', 'death', 'build', 'buy', 'immigrant', 'grad', 'house'].includes(n.t)) return;
  if (Date.now() - (UI.lastLifeToast || 0) < 7000) return;
  UI.lastLifeToast = Date.now();
  UI.toast(n.txt, NEWS_ICON[n.t] || '📰');
});
Events.on('month', () => {
  const L = Game.s.life;
  if (L && L.noLand === Life.month() && Date.now() - (UI.lastLandWarn || 0) > 240000 && !Life.quiet) {
    UI.lastLandWarn = Date.now();
    UI.toast('Families want to build homes but there is no free land beside roads. Add roads, zones or expand!', '🏗️');
  }
});
Events.on('citizenBuilding', d => { Render.burst(d.b.gx + 1, d.b.gy + 1, 'dust', 10); });
