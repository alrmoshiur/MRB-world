/* MRB World — the town's money book: every taka is accounted for.
   All the money in town is in three places: citizens' bank accounts, the
   state treasury, and the companies' own accounts (their capital). Money only
   moves between them (wages, shopping, taxes, rent, land, shares …) except
   when it crosses the town's border:
     in:  exports sold to other towns, trade and storage fees, bank interest
          on savings, newcomers' savings, bills a failed business could not pay
     out: imports bought from other towns, building materials and machine parts
          bought from outside, upkeep of state buildings, new forest land
   Each month the book compares the money at the start and at the end with the
   money that came in and went out. "Not traced" shows any difference, so a
   leak would be seen at once. The Government's 📒 Money tab shows the book. */
'use strict';

const MONEY_IN = {
  export: 'Exports sold to other towns', fees: 'Trade & storage fees', interest: 'Bank interest on savings', newcomers: "Newcomers' savings",
  writeoff: 'Bills a failed business could not pay', wagesOther: 'Wages paid by other employers',
};
const MONEY_OUT = {
  import: 'Imports from other towns', materials: 'Building materials & parts from outside', upkeep: 'Upkeep of state buildings', cars: 'Cars, fuel & repairs from outside', gone: 'Left town with people', forest: 'New land (forest) bought by the state',
};
const MONEY_MOVE = {
  wages: 'Wages & salaries', shopping: 'Shopping', tax: 'Taxes', draw: 'Profit paid to business owners', reinvest: 'Companies reinvesting', ownerIn: 'Owners covering losses',
  branch: 'Companies paying for branches', dividend: 'Dividends to shareholders', shares: 'Shares bought & sold', ipo: 'New shares sold by companies',
};

const MoneyBook = {
  cur: null,
  get B() { const s = Game.s; return s.money || (s.money = { hist: [], y: { f: {}, mv: {}, other: 0 }, last: null }); },
  period() { return this.cur || (this.cur = { f: {}, mv: {} }); },
  /** money crossing the town's border: + comes in, − goes out */
  flow(kind, amt) { if (!amt || !isFinite(amt)) return; const f = this.period().f; f[kind] = (f[kind] || 0) + amt; },
  /** money moving inside the town (for the statistics only) */
  move(kind, amt) { if (!(amt > 0) || !isFinite(amt)) return; const v = this.period().mv; v[kind] = (v[kind] || 0) + amt; },
  /** all the money in town right now */
  total() {
    let cit = 0, comp = 0, held = 0;
    for (const p of Life.living) cit += p.bal || 0;
    for (const b of Game.s.buildings) {
      if (b.ent) comp += b.ent.cap || 0;
      // money a business holds for a moment within the month (sales not yet booked)
      held += (b.mrev || 0) - (b.mcost || 0) + (b.rentPool || 0);
    }
    // money paid for building work that the builders and brick makers get at the next market
    if (Game.s.market) held += Game.s.market.cons || 0;
    const gov = Game.s.coins || 0;
    return { cit, gov, comp, held, all: cit + gov + comp + held };
  },
  /** close the month: what changed, what we know of, and what is not traced */
  close() {
    const B = this.B, t = this.total();
    if (B.last && Life.ready) {
      const per = this.period(), r2 = v => Math.round(v * 100) / 100;
      let known = 0; for (const k in per.f) known += per.f[k];
      const change = t.all - B.last.all, other = change - known;
      const rec = { m: Life.month(), open: r2(B.last.all), close: r2(t.all), f: {}, mv: {}, other: r2(other), cit: r2(t.cit), gov: r2(t.gov), comp: r2(t.comp) };
      for (const k in per.f) { rec.f[k] = r2(per.f[k]); B.y.f[k] = (B.y.f[k] || 0) + per.f[k]; }
      for (const k in per.mv) { rec.mv[k] = r2(per.mv[k]); B.y.mv[k] = (B.y.mv[k] || 0) + per.mv[k]; }
      B.y.other = (B.y.other || 0) + other;
      B.hist.push(rec);
      if (B.hist.length > 24) B.hist.shift();
      if (Life.month() % 12 === 0) { B.lastY = B.y; B.y = { f: {}, mv: {}, other: 0 }; }
    }
    B.last = { all: t.all, m: Life.month() };
    this.cur = null;
  },
  /** after loading or a long pause the book starts again from what is there */
  restart() { const B = this.B; B.last = null; this.cur = null; },
};
window.MoneyBook = MoneyBook;

(function wireMoneyBook() {
  // the month is closed when the next one begins (all its pieces have run by then)
  const baseStep = Life.step;
  Life.step = function () {
    try { MoneyBook.close(); } catch (e) { console.error(e); }
    return baseStep.apply(this, arguments);
  };
  // the upkeep of state buildings buys parts and services from outside the town
  const baseSpend = Gov.spend;
  Gov.spend = function (kind, amt) {
    const paid = baseSpend.apply(this, arguments);
    if (kind === 'upkeep' && paid > 0) MoneyBook.flow('upkeep', -paid);
    // forest bought for the town from outside (its land becomes the state's)
    else if (kind === 'landBuy' && paid > 0 && /forest/i.test(arguments[3] || '')) MoneyBook.flow('forest', -paid);
    return paid;
  };
  // newcomers bring their savings
  const baseMake = Life.makePerson;
  Life.makePerson = function (o) {
    const p = baseMake.call(this, o);
    if (p && p.bal > 0 && Life.ready) MoneyBook.flow('newcomers', p.bal);
    return p;
  };

  /* ---------- the Government's money book ---------- */
  const baseGov = UI.openGov;
  UI.openGov = function (tab) {
    baseGov.call(this, tab);
    if (!this.panel || !this.panel.tabs || this.panel.tabs.some(t => t.id === 'money')) return;
    this.panel.tabs.push({ id: 'money', name: 'Money book', icon: '📒' });
    if (tab === 'money') this.panel.tab = 'money';
    this.renderPanel(false);
  };
  UI.gov_money = function () {
    const B = MoneyBook.B, t = MoneyBook.total();
    const row = (k, v, cls) => `<div class="gov-row"><span class="lbl">${esc(k)}</span><b${cls ? ` style="color:${cls}"` : ''}>${tk(v)}</b></div>`;
    let h = `<div class="card" style="text-align:left;align-items:stretch;gap:4px"><div class="nm">📒 All the money in ${esc(Game.s.town || 'town')}: ${tk(t.all)}</div>
      ${row('👥 Citizens\' bank accounts', t.cit)}${row('🏛️ State treasury', t.gov)}${row('🏢 Companies\' capital', t.comp)}${Math.abs(t.held) >= 0.5 ? row('⏳ Sales not yet booked', t.held) : ''}
      <div class="muted" style="font-size:12px">Money moves between citizens, the state and companies. It only enters or leaves the town across its border: trade with other towns, bank interest, newcomers. Every month is checked: money at the start + what came in − what went out = money at the end. "Not traced" would show any difference.</div></div>`;
    const last = B.hist[B.hist.length - 1];
    const book = (title, f, mv, other, open, close) => {
      let s = `<div class="section-title">${title}</div><div class="card" style="text-align:left;align-items:stretch;gap:2px">`;
      if (open != null) s += row('At the start', open);
      const ins = Object.keys(f).filter(k => f[k] > 0.005).sort((a, b) => f[b] - f[a]), outs = Object.keys(f).filter(k => f[k] < -0.005).sort((a, b) => f[a] - f[b]);
      s += `<div class="muted" style="font-size:12px;margin-top:4px">➕ Came into town</div>` + (ins.length ? ins.map(k => row(MONEY_IN[k] || MONEY_OUT[k] || k, f[k], 'var(--green-dark)')).join('') : '<div class="muted" style="font-size:12px">—</div>');
      s += `<div class="muted" style="font-size:12px;margin-top:4px">➖ Left the town</div>` + (outs.length ? outs.map(k => row(MONEY_OUT[k] || MONEY_IN[k] || k, -f[k], 'var(--red)')).join('') : '<div class="muted" style="font-size:12px">—</div>');
      s += row('❔ Not traced', other || 0, Math.abs(other || 0) >= 1 ? 'var(--red)' : null);
      if (close != null) s += row('At the end', close);
      const mk = Object.keys(mv || {}).filter(k => mv[k] >= 0.5).sort((a, b) => mv[b] - mv[a]);
      if (mk.length) s += `<div class="muted" style="font-size:12px;margin-top:6px">🔁 Moved inside the town</div>` + mk.map(k => row(MONEY_MOVE[k] || k, mv[k])).join('');
      return s + '</div>';
    };
    if (last) h += book(`🗓️ ${Life.dateStr(last.m - 1)}`, last.f, last.mv, last.other, last.open, last.close);
    else h += '<p class="muted" style="text-align:center;margin:14px 0">The book starts with the next month.</p>';
    if (B.y && Object.keys(B.y.f).length) h += book(`📅 This year so far`, B.y.f, B.y.mv, B.y.other);
    if (B.lastY) h += book(`📅 Last year`, B.lastY.f, B.lastY.mv, B.lastY.other);
    if (B.hist.length > 1) {
      h += `<div class="section-title">📈 Month by month</div><div class="card" style="text-align:left;align-items:stretch;gap:2px">` +
        B.hist.slice().reverse().slice(0, 12).map(r => `<div class="gov-row"><span class="lbl">${Life.dateStr(r.m - 1)}</span><b>${tk(r.close)}</b><small class="muted" style="margin-left:6px">${r.close - r.open >= 0 ? '+' : '−'}${tk(Math.abs(r.close - r.open))}${Math.abs(r.other) >= 1 ? ` · ❔${tk(r.other)}` : ''}</small></div>`).join('') + '</div>';
    }
    return h;
  };
})();
