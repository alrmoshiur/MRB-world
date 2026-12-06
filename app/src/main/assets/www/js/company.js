/* MRB World — companies want to grow, and they compete.
   • Every private business has its own account: its capital. Sales go in,
     wages, raw materials, upkeep and tax go out. Each month part of the
     profit is paid to the owner (and to shareholders, see stocks.js) and the
     rest stays in the company (thrifty owners keep more). A loss is paid from
     the capital first, then from the owner's own savings. Only when both are
     empty is the business in trouble (six such months: bankruptcy).
   • Companies use their capital to grow: they invest in quality (better
     machines, better service), rebuild into a bigger, more modern business,
     and when the capital is large enough and the market wants more, they open
     a branch ("Rah Bhuiyan Bakery 2").
   • Rivals compete. Businesses that make the same goods share the customers'
     money by quality and name, not only by how much they make: a better
     bakery sells more of its bread at the town price, a worse one sells less.
     A business that loses customers invests to win them back. Every business
     panel shows its market share and its rivals.
   • Selling a business needs the government's permission. When an owner finds
     a buyer (for a business that was for sale, or after accepting an offer),
     both ask the Permits Office. Approve, reject, or let the state buy it at
     the same price. If you do not decide within 10 minutes, it is approved. */
'use strict';

const COMPANY = {
  RESERVE_MONTHS: 3,        // months of costs a company keeps in its account
  Q_MAX: 1.8, Q_MIN: 0.6,   // quality limits
  SALE_PENDING_MAX: 6,
};
NEWS_ICON.invest = '📈';
NEWS_ICON.compete = '🥊';
Object.assign(GOV_LABEL, { stx: 'Share trading tax' });

const Company = {
  /** what the company owns: its value plus the money in its account */
  worth(b) { const e = b && b.ent; return e ? Math.max(0, (e.value || 0) + (e.cap || 0)) : 0; },
  /** monthly costs, from last year's books (or a first guess) */
  costM(b) { const e = b.ent; return Math.max(15, (e.cost || 0) / 12 || Life.bizCost(b.type) * 0.04); },
  reserve(b) { return this.costM(b) * COMPANY.RESERVE_MONTHS; },
  /** the share of a month's profit the company keeps: thrifty owners keep more */
  retainRate(o) { const thrift = o && o.tr ? o.tr[1] / 100 : 0.5; return 0.2 + thrift * 0.3; },
  /** how strongly customers prefer this business over its rivals */
  appeal(b) {
    const e = b.ent;
    if (!e) return 1;
    const years = Math.max(0, (Life.month() - (e.founded || 0)) / 12);
    const brand = 1 + Math.min(0.12, years * 0.01);
    return R.clamp((e.q || 1) * brand * (b.rep || 1), 0.4, 2.4);
  },

  /** the month's result goes into the company; the owner (and shareholders) are paid from it */
  settle(b, owner, net, paidWages) {
    const e = b.ent;
    // the wages already left the account on payday; the rest of the month's result goes in now
    e.cap = (e.cap || 0) + net + (paidWages || 0);
    if (e.cap < 0) {
      // a loss beyond the capital: the owner puts in their own savings
      const x = Math.min(Math.max(0, owner.bal), -e.cap);
      if (x > 0) { owner.bal -= x; e.cap += x; e.ownInY = (e.ownInY || 0) + x; MoneyBook.move('ownerIn', x); }
      if (e.cap < -0.005) {
        e.loss = (e.loss || 0) + 1;
        MoneyBook.flow('writeoff', -e.cap);         // bills nobody could pay: wages were paid that the company never had
        e.cap = 0;
      }
    } else if (net > 0) e.loss = 0;
    if (net > 0 && e.cap > 0) {
      let keep = this.retainRate(owner);
      if (e.cap > this.reserve(b) * 4) keep *= 0.4;          // a full account pays out more
      const out = Math.min(e.cap, net * (1 - keep));
      if (out > 0) { e.cap -= out; this.payOut(b, owner, out); }
    }
  },
  /** payday: the company pays its staff (and its owner's salary) from its own account */
  payWage(b, gross) {
    b.ent.cap = (b.ent.cap || 0) - gross;
    b.mwage = (b.mwage || 0) + gross;
    MoneyBook.move('wages', gross);
    return gross;
  },
  /** money paid out of the company: to the owner here; shared with shareholders in stocks.js */
  payOut(b, owner, amt) {
    owner.bal += amt; owner.incY = (owner.incY || 0) + amt; owner.earned += amt;
    b.ent.drawY = (b.ent.drawY || 0) + amt;
    MoneyBook.move('draw', amt);
  },

  /** a company stops (bankrupt, or taken over by the state): what is left in its account goes somewhere, never lost */
  dissolve(b, to, why) {
    const e = b.ent;
    const left = (e ? e.cap || 0 : 0) + (b.mrev || 0) - (b.mcost || 0) - (b.mwage || 0) * 0;
    if (e) e.cap = 0;
    b.mrev = 0; b.mcost = 0; b.mwage = 0;
    if (Math.abs(left) < 1e-9) return;
    if (left < 0) { MoneyBook.flow('writeoff', -left); return; }          // unpaid bills
    if (to && to.id) { to.bal += left; Life.addEv(to, `Got ${tk(left)} left in the account of ${e ? e.name : 'the business'}`); }
    else Gov.collect(why || 'enterprise', left);
  },

  /* ---------- monthly: invest, grow, compete ---------- */
  monthly() {
    const m = Life.month();
    let news = 1 + Math.floor(Life.livingCount / 3000);
    let branches = 1 + Math.floor(Life.livingCount / 2500);
    for (const b of Game.s.buildings) {
      const e = b.ent;
      if (!b.priv || !e || b.cons !== undefined || b.closed) continue;
      // rivals improve too: an advantage fades unless the company keeps investing
      if (e.q != null) e.q = 1 + (e.q - 1) * 0.985;
      const o = Life.get(b.owner);
      if (!Life.alive(o)) continue;
      const reserve = this.reserve(b), spare = (e.cap || 0) - reserve;
      if (spare <= 20) continue;
      // a company that loses customers to a rival fights back
      const losing = e.mk && e.mkPrev && e.mk[1] < e.mkPrev[1] - 0.04;
      const ambition = o.tr ? o.tr[0] / 100 : 0.5;
      // 1) a branch: plenty of capital and a market that wants more
      if (branches > 0 && spare > Life.investment(b.type) * 1.2 && R.rnd() < 0.04 * (0.5 + ambition)) {
        if (this.openBranch(b, o)) { branches--; continue; }
      }
      // 2) quality: better machines and service win customers
      if (R.rnd() < (losing ? 0.5 : 0.12) * (0.6 + ambition)) {
        const amt = Math.round(spare * (losing ? 0.5 : 0.3) * 100) / 100;
        const cost = Life.bizCost(b.type);
        const q0 = e.q || 1;
        const q = Math.min(COMPANY.Q_MAX, q0 + 0.25 * amt / cost * (2 - Math.min(1.5, q0 - 0.5)));
        if (q - q0 < 0.005) continue;
        e.q = +q.toFixed(3);
        e.cap -= amt;
        e.reinvY = (e.reinvY || 0) + amt;
        e.invest = (e.invest || 0) + amt;
        Market.construction(amt);
        MoneyBook.move('reinvest', amt);
        Life.addLedger('investment', o.id, 'builders', amt, `${e.name}: better machines and service`);
        if (amt > cost * 0.15 && news > 0) {
          news--;
          const g = e.mk && GOODS[e.mk[0]];
          Life.addNews(losing ? 'compete' : 'invest', losing
            ? `${e.name} invests ${tk(amt)} to win back customers it lost to rivals${g ? ` in ${g.n.toLowerCase()}` : ''}. 🥊`
            : `${e.name} invests ${tk(amt)} of its capital in better machines and service. 📈`, [o.id]);
        }
      }
    }
    // remember this month's market shares (to see who is losing customers)
    for (const b of Game.s.buildings) if (b.ent && b._mk) { b.ent.mkPrev = b.ent.mk; b.ent.mk = [b._mk.g, +(b._mk.x / Math.max(1e-9, b._mk.tot)).toFixed(3)]; delete b._mk; }
    if (m % 12 === 0) this.yearly();
  },
  /** the yearly books, and the race in each market */
  yearly() {
    for (const b of Game.s.buildings) {
      const e = b.ent;
      if (!e) continue;
      e.draw = Math.round(e.drawY || 0); e.reinv = Math.round(e.reinvY || 0); e.ownIn = Math.round(e.ownInY || 0);
      e.drawY = 0; e.reinvY = 0; e.ownInY = 0;
    }
    // a new leader in a market is news
    const L = Life.L, lead = L.mktLead || (L.mktLead = {});
    const best = {};
    for (const b of Game.s.buildings) {
      const e = b.ent;
      if (!b.priv || !e || !e.mk) continue;
      const [g, sh] = e.mk;
      if (!best[g] || sh > best[g][1]) best[g] = [b.id, sh];
    }
    let n = 0;
    for (const g in best) {
      const [id, sh] = best[g];
      if (lead[g] && lead[g] !== id && sh > 0.2 && n < 2) {
        const b = Life.bmap.get(id), old = Life.bmap.get(lead[g]);
        if (b && b.ent && old && old.ent && old.ent.name !== b.ent.name && old.owner !== b.owner) { n++; Life.addNews('compete', `🥊 ${b.ent.name} overtook ${old.ent.name}: it now sells the most ${GOODS[g].n.toLowerCase()} in town (${Math.round(sh * 100)}% of sales).`, [b.owner].filter(Boolean)); }
      }
      lead[g] = id;
    }
  },
  /** the company pays for a new branch: land and building; the owner applies for the permit */
  openBranch(b, o) {
    const L = Life.L, m = Life.month(), e = b.ent;
    if (Life.ageM(o) < 21 * 12 || Life.ageM(o) > 70 * 12 || o.plan) return false;
    if (L.permits.some(x => x.st === 'pending' && (x.by === o.id || (x.type === b.type && !Life.heldPermit(x))))) return false;
    if (Life.businessesOf(o).length >= 5 || Market.opportunity(b.type) < 0.05) return false;
    const type = b.type, d = BUILDINGS[type];
    const n = 1 + Game.s.buildings.filter(x => x.ent && (x.ent.branchOf === b.id || x.id === b.id)).length;
    const name = `${e.name} ${n}`;
    let spot = Land.findPlot(o, type, { ownOnly: true }), landCost = 0;
    if (!spot) {
      spot = Land.findPlot(o, type, {});
      if (!spot) { L.noLand = m; return false; }
      landCost = spot.cost * (1 + Gov.rate('stamp')) * 1.02;
    }
    const fund = Math.round((landCost + Life.bizCost(type)) * 100) / 100;
    if ((e.cap || 0) - this.reserve(b) < fund) return false;
    e.cap -= fund;
    o.bal += fund;
    MoneyBook.move('branch', fund);
    Life.addLedger('branch', 'company:' + b.id, o.id, fund, `${e.name} pays for a new branch`);
    let landPaid = 0;
    if (landCost) landPaid = Land.buy(o, spot.gx, spot.gy, d.w, d.h, `Land for ${name}`);
    const app = { id: (L.permitSeq = (L.permitSeq || 0) + 1), kind: 'biz', by: o.id, type, name, inv: Life.bizCost(type), land: Math.round(landPaid), jobs: Math.floor(JOBS[type] ? JOBS[type][0] : 2), m, st: 'pending', gx: spot.gx, gy: spot.gy, branchOf: b.id };
    L.permits.unshift(app);
    if (L.permits.length > 80) L.permits.length = 80;
    Life.addEv(o, `${e.name} is doing well: applied for a permit to open a branch, ${name}`);
    Life.addNews('permit', `${e.name} is growing: ${Life.name(o)} asks permission to open a branch, ${name}, paid by the company. 📝`, [o.id]);
    Events.emit('permitNew', app);
    return true;
  },

  /* ---------- selling a business needs the government's permission ---------- */
  pendingSale(b) { return (Life.L.permits || []).find(a => a.st === 'pending' && a.kind === 'bizsale' && a.bid === b.id); },
  askSale(b, buyer, price, how) {
    const L = Life.L, e = b.ent, o = Life.get(b.owner);
    if (!e || !Life.alive(o) || !Life.alive(buyer)) return false;
    const pend = L.permits.filter(a => a.st === 'pending' && a.kind === 'bizsale');
    if (pend.length >= COMPANY.SALE_PENDING_MAX || pend.some(a => a.bid === b.id || a.buyer === buyer.id || a.by === buyer.id)) return false;
    price = Math.round(price);
    const app = { id: (L.permitSeq = (L.permitSeq || 0) + 1), kind: 'bizsale', by: o.id, buyer: buyer.id, bid: b.id, type: b.type, name: `Sale of ${e.name}`, biz: e.name, price, how: how || 'listing', m: Life.month(), st: 'pending' };
    if (!e.forSale) { e.forSale = price; e.saleM = Life.month(); app.listed = 1; }
    L.permits.unshift(app);
    if (L.permits.length > 80) L.permits.length = 80;
    Life.addEv(o, `Agreed to sell ${e.name} to ${Life.name(buyer)} for ${tk(price)}; asked the government for permission`);
    Life.addEv(buyer, `Agreed to buy ${e.name} for ${tk(price)}; waiting for the government's permission`);
    Life.addNews('permit', `${Life.name(o)} wants to sell ${e.name} to ${Life.name(buyer)} for ${tk(price)} and asks the government's permission. 📝`, [o.id, buyer.id]);
    Events.emit('permitNew', app);
    return true;
  },
  approveSale(app) {
    const b = Life.bmap.get(app.bid), o = Life.get(app.by), buyer = Life.get(app.buyer);
    const fail = why => { app.st = 'expired'; app.decided = Life.month(); app.why = why; if (b && b.ent && app.listed) b.ent.forSale = 0; return why; };
    if (!b || !b.priv || !b.ent) return fail('The business no longer belongs to the seller.');
    if (b.owner !== app.by || !Life.alive(o)) return fail('The business has a new owner now.');
    if (!Life.alive(buyer)) return fail('The buyer has passed away.');
    const need = app.price * (1 + Gov.rate('stamp'));
    if (buyer.bal < need) return fail(`${buyer.fn} no longer has enough money (${tk(buyer.bal)} of ${tk(need)}).`);
    Life._saleOK = true;
    try { Life.sellBusiness(b, buyer, app.price, app.how); } finally { Life._saleOK = false; }
    app.st = 'approved'; app.decided = Life.month(); app.bid2 = b.id;
    return null;
  },
  rejectSale(app) {
    const b = Life.bmap.get(app.bid), o = Life.get(app.by), buyer = Life.get(app.buyer), m = Life.month();
    app.st = 'rejected'; app.decided = m;
    if (b && b.ent) { b.ent.forSale = 0; b.ent.bought = m - 24; }        // no new sale for a while
    if (Life.alive(o)) Life.addEv(o, `The government did not allow the sale of ${app.biz} 😞`);
    if (Life.alive(buyer)) Life.addEv(buyer, `The government did not allow ${app.biz} to be sold to them`);
    Life.addNews('rejected', `The government did not allow ${app.biz} to be sold to ${buyer ? Life.name(buyer) : 'the buyer'}. It stays with ${o ? Life.name(o) : 'its owner'}.`, [app.by, app.buyer]);
  },
};
window.Company = Company;

/* ---------- the market: rivals and market shares ---------- */
Object.assign(Market, {
  appeal(pr) {
    if (pr.b) return pr.b.priv && pr.b.ent ? Company.appeal(pr.b) : (pr.b.rep || 1);
    return pr.p ? 0.92 : 1;
  },
  /** a business's money from one good this month (its biggest good is its market) */
  marketShare(b, g, x, tot) {
    if (!b.priv || !b.ent || !(tot > 0)) return;
    if (!b._mk || x > b._mk.x) b._mk = { g, x, tot };
    const s = this._sh || (this._sh = {});
    (s[g] || (s[g] = new Map())).set(b.id, x);
  },
  /** last month's sellers of a good: [[building id | 'others', money]] biggest first */
  rivals(g) {
    const s = this._shLast && this._shLast[g];
    return s ? [...s.entries()].sort((a, b) => b[1] - a[1]) : [];
  },
});

(function wireCompany() {
  // each market month starts a fresh count of who sold what
  const baseStep = Market.step;
  Market.step = function () {
    this._sh = {};
    const r = baseStep.apply(this, arguments);
    // all sellers (also the state and the self-employed) for the totals
    this._shLast = this._sh; this._shTot = {};
    for (const g in this.m.last || {}) this._shTot[g] = this.m.last[g].sold * this.m.p[g] + this.m.last[g].exp * this.exportPrice(g);
    return r;
  };
  // after the monthly books of the businesses: invest and grow
  const baseEnt = Life.enterprises;
  Life.enterprises = function () {
    const r = baseEnt.apply(this, arguments);
    try { Company.monthly(); } catch (e) { console.error(e); }
    return r;
  };
  // a sale goes to the Permits Office first
  const baseSell = Life.sellBusiness;
  Life.sellBusiness = function (b, buyer, price, how) {
    if (this._saleOK) return baseSell.call(this, b, buyer, price, how);
    return Company.askSale(b, buyer, price, how);
  };
  const baseApprove = Life.approve;
  Life.approve = function (app) {
    if (app.kind === 'bizsale') return Company.approveSale(app);
    // a branch paid by its company
    const err = baseApprove.call(this, app);
    if (!err && app.branchOf && app.bid) { const nb = this.bmap.get(app.bid) || Game.s.buildings.find(x => x.id === app.bid); if (nb && nb.ent) nb.ent.branchOf = app.branchOf; }
    return err;
  };
  const baseReject = Life.reject;
  Life.reject = function (app) {
    if (app.kind === 'bizsale') return Company.rejectSale(app);
    return baseReject.call(this, app);
  };
  // the state may buy a business while its sale waits for permission: the citizen's sale lapses
  const baseBuy = Gov.buyBusiness;
  Gov.buyBusiness = function (b) {
    const app = b && Company.pendingSale(b);
    // the state buys the company with the money in its account
    const keep = b && b.ent ? { ent: b.ent, mrev: b.mrev, mcost: b.mcost } : null;
    const err = baseBuy.call(this, b);
    if (!err && keep) { const tmp = { ent: keep.ent, mrev: keep.mrev, mcost: keep.mcost }; Company.dissolve(tmp, null, 'enterprise'); b.mrev = 0; b.mcost = 0; b.mwage = 0; }
    if (!err && app) { app.st = 'state'; app.decided = Life.month(); const buyer = Life.get(app.buyer); if (Life.alive(buyer)) Life.addEv(buyer, `Could not buy ${app.biz}: the government bought it`); }
    return err;
  };

  // the business panel: the company's account, quality and rivals
  const baseOpen = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseOpen.call(this, b, ...rest);
    if (!this.panel || !b || !b.ent) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t);
      const e = b.ent;
      if (!e || !b.priv) return h;
      const q = e.q || 1, stars = Math.max(1, Math.min(5, Math.round((q - 0.6) / 1.2 * 4) + 1));
      let card = `<div class="section-title">🏦 The company</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
        <div class="frow"><span>Capital (money in the company)</span><b>${tk(e.cap || 0)}</b></div>
        <div class="frow"><span>Worth (value + capital)</span><b>${tk(Company.worth(b))}</b></div>
        <div class="frow"><span>Quality</span><b>${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} ×${q.toFixed(2)}</b></div>
        ${e.draw != null ? `<div class="frow"><span>Paid out last year</span><b>${tk(e.draw)}</b></div><div class="frow"><span>Reinvested last year</span><b>${tk(e.reinv || 0)}</b></div>${e.ownIn ? `<div class="frow"><span>Owner had to put in</span><b style="color:var(--red)">${tk(e.ownIn)}</b></div>` : ''}` : ''}
        ${e.branchOf ? `<div class="frow"><span>Branch of</span><b>${esc((Life.bmap.get(e.branchOf) || {}).ent ? Life.bmap.get(e.branchOf).ent.name : '—')}</b></div>` : ''}
        <div class="muted" style="font-size:12px">The company keeps part of each month's profit (thrifty owners keep more) to cover bad months, invest in quality, rebuild bigger and open branches; the rest is paid to the owner${(Game.s.stx && Game.s.stx.list && Game.s.stx.list[b.id]) ? ' and the shareholders' : ''}.</div></div>`;
      if (e.mk) {
        const [g, sh] = e.mk, rv = Market.rivals(g).slice(0, 6), tot = rv.reduce((s, x) => s + x[1], 0);
        card += `<div class="section-title">🥊 Market: ${GOODS[g].i} ${esc(GOODS[g].n)}</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
          <div class="frow"><span>Its share of all sales in town</span><b>${Math.round(sh * 100)}%</b></div>
          ${rv.map(([id, x]) => { const rb = Life.bmap.get(id); return rb && rb.ent ? `<div class="frow"><span>${rb.id === b.id ? '<b>' : ''}${esc(rb.ent.name)}${rb.id === b.id ? '</b>' : ''} · ×${(rb.ent.q || 1).toFixed(2)}</span><b>${tot ? Math.round(x / tot * 100) : 0}%</b></div>` : ''; }).join('')}
          <div class="muted" style="font-size:12px">The list shows the private businesses that sell it. Businesses that make the same goods compete for the same customers. Better quality and an older name win a bigger share at the same price.</div></div>`;
      }
      return h + card;
    };
    this.renderPanel(false);
  };
})();
