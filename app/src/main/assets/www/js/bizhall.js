/* MRB World — 🏢 Business: every business in town in one place.
   A button of its own on the left. Tabs: Overview, Private, State, Top rated,
   Low rated and Auctions. Tap any business to see how it is doing and to put
   it up for auction (or choose a buyer from the offers). */
'use strict';

const BizHall = {
  sel: null, selTab: null, sort: 'worth', cat: 'all', show: 50,
  isBiz(b) {
    if (!b || b.cons !== undefined) return false;
    return b.priv ? !!(b.ent && b.owner) : (Fortune.commercial(b) || Gov.canPrivatize(b));
  },
  all() { return Game.s.buildings.filter(b => this.isBiz(b)); },
  name(b) { return b.priv && b.ent ? b.ent.name : `State ${BUILDINGS[b.type].name}`; },
  rating(b) { return b.rep || 1; },
  stars(b) { const r = this.rating(b); return Math.max(1, Math.min(5, Math.round((r - 0.5) / 1.1 * 4) + 1)); },
  starStr(b) { const s = this.stars(b); return '★'.repeat(s) + '☆'.repeat(5 - s); },
  /** sales of the last full year (or this year so far) */
  rev(b) { return b.priv && b.ent ? (b.ent.rev || b.ent.revY || 0) : (b.grev || b.grevY || 0); },
  prof(b) { return b.priv && b.ent ? (b.ent.prof ?? b.ent.profY ?? null) : null; },
  worth(b) { return Auction.valueOf(b); },
  staff(b) { return (Life.workers.get(b.id) || []).length; },
  catOf(b) { return BUILDINGS[b.type].cat; },
  status(b) { return b.closed ? { i: '🏚️', t: 'Closed', c: 'var(--red)' } : Fortune.status(b); },

  row(b, rank) {
    const a = Auction.open(b), st = this.status(b), o = b.priv ? Life.get(b.owner) : null;
    const who = o ? `👤 ${esc(Life.name(o))}` : '🏛️ State';
    const auc = a ? `<small style="color:var(--gold-dark,#b7791f)">🔨 ${a.st === 'decide' ? 'choose a buyer' : 'auction'} · ${a.offers.length} offers</small>` : '<small class="muted">🔨 Auction</small>';
    return `<button class="prow" data-act="bizSel" data-id="${b.id}">${rank ? `<span class="rank">${rank}</span>` : ''}<span class="pe"><img src="${UI.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span>
      <span class="pn"><b>${esc(this.name(b))}</b><small>${who} · <span style="color:#e0a800">${this.starStr(b)}</span> · ${st.i} · ${this.staff(b)} staff${this.rev(b) ? ` · sales ${tkS(this.rev(b))}/yr` : ''}</small></span>
      <span class="pb" style="text-align:right;display:flex;flex-direction:column;align-items:flex-end">${tkS(this.worth(b))}${auc}</span></button>`;
  },
  list(rows, more) {
    if (!rows.length) return '<p class="muted" style="text-align:center;margin:14px 0">None.</p>';
    let h = rows.slice(0, this.show).map((b, i) => this.row(b, more === 'rank' ? i + 1 : 0)).join('');
    if (rows.length > this.show) h += `<button class="btn btn-sm" style="margin:8px auto;display:block" data-act="bizMore">Show more (${rows.length - this.show} more)</button>`;
    return h;
  },
  sorted(rows) {
    const k = this.sort;
    const f = k === 'rating' ? b => this.rating(b) : k === 'sales' ? b => this.rev(b) : k === 'staff' ? b => this.staff(b) : b => this.worth(b);
    return rows.map(b => [f(b), b]).sort((x, y) => y[0] - x[0]).map(x => x[1]);
  },
  chips() {
    const s = [['worth', '💰 Value'], ['rating', '⭐ Rating'], ['sales', '🛒 Sales'], ['staff', '👷 Staff']];
    const c = [['all', 'All'], ['business', '🏪 Shops & services'], ['factory', '🏭 Factories'], ['farm', '🌾 Farms']];
    return `<div class="row wrap" style="gap:4px;margin-bottom:4px"><span class="muted" style="font-size:12px;align-self:center">Sort:</span>${s.map(([k, n]) => `<button class="chip ${this.sort === k ? 'on' : ''}" data-act="bizSort" data-k="${k}">${n}</button>`).join('')}</div>
      <div class="row wrap" style="gap:4px;margin-bottom:6px">${c.map(([k, n]) => `<button class="chip ${this.cat === k ? 'on' : ''}" data-act="bizCat" data-k="${k}">${n}</button>`).join('')}</div>`;
  },
  byCat(rows) { return this.cat === 'all' ? rows : rows.filter(b => this.catOf(b) === this.cat); },
  help() {
    return `<div class="muted" style="font-size:12px;margin:2px 0 8px">👉 Tap any business to see how it is doing and to <b>🔨 put it up for auction</b>. Citizens send offers; you choose the buyer. A state business's money goes to the treasury, a private one's to its owner.</div>`;
  },

  /* ---------- tabs ---------- */
  overview() {
    const all = this.all(), priv = all.filter(b => b.priv), state = all.filter(b => !b.priv);
    const st = { '📈': 0, '➖': 0, '📉': 0 };
    for (const b of all) { const i = this.status(b).i; if (i in st) st[i]++; }
    const live = Auction.list.filter(a => Auction.live(Auction.norm(a))), wait = live.filter(a => a.st === 'decide');
    const tot = all.reduce((s, b) => s + this.rev(b), 0);
    const card = (v, d, act) => `<${act ? `button data-act="bizTab" data-k="${act}"` : 'div'} class="card"><div class="nm">${v}</div><div class="ds">${d}</div></${act ? 'button' : 'div'}>`;
    let h = this.help() + `<div class="grid sm">
      ${card(priv.length, '👤 Private businesses', 'private')}${card(state.length, '🏛️ State businesses', 'state')}
      ${card(tkS(tot), '🛒 Sales a year')}${card(`${st['📈']} / ${st['📉']}`, '📈 Growing / 📉 In decline')}
      ${card(live.length, '🔨 Auctions running', 'auctions')}${card(wait.length, '👉 Waiting for your choice', 'auctions')}</div>`;
    if (wait.length) {
      h += `<div class="section-title">👉 Choose a buyer</div>` + wait.map(a => { const b = Auction.bld(a); return b ? this.row(b) : ''; }).join('');
    }
    const rated = all.filter(b => !b.closed && (b.rh || []).length >= 6).sort((a, b) => this.rating(b) - this.rating(a));
    h += `<div class="section-title">⭐ Best rated</div>` + this.list(rated.slice(0, 5));
    h += `<div class="section-title">⚠️ Lowest rated</div>` + this.list(rated.slice(-5).reverse());
    h += `<div class="section-title">💰 Most valuable</div>` + this.list(all.map(b => [this.worth(b), b]).sort((x, y) => y[0] - x[0]).slice(0, 5).map(x => x[1]));
    return h;
  },
  private_() { return this.help() + this.chips() + this.list(this.sorted(this.byCat(this.all().filter(b => b.priv))), 'rank'); },
  state_() { return this.help() + this.chips() + this.list(this.sorted(this.byCat(this.all().filter(b => !b.priv))), 'rank'); },
  top() {
    const rows = this.all().filter(b => !b.closed).sort((a, b) => this.rating(b) - this.rating(a) || this.rev(b) - this.rev(a));
    return `<div class="muted" style="font-size:12px;margin-bottom:6px">⭐ Rated by their good name with customers: growing sales, good service, a capable owner and good luck raise it.</div>` + this.list(rows, 'rank');
  },
  low() {
    const rows = this.all().sort((a, b) => (a.closed ? -1 : 0) - (b.closed ? -1 : 0) || this.rating(a) - this.rating(b));
    return `<div class="muted" style="font-size:12px;margin-bottom:6px">⚠️ Falling sales, too few workers, a careless owner, old machines or bad luck. A business in trouble may do better under a new owner: put it up for auction.</div>` + this.list(rows, 'rank');
  },
  auctions() {
    const live = Auction.list.filter(a => Auction.live(Auction.norm(a))).sort((x, y) => (x.st === 'decide' ? 0 : 1) - (y.st === 'decide' ? 0 : 1));
    let h = this.help();
    if (!live.length) h += '<p class="muted" style="text-align:center;margin:14px 0">No auction is running. Tap a business in any tab and choose 🔨 to start one.</p>';
    for (const a of live) {
      const b = Auction.bld(a);
      if (!b) continue;
      h += `<div class="section-title" style="display:flex;align-items:center;gap:6px"><img src="${UI.thumb(b.type)}" style="width:28px;height:22px;object-fit:contain">${esc(this.name(b))}</div>` + Auction.card(b).replace('<div class="section-title">🔨 Auction</div>', '');
    }
    const done = Auction.list.filter(a => !Auction.live(a) && a.st !== 'void').slice(0, 10);
    if (done.length) {
      h += `<div class="section-title">📜 Past auctions</div>` + done.map(a => `<div class="news"><span class="ni">${a.st === 'sold' ? '🔨' : '⌛'}</span><div><small>${Life.dateStr(a.decided || a.m)}</small><div>${a.owner ? esc(a.name) : `State ${esc(BUILDINGS[a.type].name)}`} — ${a.st === 'sold'
        ? `sold to ${esc(Life.name(Life.get(a.winner)))} for ${tk(a.price)}${a.offers && a.offers.length > 1 ? ` (offer ${a.rank || 1} of ${a.offers.length})` : ''}`
        : a.st === 'stopped' ? 'auction stopped' : 'not sold'}</div></div></div>`).join('');
    }
    return h;
  },
  /** one business: its numbers, its health and its auction */
  detail(b) {
    const o = b.priv ? Life.get(b.owner) : null, st = this.status(b), p = this.prof(b);
    const row = (k, v) => `<div class="frow"><span>${k}</span><b>${v}</b></div>`;
    let h = `<button class="btn btn-sm" data-act="bizBack" style="margin-bottom:6px">← Back</button>
      <div class="card" style="text-align:left;align-items:stretch;gap:4px">
        <div style="display:flex;gap:10px;align-items:center"><img src="${UI.thumb(b.type)}" style="width:52px;height:42px;object-fit:contain">
          <div style="flex:1;min-width:0"><div class="nm">${esc(this.name(b))}</div><div class="muted" style="font-size:12px">${esc(BUILDINGS[b.type].name)} · ${b.priv ? 'private' : 'owned by the state'}</div></div></div>
        <div class="frow"><span>Owner</span>${o ? UI.chipP(o.id) : '<b>🏛️ The state</b>'}</div>
        ${row('Rating', `<span style="color:#e0a800">${this.starStr(b)}</span> ×${this.rating(b).toFixed(2)}`)}
        <div class="frow"><span>Now</span><span${st.c ? ` style="color:${st.c}"` : ''}>${st.i} ${esc(st.t)}</span></div>
        ${row(b.priv ? 'Value (owner’s part + capital)' : 'Value (building + land)', tk(this.worth(b)))}
        ${row('Sales a year', tk(this.rev(b)))}
        ${p != null ? row('Profit a year', tk(p)) : ''}
        ${b.priv && b.ent ? row('Company capital', tk(b.ent.cap || 0)) : ''}
        ${row('Staff', this.staff(b))}
        <div class="row" style="justify-content:flex-end;margin-top:4px"><button class="btn btn-sm" data-act="bizMap" data-id="${b.id}">🗺️ Open its full panel</button></div></div>`;
    h += Auction.card(b);
    if (Fortune.commercial(b)) h += Fortune.card(b);
    return h;
  },
  render(t) {
    if (this.selTab !== t) { this.sel = null; this.show = 50; }
    this.selTab = t;
    if (this.sel != null) {
      const b = Game.s.buildings.find(x => x.id === this.sel);
      if (b && (this.isBiz(b) || Auction.open(b))) return this.detail(b);
      this.sel = null;
    }
    return t === 'private' ? this.private_() : t === 'state' ? this.state_() : t === 'top' ? this.top() : t === 'low' ? this.low() : t === 'auctions' ? this.auctions() : this.overview();
  },
  open(tab) {
    this.sel = null; this.selTab = null; this.show = 50;
    UI.nav = [];
    const w = Auction.waiting();
    const tabs = [
      { id: 'overview', name: 'Overview', icon: '🏢' }, { id: 'private', name: 'Private', icon: '👤' }, { id: 'state', name: 'State', icon: '🏛️' },
      { id: 'top', name: 'Top rated', icon: '⭐' }, { id: 'low', name: 'Low rated', icon: '⚠️' }, { id: 'auctions', name: w ? `Auctions (${w})` : 'Auctions', icon: '🔨' },
    ];
    UI.openSheet('🏢', 'Businesses', t => this.render(t), { tabs, tab: tab || 'overview', sig: () => `${Life.month()}|${Auction.list.length}` });
    UI.panel.bizHall = true;
  },
  badge() {
    const el = document.getElementById('badge-biz');
    if (!el) return;
    const n = window.Auction ? Auction.waiting() : 0;
    el.textContent = n ? String(n) : '';
    el.classList.toggle('on', n > 0);
  },
};
window.BizHall = BizHall;

(function wireBizHall() {
  // its own button on the left, after Permits
  const per = document.getElementById('btn-permits');
  if (per && !document.getElementById('btn-biz')) {
    const btn = document.createElement('button');
    btn.className = 'rbtn small'; btn.id = 'btn-biz'; btn.setAttribute('aria-label', 'Businesses: private and state, ratings and auctions');
    btn.innerHTML = '<span>🏢</span><em>Business</em><i class="badge" id="badge-biz"></i>';
    btn.onclick = () => { Audio2.play('open'); BizHall.open(); };
    per.after(btn);
  }
  const baseHUD = UI.updateHUD;
  UI.updateHUD = function () { const r = baseHUD.apply(this, arguments); try { BizHall.badge(); } catch (e) { /* not ready */ } return r; };
})();

Object.assign(UI.acts, {
  bizSel(d) { BizHall.sel = +d.id; Audio2.play('open'); UI.renderPanel(true); },
  bizBack() { BizHall.sel = null; UI.renderPanel(false); },
  bizSort(d) { BizHall.sort = d.k; BizHall.show = 50; UI.renderPanel(false); },
  bizCat(d) { BizHall.cat = d.k; BizHall.show = 50; UI.renderPanel(false); },
  bizMore() { BizHall.show += 50; UI.renderPanel(false); },
  bizTab(d) { if (UI.panel) { UI.panel.tab = d.k; BizHall.sel = null; UI.renderPanel(true); } },
  bizMap(d) { const b = UI.byId(d.id); if (b) { UI.closeSheet(); UI.openBuilding(b); } },
  bizOpen() { BizHall.open(); },
});
