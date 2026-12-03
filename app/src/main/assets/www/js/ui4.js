/* MRB World — permits office, private enterprises, richer citizen profiles. */
'use strict';

Object.assign(UI, {
  /* ================= permits ================= */
  openPermits() {
    this.openSheet('📝', 'Permits Office', () => {
      const all = Game.s.life.permits || [];
      const pend = all.filter(a => a.st === 'pending');
      let h = `<div class="card" style="flex-direction:row;gap:10px;text-align:left;margin-bottom:10px"><div class="ic" style="font-size:30px;height:auto">🏛️</div>
        <div style="flex:1"><div class="nm">Citizens ask your permission to build</div><div class="muted" style="font-size:12px">Citizens first buy the land, then ask to build on it with their own money: businesses, factories, schools, clinics, new streets and even new land. Approved projects are <b>privately owned</b> and pay taxes to the state. Citizens also ask for <b>public buildings</b> paid by the treasury, and an owner who wants to <b>sell a business</b> needs your permission. If you don't decide within <b>10 minutes</b>, a permit is approved automatically, <b>except</b> when the treasury has to pay (public buildings, a loan from the state bank) or a citizen wants to buy <b>government land</b>: those wait for your decision.</div></div></div>`;
      if (!pend.length) h += '<p class="muted" style="text-align:center;margin:16px 0">No applications waiting. Citizens apply when they have saved enough money and found land.</p>';
      for (const a of pend) {
        const p = Life.get(a.by);
        const kind = a.kind || 'biz';
        const dev = kind === 'road' || kind === 'expand';
        const lb = kind === 'landbuy', bs = kind === 'bizsale', held = Life.heldPermit(a), loan = kind === 'biz' ? Life.loanNeed(a) : 0;
        const sb = bs ? Life.bmap.get(a.bid) : null, se = sb && sb.ent, buyer = bs ? Life.get(a.buyer) : null;
        const d = dev ? null : BUILDINGS[a.type];
        const left = Math.max(0, (a.m + AUTO_APPROVE_MONTHS - Life.month()) * LIFE.MONTH_MS / 60000);
        const what = bs ? `${p ? esc(p.fn) : 'The owner'} wants to sell the business to ${buyer ? esc(Life.name(buyer)) : 'a buyer'}${a.how === 'deal' ? ' (accepted their offer)' : ''}` : kind === 'road' && a.forPlot ? `Road to reach ${p ? p.fn + "'s" : 'a'} new plot · ${a.tiles.length} road tile${a.tiles.length > 1 ? 's' : ''}, paid by them` : lb ? `Wants to buy ${(a.w || 2) * (a.h || 2)} tiles of government land for ${{ home: 'a family home', biz: 'a business', invest: 'building later' }[a.why] || 'building'}` : kind === 'road' ? `New street · ${a.tiles.length} road tiles` : kind === 'expand' ? (a.investor ? 'Buys a whole forest as an investment: lays a street, keeps most of the land, sells some plots' : 'Buys forest land, lays streets, sells plots') : kind === 'public' ? `Public ${d.name.toLowerCase()} · paid by the treasury` : `${d.name} on ${p ? p.fn + "'s" : 'their'} own land`;
        const pic = lb ? `<div class="em" style="font-size:44px;width:70px;text-align:center">🏷️</div>` : dev ? `<div class="em" style="font-size:44px;width:70px;text-align:center">${kind === 'road' ? '🛣️' : '🌳'}</div>` : `<img src="${this.thumb(a.type)}" style="width:70px;height:56px;object-fit:contain">`;
        const chips = bs
          ? `<span class="chip">🤝 Price ${tkS(a.price)}</span><span class="chip ok">🏛️ Stamp duty ${tkS(a.price * Gov.rate('stamp'))} for the state</span>${se ? `<span class="chip">💎 Value ${tkS(se.value || 0)}</span><span class="chip ${(se.prof || 0) < 0 ? 'bad' : ''}">📊 Profit ${tkS(se.prof || 0)}/yr</span>` : ''}${buyer ? `<span class="chip">🛒 Buyer:</span>${this.chipP(buyer.id)}<span class="chip">${this.wealthChip(buyer)}</span>` : ''}`
          : lb
          ? `<span class="chip">🗺️ Market price ${tkS(a.offer)}</span>${a.counter ? `<span class="chip ok">💬 Will pay up to ${tkS(a.counter)}</span>` : ''}<span class="chip">+ stamp duty for the state</span>${p ? `<span class="chip">${this.wealthChip(p)}</span>` : ''}`
          : kind === 'public'
          ? `<span class="chip ${Game.s.coins >= a.inv ? 'ok' : 'bad'}">🏛️ Treasury pays ${tkS(a.inv)} (has ${tkS(Game.s.coins)})</span>${a.jobs ? `<span class="chip">💼 ${a.jobs} state jobs</span>` : ''}`
          : `<span class="chip">💰 Their money ${tkS(a.inv)}</span>${kind === 'biz' ? `<span class="chip ok">🗺️ Land owned${a.land ? ` (bought for ${tkS(a.land)})` : ''}</span>` : ''}${a.jobs ? `<span class="chip">💼 ${a.jobs} new jobs</span>` : ''}
            <span class="chip ok">${kind === 'expand' ? `State gets ${tkS(Game.expandCost().coins)} for the land` : kind === 'road' ? 'Free for the state' : `Permit fee ${tkS(Life.permitFee(a.type))} + taxes`}</span>${p ? `<span class="chip">${this.wealthChip(p)}</span>` : ''}`;
        h += `<div class="card permit" style="text-align:left;align-items:stretch;gap:6px;margin-bottom:10px">
          <div class="row" style="gap:10px">${pic}
          <div style="flex:1;min-width:0"><div class="nm">${esc(a.name)}</div><div class="muted" style="font-size:12px">${what} · applied ${Life.dateStr(a.m)}</div>
          ${p ? this.chipP(p.id) : ''}</div></div>
          <div class="row wrap" style="gap:4px">${chips}
          ${loan ? `<span class="chip bad">🏦 Needs a state bank loan of ${tkS(loan)} (treasury money)</span>` : ''}
          ${held ? '<span class="chip">⏸️ Waits for your decision</span>' : `<span class="chip">⏳ Auto-approves in ${Math.ceil(left)} min</span>`}</div>
          ${p ? `<div class="muted" style="font-size:12px">“${esc(kind === 'road' && a.forPlot ? 'I bought a plot that has no road yet. Please let me build a short road to it with my own money, then I can build there.' : bs ? (a.how === 'deal' ? `${buyer ? buyer.fn : 'Someone'} made me a good offer for my business. With your permission I will sell it.` : `I would like to sell my business${p && Life.age(p) >= 65 ? ' and retire' : ''}. ${buyer ? buyer.fn : 'A buyer'} will pay ${tk(a.price)}. Please allow the sale.`) : lb ? { home: 'Our family needs a home and there is no free land left. Please sell us this government plot.', biz: 'I want to start a business on this plot. Sell it to me and I will put it to work.', invest: 'I would like to buy this government plot and build on it later.' }[a.why] || 'Please sell me this plot.' : a.kind === 'public' ? (a.why0 || 'The town needs it') + '. Please build it for all of us.' : this.pitch(p, a))}”</div>` : ''}
          <div class="row" style="gap:8px;justify-content:flex-end">
            ${a.gx != null || dev ? `<button class="btn btn-sm btn-grey" data-act="${dev || lb ? 'permitArea' : 'permitShow'}" data-id="${a.id}">📍 Site</button>` : ''}
            <button class="btn btn-sm btn-red" data-act="permitNo" data-id="${a.id}">Reject</button>
            ${bs && sb ? `<button class="btn btn-sm btn-grey" data-act="ent" data-id="${sb.id}">🏢 Business</button>` : ''}
            ${lb ? '' : `<button class="btn btn-sm btn-green" data-act="permitYes" data-id="${a.id}">Approve</button>`}</div>
          ${lb ? `<div class="row wrap" style="gap:6px;justify-content:flex-end"><span class="muted" style="font-size:12px;align-self:center">Sell at:</span>${[1, 1.5, 2, 3].map(x => `<button class="btn btn-sm ${x === 1 ? 'btn-green' : 'btn-gold'}" data-act="landSell" data-id="${a.id}" data-x="${x}">${x === 1 ? 'Market' : '×' + x} ${tkS(Math.round(a.offer * x))}</button>`).join('')}${a.counter ? `<button class="btn btn-sm btn-green" data-act="landSell" data-id="${a.id}" data-p="${a.counter}">💬 Their offer ${tkS(a.counter)}</button>` : ''}</div>` : ''}</div>`;
      }
      const ents = Game.s.buildings.filter(b => b.priv && b.ent);
      if (ents.length) {
        h += `<div class="section-title">🏢 Private enterprises (${ents.length})</div>`;
        h += ents.map(b => `<button class="prow" data-act="ent" data-id="${b.id}"><span class="pe"><img src="${this.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span>
          <span class="pn"><b>${esc(b.ent.name)}</b><small>${b.cons !== undefined ? '🚧 Under construction' : `${(Life.workers.get(b.id) || []).length} people · profit ${tkS(b.ent.prof || 0)}/yr`}</small></span><span class="pb">${tkS(b.ent.value || 0)}</span></button>`).join('');
      }
      const past = all.filter(a => a.st !== 'pending').slice(0, 20);
      if (past.length) h += `<div class="section-title">🗂️ Decisions</div>` + past.map(a => `<div class="news"><span class="ni">${{ approved: '✅', rejected: '❌', expired: '⌛', state: '🏛️', sold: '🏷️' }[a.st] || '•'}</span><div><small>${Life.dateStr(a.decided || a.m)}</small><div>${esc(a.name)} — ${a.kind === 'bizsale' ? (a.st === 'state' ? 'the state bought it' : a.st === 'approved' ? `sold for ${tk(a.price || 0)}` : a.st) : a.st === 'state' ? 'built by the state' : a.st === 'sold' ? `government land sold for ${tk(a.price || 0)}${a.price > a.offer ? ` (profit ${tk(a.price - a.offer)} over market)` : ''}` : a.st}</div></div></div>`).join('');
      return h;
    }, { sig: () => `${Life.pendingPermits().length}|${Life.month()}` });
  },
  pitch(p, a) {
    const t = p.tr || [50, 50, 50, 50, 50];
    const lines = [
      `I've saved for years. ${a.name} will give ${a.jobs} neighbours a job!`,
      a.kind === 'expand' ? `I will turn that forest into a neighbourhood with streets and plots for families.` : a.kind === 'road' ? `A new street will open land for ${Math.floor(a.tiles.length / 2)} new homes.` : `Our town needs a ${BUILDINGS[a.type].name.toLowerCase()}. I know this trade well.`,
      `I already bought the land. Please let me build — I'll pay my taxes on time.`,
      `With your permission I'll invest ${tk(a.inv)} of my own money in our town.`,
    ];
    return lines[(p.id + (t[0] > 75 ? 1 : 0) + (t[3] > 70 ? 2 : 0)) % lines.length];
  },
  wealthChip(p) { const c = Life.wealthClass(p); return `${c.icon} ${c.name}`; },

  openEnterprise(b) {
    this.openSheet('🏢', b.ent ? b.ent.name : BUILDINGS[b.type].name, () => {
      const e = b.ent || {};
      const o = Life.get(b.owner);
      const staff = (Life.workers.get(b.id) || []).filter(w => w.id !== b.owner);
      let h = this.nav.length ? `<button class="btn btn-grey btn-sm" data-act="navBack" style="margin-bottom:8px">‹ Back</button>` : '';
      h += `<div class="card office-hero"><img src="${this.thumb(b.type)}" class="th-img" alt=""><div class="body">
        <div class="nm">${esc(e.name || BUILDINGS[b.type].name)}</div><div class="muted">🏢 Private ${BUILDINGS[b.type].name} · founded ${Life.dateStr(e.founded || 0)}</div>
        <div class="row wrap" style="gap:4px;margin-top:4px"><span class="chip">💎 Value ${tkS(e.value || 0)}</span><span class="chip">💰 Invested ${tkS(e.invest || 0)}</span></div></div></div>`;
      h += `<div class="section-title">👔 Owner</div><div class="row wrap" style="gap:4px">${o ? this.chipP(o.id) : '—'}</div>`;
      h += `<div class="section-title">📊 Last year</div><div class="grid sm">
        <div class="card"><div class="nm">${tkS(e.rev || 0)}</div><div class="ds">Revenue</div></div>
        <div class="card"><div class="nm" style="color:${(e.prof || 0) < 0 ? 'var(--red)' : 'var(--green-dark)'}">${tkS(e.prof || 0)}</div><div class="ds">Profit after tax</div></div>
        <div class="card"><div class="nm">${staff.length}/${JOBS[b.type] ? Math.floor(JOBS[b.type][0]) : 0}</div><div class="ds">Employees</div></div>
        <div class="card"><div class="nm">×${(e.wm || 1).toFixed(2)}</div><div class="ds">Pay vs. town rate</div></div></div>`;
      if (b.type === 'farmplot' && e.crop) h += `<div class="card" style="margin-top:10px;flex-direction:row;gap:8px"><span class="em" style="font-size:28px">${ITEMS[e.crop].icon}</span><span>Growing ${ITEMS[e.crop].name} for the town market</span></div>`;
      h += `<div class="section-title">👷 Staff</div>` + (staff.length ? staff.map(p => this.personRow(p)).join('') : '<p class="muted">Hiring…</p>');
      return h;
    }, { sig: () => `${Life.month()}` });
  },

  personRow(p) {
    return `<button class="prow ${p.dead != null ? 'dead' : ''}" data-act="cit" data-id="${p.id}"><span class="pe">${this.personEmoji(p)}</span>
      <span class="pn"><b>${esc(Life.name(p))}</b><small>${Life.age(p)} yrs · ${esc(this.statusLine(p))} · ${Life.wealthClass(p).icon}</small></span>
      <span class="pb">${p.dead == null ? `${tkS(p.bal)}` : ''}</span></button>`;
  },

  /* extra profile sections (inserted at the top of every citizen profile) */
  profileExtra(p) {
    const alive = p.dead == null;
    Life.ensureTraits(p);
    const act = Life.activity(p), wi = Life.wish(p), mood = Life.mood(p);
    const face = mood >= 75 ? '😄' : mood >= 55 ? '🙂' : mood >= 35 ? '😐' : '😟';
    const cls = Life.wealthClass(p);
    let h = '';
    if (alive) {
      h += `<div class="card now" style="text-align:left;align-items:stretch;gap:6px;margin-top:10px">
        <div class="frow"><span>Now</span><b>${act.i} ${esc(act.t)}</b></div>
        <div class="frow"><span>Wish</span><b>${wi.i} ${esc(wi.t)}</b></div>
        <div class="frow"><span>Mood</span><b>${face} ${mood}%</b></div>
        <div class="frow"><span>Class</span><b>${cls.icon} ${cls.name} · net worth ${tkS(Life.netWorth(p))}</b></div>
        ${p.car ? `<div class="frow"><span>Vehicle</span><b>🚗 ${VEHICLES[p.car.m].name} (since ${Life.yearOf(p.car.y)})</b></div>` : ''}</div>`;
    }
    h += `<div class="section-title">🧠 Personality</div><div class="card traits" style="text-align:left;align-items:stretch;gap:5px">${TRAITS.map((t, i) => `<div class="trait"><span>${t}</span><div class="bar"><i style="width:${p.tr[i]}%"></i><span>${p.tr[i]}</span></div></div>`).join('')}</div>`;
    const biz = Game.s.buildings.filter(b => b.priv && b.owner === p.id);
    if (biz.length) h += `<div class="section-title">🏢 Businesses owned</div><div class="row wrap" style="gap:4px">${biz.map(b => `<button class="chip" data-act="ent" data-id="${b.id}">🏢 ${esc(b.ent ? b.ent.name : BUILDINGS[b.type].name)}</button>`).join('')}</div>`;
    const apps = (Game.s.life.permits || []).filter(a => a.by === p.id).slice(0, 3);
    if (apps.length) h += `<div class="muted" style="font-size:12px;margin-top:6px">📝 Permit requests: ${apps.map(a => `${esc(a.name)} (${a.st})`).join(', ')}</div>`;
    return h;
  },
  databaseRecord(p) {
    const rows = [
      ['citizen_id', p.id], ['first_name', p.fn], ['last_name', p.ln], ['gender', p.g === 'm' ? 'male' : 'female'],
      ['born', Life.dateStr(p.born)], ['died', p.dead != null ? Life.dateStr(p.dead) : 'NULL'], ['age', Life.age(p)],
      ['father_id', p.father || 'NULL'], ['mother_id', p.mother || 'NULL'], ['spouse_id', p.spouse || 'NULL'], ['children', p.kids.join(', ') || '—'],
      ['home_id', p.home || 'NULL'], ['job', Life.jobTitle(p) || 'NULL'], ['workplace_id', p.job || 'NULL'], ['education', EDU_NAMES[p.edu]],
      ['account_no', p.acct], ['balance', Math.round(p.bal)], ['net_worth', Math.round(Life.netWorth(p))], ['wealth_class', Life.wealthClass(p).name],
      ['income_last_year', p.inc], ['lifetime_earned', Math.round(p.earned)], ['taxes_paid', Math.round(p.tax)], ['spent_total', Math.round(p.spent || 0)],
      ['vehicle', p.car ? VEHICLES[p.car.m].name : 'NULL'], ['traits', p.tr.join(' / ')], ['wanted_children', p.wantKids], ['life_expectancy', Math.round(p.life / 12) + ' yrs'],
    ];
    return `<details class="dbrec"><summary>🗄️ Full database record</summary><table>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table></details>`;
  },
});

Object.assign(UI.acts, {
  permits() { Audio2.play('open'); UI.openPermits(); },
  permitYes(d) {
    const a = (Game.s.life.permits || []).find(x => x.id === +d.id);
    if (!a) return;
    const err = Life.approve(a);
    if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); }
    else if (a.kind === 'bizsale') { Audio2.play('coin'); UI.toast(`Approved: ${a.biz} now belongs to ${Life.name(Life.get(a.buyer))}`, '🤝'); }
    else { Audio2.play('levelup'); UI.toast(`Approved: ${a.name}. Construction started!`, '✅'); const b = Game.s.buildings.find(x => x.id === a.bid); if (b) Render.burst(b.gx + 1, b.gy + 1, 'confetti', 24); }
    UI.renderPanel(false); UI.updateHUD();
  },
  permitNo(d) {
    const a = (Game.s.life.permits || []).find(x => x.id === +d.id);
    if (!a) return;
    UI.confirm('Reject this permit?', `${Life.name(Life.get(a.by))} will be disappointed and may not apply again for a few years.${a.kind === 'biz' ? ' They keep the land they bought.' : ''}`, 'Reject', () => { Life.reject(a); Audio2.play('close'); UI.openPermits(); UI.updateHUD(); });
  },
  permitShow(d) {
    const a = (Game.s.life.permits || []).find(x => x.id === +d.id);
    if (!a || a.gx == null) return;
    UI.closeSheet();
    const dd = BUILDINGS[a.type];
    Render.centerOn(a.gx + dd.w / 2, a.gy + dd.h / 2);
    Render.ghost = { type: a.type, gx: a.gx, gy: a.gy, moving: null, preview: true };
    UI.mode = 'place';
    UI.setModebar(`<div class="lbl">${em('📝')}<span>Proposed site: ${esc(a.name)}</span></div><button class="rnd no" data-act="placeNo">✕</button><button class="rnd ok" data-act="permitBack" data-id="${a.id}">✓</button>`);
  },
  permitArea(d) {
    const a = (Game.s.life.permits || []).find(x => x.id === +d.id);
    if (!a) return;
    UI.closeSheet();
    const tiles = a.kind === 'road' ? a.tiles : a.kind === 'landbuy' ? Life.landbuyTiles(a) : [];
    if (a.kind === 'expand') for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) tiles.push([a.cx * CHUNK + x, a.cy * CHUNK + y]);
    const c = tiles[Math.floor(tiles.length / 2)];
    Render.centerOn(c[0] + 0.5, c[1] + 0.5);
    Render.hl = { tiles, until: Date.now() + 6000 };
    UI.toast(a.kind === 'landbuy' ? 'The government plot they want to buy' : a.kind === 'road' ? 'The new street would go here' : 'This forest would become new land', '📍');
  },
  permitBack() { Render.ghost = null; UI.mode = null; UI.setModebar(null); UI.openPermits(); },
  ent(d) { const b = Game.s.buildings.find(x => x.id === +d.id); if (b) { Audio2.play('open'); UI.closePopover(); UI.openEnterprise(b); } },
});

/* profile: add the new sections */
(function patchProfile() {
  const base = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    let h = base.call(this, p);
    const cut = h.indexOf('<div class="section-title">👪 Family</div>');
    if (cut > 0) h = h.slice(0, cut) + this.profileExtra(p) + h.slice(cut);
    return h + this.databaseRecord(p);
  };
  const baseStatus = UI.statusLine;
  UI.statusLine = function (p) {
    if (p.dead == null && p.job && p.job !== 'farm') { const b = Life.bmap.get(p.job); if (b && b.priv && b.owner === p.id) return 'Business owner'; }
    return baseStatus.call(this, p);
  };
  const baseFilter = UI.regFiltered;
  UI.regFiltered = function () {
    const f = this.regState.filter;
    if (f === 'rich' || f === 'poor' || f === 'owners' || f === 'cars') {
      const keep = this.regState.filter; this.regState.filter = 'all';
      const arr = baseFilter.call(this); this.regState.filter = keep;
      if (f === 'rich') return arr.filter(p => (p.cls ?? 1) >= 3).sort((a, b) => Life.netWorth(b) - Life.netWorth(a));
      if (f === 'poor') return arr.filter(p => (p.cls ?? 1) === 0 && Life.age(p) >= 18);
      if (f === 'owners') return arr.filter(p => Life.ownsBusiness(p));
      return arr.filter(p => p.car);
    }
    return baseFilter.call(this);
  };
  const basePeople = UI.reg_people;
  UI.reg_people = function () {
    let h = basePeople.call(this);
    const st = this.regState;
    const extra = [['rich', '💎 Rich'], ['poor', '🪫 Poor'], ['owners', '🏢 Owners'], ['cars', '🚗 Car owners']];
    return h.replace('<div class="fchips">', `<div class="fchips">${extra.map(([k, n]) => `<button class="chip ${st.filter === k ? 'on' : ''}" data-act="regFilter" data-k="${k}">${n}</button>`).join('')}`);
  };
})();

Events.on('permitNew', a => {
  if (Life.quiet) return;
  const p = Life.get(a.by);
  UI.toast(`${p ? p.fn : 'A citizen'} asks your permission to open ${a.name}`, '📝');
  UI.updateHUD();
});
Events.on('entOpened', b => { if (!Life.quiet) { UI.toast(`${b.ent.name} opened for business!`, '🏢'); Render.burst(b.gx + 1, b.gy + 1, 'confetti', 20); } });

/* a permit's site preview must never turn into a purchase */
(function guardPreview() {
  const baseBar = UI.updatePlaceBar, baseOk = UI.confirmPlace;
  UI.updatePlaceBar = function (q) { if (Render.ghost && Render.ghost.preview) return; return baseBar.call(this, q); };
  UI.confirmPlace = function () { if (Render.ghost && Render.ghost.preview) { UI.acts.permitBack(); return; } return baseOk.call(this); };
})();
