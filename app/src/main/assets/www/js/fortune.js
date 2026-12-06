/* MRB World — businesses rise and fall; the state auctions its businesses.
   • Every business (private or state) has a good name: its reputation. It
     changes by itself, month by month:
       – sales that grow bring more customers (word of mouth); falling sales
         drive customers away;
       – too few workers mean long queues and worse service;
       – a capable, hard-working owner runs a better business than a careless
         one; a child who inherited a business has nobody to run it well;
       – old machines and an old shop wear out (until it is modernised);
       – things happen: a master craftsman joins, a new product sells well,
         customers praise it, a big order comes from another town — or the
         machines break down, the staff quarrel, customers complain, a bad
         batch has to be thrown away, a good supplier is lost.
     Reputation and quality decide how much of the customers' money a business
     wins against its rivals. A business in decline sells less, loses money,
     uses up its capital, and in the end is sold or goes bankrupt. Each
     business panel shows whether it is growing or declining, and why.
   • The government can put any of its own businesses, factories and farms up
     for auction (🔨 on its panel), with a lowest price it will accept.
     For 2 minutes (4 months) citizens with savings bid against each other;
     the highest bidder buys it from the state (the money goes to the
     treasury, the buyer pays stamp duty) and runs it under the family name.
     The government can also sell at once to the highest bidder, or stop the
     auction. */
'use strict';

const FORTUNE = {
  REP_MIN: 0.5, REP_MAX: 1.6,
  EVENT_P: 0.012,          // chance of something happening to a business in a month
  AUCTION_MONTHS: 4,
  AUCTION_DECIDE: 40,   // months the government has to choose a buyer (20 minutes)
};
NEWS_ICON.fortune = '📣';
NEWS_ICON.auction = '🔨';

const FORTUNE_GOOD = [
  { k: 'craft', w: 3, t: n => `A skilled master craftsman joined ${n}: its goods got better`, q: 0.08 },
  { k: 'praise', w: 3, t: n => `Customers all over town praise ${n}`, rep: 0.12 },
  { k: 'product', w: 2, t: n => `${n} brought out something new that everyone wants`, rep: 0.18 },
  { k: 'order', w: 2, t: (n, x) => `${n} won a big order from another town (${tk(x)})`, order: 1 },
];
const FORTUNE_BAD = [
  { k: 'breakdown', w: 3, t: (n, x) => `The machines broke down at ${n}: repairs cost ${tk(x)} and work was slow`, repair: 1, q: -0.06 },
  { k: 'quarrel', w: 2, t: n => `The staff of ${n} quarrel: service got worse`, rep: -0.1 },
  { k: 'complaint', w: 3, t: n => `Customers complain about ${n}`, rep: -0.15 },
  { k: 'batch', w: 2, t: n => `${n} had to throw away a bad batch: customers lost trust`, rep: -0.22, q: -0.04, food: 1 },
  { k: 'supplier', w: 2, t: n => `${n} lost a good supplier: its goods got worse`, q: -0.05 },
];

const Fortune = {
  /** businesses whose fortune moves: private enterprises and the state's own businesses */
  commercial(b) {
    if (b.cons !== undefined || b.closed) return false;
    if (b.priv) return !!b.ent;
    const d = BUILDINGS[b.type];
    return !b.owner && ENT_TYPES.includes(b.type) && ['business', 'factory', 'farm'].includes(d.cat) && b.type !== 'field';
  },
  nameOf(b) { return b.ent ? b.ent.name : `the state ${BUILDINGS[b.type].name.toLowerCase()}`; },
  /** the revenue of the month just closed */
  monthRev(b) {
    if (b.ent) return b.ent.lastRev || 0;
    const g = b.grevY || 0, last = b._grev0 ?? 0;
    b._grev0 = g;
    return g >= last ? g - last : g;
  },
  /** sales of the last 3 months against the 3 before: > 1 growing */
  trend(b) {
    const h = b.rh || [];
    if (h.length < 6) return 1;
    const a = h.slice(-3).reduce((s, x) => s + x, 0), c = h.slice(-6, -3).reduce((s, x) => s + x, 0);
    return c > 0 ? a / c : a > 0 ? 1.5 : 1;
  },
  note(b, txt) {
    b.fx = (b.fx || []).concat([[Life.month(), txt]]).slice(-6);
  },
  monthly() {
    const m = Life.month();
    let news = 1 + Math.floor(Life.livingCount / 4000);
    for (const b of Game.s.buildings) {
      if (!this.commercial(b)) continue;
      const rv = this.monthRev(b);
      b.rh = (b.rh || []).concat([Math.round(rv * 100) / 100]).slice(-12);
      let rep = b.rep || 1, why = null;
      // sales: word of mouth, or customers drifting away
      const tr = this.trend(b);
      if (tr > 1.1) rep += 0.01;
      else if (tr < 0.85) { rep -= 0.01; why = why || 'sales are falling'; }
      // staff: jobs the market needs but nobody took (long queues, slow service)
      const want = Market.laborDemand({ type: b.type, key: b.id, n: Math.max(1, Math.floor((JOBS[b.type] || [2])[0])) });
      const staff = (Life.workers.get(b.id) || []).length;
      if (want >= 2 && staff < want * 0.5) { rep -= 0.012; why = why || 'not enough workers'; }
      // the owner: a capable, hard-working owner runs it better
      const o = b.priv ? Life.get(b.owner) : null;
      if (o && Life.alive(o)) {
        if (Life.ageM(o) < 216) { rep -= 0.006; why = why || 'the young owner cannot run it yet'; }
        else if (o.tr) { const s = (o.tr[2] + o.tr[0]) / 200; rep += (s - 0.5) * 0.012; if (s < 0.35) why = why || 'the owner runs it carelessly'; }
      }
      // old machines and an old shop
      const e = b.ent, since = e ? Math.max(e.founded || 0, e.upM || 0, e.bought || 0) : (b.built ?? 0);
      if (e && m - since > 120) { rep -= 0.003; why = why || 'old machines'; }
      // the good name slowly returns to normal
      rep = 1 + (rep - 1) * 0.99;
      b.rep = +R.clamp(rep, FORTUNE.REP_MIN, FORTUNE.REP_MAX).toFixed(3);
      b.why = why;
      // things happen
      if (R.rnd() < FORTUNE.EVENT_P) { if (this.event(b, o, rv, news > 0)) news--; }
    }
  },
  /** something good or bad happens to a business; returns true if it made the news */
  event(b, o, rv, toNews) {
    // a well-run, well-staffed business has more luck
    const skill = o && o.tr ? (o.tr[2] + o.tr[0]) / 200 : 0.5;
    const staffOk = (Life.workers.get(b.id) || []).length >= Market.laborDemand({ type: b.type, key: b.id, n: Math.max(1, Math.floor((JOBS[b.type] || [2])[0])) }) * 0.7;
    const good = R.rnd() < 0.35 + skill * 0.25 + (staffOk ? 0.08 : -0.08);
    const makesFood = (() => { const R0 = RECIPE[b.type === 'farmplot' ? 'crops' : b.type]; return R0 && (R0.crops || Object.keys(R0.out || {}).some(g => FOOD.has(g) || ['juice', 'sweets', 'dairy', 'meals'].includes(g))); })();
    const list = (good ? FORTUNE_GOOD : FORTUNE_BAD).filter(x => !x.food || makesFood);
    let r = R.rnd() * list.reduce((s, x) => s + x.w, 0), ev = list[0];
    for (const x of list) { r -= x.w; if (r <= 0) { ev = x; break; } }
    const name = this.nameOf(b), e = b.ent;
    let amt = 0;
    if (ev.rep) b.rep = +R.clamp((b.rep || 1) + ev.rep, FORTUNE.REP_MIN, FORTUNE.REP_MAX).toFixed(3);
    if (ev.q && e) e.q = +R.clamp((e.q || 1) + ev.q, COMPANY.Q_MIN, COMPANY.Q_MAX).toFixed(3);
    if (ev.q && !e) b.rep = +R.clamp((b.rep || 1) + ev.q, FORTUNE.REP_MIN, FORTUNE.REP_MAX).toFixed(3);
    if (ev.order) {
      // money from another town
      amt = Math.round(Math.max(rv, Life.bizCost(b.type) * 0.05) * (1 + R.rnd() * 2) * 100) / 100;
      MoneyBook.flow('export', amt);
      if (e) { e.cap = (e.cap || 0) + amt; e.revY = (e.revY || 0) + amt; e.profY = (e.profY || 0) + amt; }
      else { Gov.collect('enterprise', amt); b.grevY = (b.grevY || 0) + amt; b._grev0 = (b._grev0 || 0) + amt; }
    }
    if (ev.repair) {
      // the repairs are paid to the town's builders; what the account cannot pay makes it worse
      const cost = Math.round(Life.bizCost(b.type) * (0.04 + R.rnd() * 0.06) * 100) / 100;
      let paid = 0;
      if (e) { paid = Math.max(0, Math.min(e.cap || 0, cost)); e.cap -= paid; e.costY = (e.costY || 0) + paid; e.profY = (e.profY || 0) - paid; }
      else paid = Gov.spend('construction', cost, true, 'Repairs of state enterprises');
      if (paid > 0) Market.construction(paid);
      if (paid < cost * 0.99) { if (e) e.q = +R.clamp((e.q || 1) - 0.06, COMPANY.Q_MIN, COMPANY.Q_MAX).toFixed(3); else b.rep = +R.clamp((b.rep || 1) - 0.06, FORTUNE.REP_MIN, FORTUNE.REP_MAX).toFixed(3); }
      amt = cost;
    }
    const txt = ev.t(name, amt);
    this.note(b, (good ? '👍 ' : '👎 ') + txt);
    if (o && Life.alive(o)) Life.addEv(o, txt);
    if (toNews) { Life.addNews('fortune', `${good ? '👍' : '👎'} ${txt}.`, o ? [o.id] : []); return true; }
    return false;
  },
  /** a short line for the panels */
  status(b) {
    const tr = this.trend(b), rep = b.rep || 1;
    const pct = Math.round((tr - 1) * 100);
    if ((b.rh || []).length < 6) return { i: '🆕', t: 'Too new to tell', c: '' };
    if (tr > 1.08 || (rep > 1.1 && tr >= 0.97)) return { i: '📈', t: `Growing: sales ${pct >= 0 ? '+' : ''}${pct}% (last 3 months)`, c: 'var(--green-dark)' };
    if (tr < 0.9 || rep < 0.85) return { i: '📉', t: `In decline: sales ${pct}% (last 3 months)${b.why ? ' · ' + b.why : ''}`, c: 'var(--red)' };
    return { i: '➖', t: `Steady: sales ${pct >= 0 ? '+' : ''}${pct}%${b.why ? ' · watch out: ' + b.why : ''}`, c: '' };
  },
  card(b) {
    const s = this.status(b), rep = b.rep || 1;
    const stars = Math.max(1, Math.min(5, Math.round((rep - 0.5) / 1.1 * 4) + 1));
    const h = b.rh || [];
    let spark = '';
    if (h.length > 1) {
      const lo = Math.min(...h), hi = Math.max(...h), k = hi - lo || 1, w = 90, hh = 20;
      spark = `<svg width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" style="vertical-align:middle"><polyline points="${h.map((v, i) => `${(i / (h.length - 1) * w).toFixed(1)},${(hh - (v - lo) / k * hh).toFixed(1)}`).join(' ')}" fill="none" stroke="${s.c || '#888'}" stroke-width="1.6"/></svg>`;
    }
    return `<div class="section-title">${s.i} Business health</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
      <div class="frow"><span${s.c ? ` style="color:${s.c}"` : ''}>${esc(s.t)}</span>${spark}</div>
      <div class="frow"><span>Good name with customers</span><b>${'★'.repeat(stars)}${'☆'.repeat(5 - stars)} ×${rep.toFixed(2)}</b></div>
      ${(b.fx || []).slice().reverse().map(([m, t]) => `<div class="frow"><span style="font-size:12px">${esc(t)}</span><small class="muted">${Life.dateStr(m)}</small></div>`).join('')}
      <div class="muted" style="font-size:12px">Growing sales bring more customers; falling sales, too few workers, a careless owner and old machines drive them away. Good and bad luck happens too. The good name decides, with quality, how much a business sells against its rivals.</div></div>`;
  },
};
window.Fortune = Fortune;

/** a family at an auction is a family line (বংশ): everyone who carries the family name (wives join their husband's line) */
Life.familyKey = function (p) { return (p && p.ln) || ''; };

/* ---------- government auctions: citizens send offers, the government chooses ----------
   The government can auction a state business, or any citizen's business.
   For 2 minutes citizens send their offers (each one their own price; they
   may raise it once or twice). Then the government picks the buyer it likes:
   the highest offer, or someone who knows the trade, or a young family.
   A state business's money goes to the treasury; a citizen's business's money
   goes to its owner. */
const AUCTION_PITCH = {
  knows: ['🛠️', 'I work in this trade and know it inside out.'],
  many: ['🏢', 'I already run other businesses: this one will be in good hands.'],
  grow: ['🚀', 'I will make it the biggest in town.'],
  careful: ['🧮', 'I will run it carefully and keep it out of debt.'],
  young: ['🌱', 'Give a young person a chance.'],
  jobs: ['🤝', 'Every worker keeps their job.'],
  family: ['👪', 'It will be a family business for generations.'],
};
const Auction = {
  get list() { return Game.s.auctions || (Game.s.auctions = []); },
  /** still taking offers, or waiting for the government's choice */
  live(a) { return a.st === 'open' || a.st === 'decide'; },
  open(b) { return this.list.find(a => a.bid === b.id && this.live(this.norm(a))); },
  byId(id) { const a = this.list.find(x => x.id === +id); return a && this.norm(a); },
  /** auctions saved by v10.12 (the highest bid won) become offer auctions */
  norm(a) {
    if (a.offers) return a;
    a.offers = []; a.owner = 0; a.ask = a.reserve || a.value;
    for (const [pid, amt, m] of (a.bids || [])) if (!a.offers.some(o => o.p === pid)) a.offers.push({ p: pid, amt, m });
    if (a.st === 'unsold') a.st = 'lapsed';
    return a;
  },
  bld(a) { return Life.bmap.get(a.bid) || Game.s.buildings.find(x => x.id === a.bid); },
  /** what it is worth to the seller: the state's price, or the owner's part of the company (value + capital) */
  valueOf(b) { return b.priv ? Math.round(Company.worth(b) * (window.Stocks ? Stocks.ownerFrac(b) : 1)) : Gov.saleValue(b); },
  nameOf(a) { return a.owner ? a.name : `the state ${BUILDINGS[a.type].name.toLowerCase()}`; },
  canAuction(b) {
    if (!b || b.cons !== undefined) return false;
    return b.priv ? !!(b.ent && b.owner) : Gov.canPrivatize(b);
  },
  /** the building, if the auction can still go ahead */
  valid(a) {
    const b = this.bld(a);
    if (!b) return null;
    return a.owner ? (b.priv && b.ent && b.owner ? b : null) : (Gov.canPrivatize(b) ? b : null);
  },
  canPay(o) { const p = Life.get(o.p); return Life.alive(p) && p.bal >= o.amt * (1 + Gov.rate('stamp')); },
  start(b, frac) {
    if (!this.canAuction(b)) return 'This cannot be auctioned.';
    if (this.open(b)) return 'It is already up for auction.';
    if (b.priv && Company.pendingSale(b)) return 'A sale of this business is waiting for your decision in the Permits Office.';
    const value = this.valueOf(b), m = Life.month(), o = b.priv ? Life.get(b.owner) : null;
    const a = { id: (Game.s.aucSeq = (Game.s.aucSeq || 0) + 1), bid: b.id, type: b.type, owner: o ? o.id : 0, name: b.ent ? b.ent.name : '', m, end: m + FORTUNE.AUCTION_MONTHS, value, ask: Math.round(value * frac), offers: [], st: 'open' };
    this.list.unshift(a);
    const done = this.list.filter(x => !this.live(x));
    if (done.length > 20) Game.s.auctions = this.list.filter(x => this.live(x) || done.indexOf(x) < 20);
    if (o) {
      b.ent.forSale = 0;
      Life.addEv(o, `The government put ${a.name} up for auction: the money from the sale will come to me`);
      Life.addNews('auction', `🔨 The government put ${a.name} (owner: ${Life.name(o)}) up for auction. Asking price: ${tk(a.ask)}. Citizens can send offers for 2 minutes; the government chooses the buyer and the money goes to the owner.`, [o.id]);
    } else Life.addNews('auction', `🔨 The government put its ${BUILDINGS[b.type].name.toLowerCase()} up for auction. Asking price: ${tk(a.ask)}. Citizens can send offers for 2 minutes; the government chooses the buyer.`, []);
    Gov.log('🔨', `Auction opened: ${o ? a.name : 'state ' + BUILDINGS[b.type].name}`, a.ask, '');
    return null;
  },
  /** what a citizen would pay at most for it */
  worthTo(p, a) {
    const opp = Market.opportunity(a.type);
    const own = Life.jobType(p) === a.type ? 1.15 : 1;
    return a.value * (0.7 + R.rnd() * 0.6) * (1 + R.clamp(opp, -0.3, 0.6) * 0.5) * own;
  },
  bidders(a) {
    const stamp = Gov.rate('stamp'), min = a.ask * 0.5 * (1 + stamp), o = a.owner ? Life.get(a.owner) : null;
    return Life.living.filter(p => p.bal >= min && p.id !== a.owner && !(o && o.spouse === p.id) && Life.ageM(p) >= 22 * 12 && Life.ageM(p) < 70 * 12
      && !p.plan && (!p.tr || p.tr[0] >= 30) && Life.businessesOf(p).length < 4);
  },
  /** why a citizen wants it (they say so in their offer) */
  pitch(p, a) {
    const tr = p.tr || [50, 50, 50, 50, 50];
    if (Life.jobType(p) === a.type) return 'knows';
    if (Life.businessesOf(p).length >= 2) return 'many';
    if (tr[0] >= 75) return 'grow';
    if (tr[1] >= 70) return 'careful';
    if (Life.age(p) < 32) return 'young';
    return R.rnd() < 0.5 ? 'jobs' : 'family';
  },
  /** a month of the auction */
  /** one offer per family line, even after a bidder marries into a line that has already offered: the best offer stays */
  dedupe(a) {
    const best = new Map();
    for (const o of a.offers) { const k = Life.familyKey(Life.get(o.p)); const b = best.get(k); if (!b || o.amt > b.amt) best.set(k, o); }
    if (best.size === a.offers.length) return;
    for (const o of a.offers) {
      if (best.get(Life.familyKey(Life.get(o.p))) === o) continue;
      const p = Life.get(o.p);
      if (Life.alive(p)) Life.addEv(p, `Withdrew my offer for ${this.nameOf(a)}: my family already has one`);
    }
    a.offers = a.offers.filter(o => best.get(Life.familyKey(Life.get(o.p))) === o);
  },
  step(a) {
    if (!this.valid(a)) return this.void(a);
    this.dedupe(a);
    const m = Life.month(), stamp = Gov.rate('stamp');
    if (a.st === 'open') {
      // one offer per family line: the citizens who could bid, grouped by their family name
      const fams = new Map();
      for (const p of this.bidders(a)) { const k = Life.familyKey(p); let l = fams.get(k); if (!l) fams.set(k, l = []); l.push(p); }
      const own = a.owner && Life.get(a.owner);
      if (own) fams.delete(Life.familyKey(own));                 // the owner's family line does not bid for its own business
      let made = 0;
      for (const k of [...fams.keys()].sort(() => R.rnd() - 0.5).slice(0, 40)) {
        if (made >= 4) break;
        const members = fams.get(k);
        // a family that has made its offer: only that member may raise it
        const mine = a.offers.find(o => Life.familyKey(Life.get(o.p)) === k);
        if (R.rnd() > (mine ? 0.12 : 0.35)) continue;
        let p = null, worth = 0;
        if (mine) { p = Life.get(mine.p); if (!Life.alive(p)) continue; worth = this.worthTo(p, a); }
        else {
          // the family member for whom buying it pays best — and only if it pays at about the asking price
          let bestV = 0;
          for (const q of members) {
            const w = this.worthTo(q, a), v = Math.min(w, q.bal / (1 + stamp) * 0.92);
            if (w >= a.ask * 0.8 && v > bestV) { bestV = v; p = q; worth = w; }
          }
          if (!p) continue;
        }
        const most = Math.min(worth, p.bal / (1 + stamp) * 0.92);
        // each citizen sends their own price, a little under the most they would pay
        const amt = mine ? Math.min(Math.round(most), Math.round(mine.amt * (1.03 + R.rnd() * 0.07))) : Math.round(most * (0.82 + R.rnd() * 0.16));
        if (amt < a.ask * 0.5 || (mine && amt <= mine.amt)) continue;
        if (mine) { mine.amt = amt; mine.m = m; mine.up = (mine.up || 0) + 1; mine.fam = k; }
        else {
          if (a.offers.length >= 14) {
            const low = a.offers.reduce((x, y) => (y.amt < x.amt ? y : x));
            if (low.amt >= amt) continue;
            a.offers.splice(a.offers.indexOf(low), 1);
          }
          a.offers.push({ p: p.id, amt, m, why: this.pitch(p, a), fam: k });
        }
        made++;
        Life.addEv(p, `${mine ? 'Raised my offer to' : 'Offered'} ${tk(amt)} for ${this.nameOf(a)} at the government's auction`);
      }
      if (m >= a.end) this.closeOffers(a);
    } else if (m - a.end > FORTUNE.AUCTION_DECIDE) this.lapse(a);
  },
  /** no more offers: now the government chooses */
  closeOffers(a) {
    this.dedupe(a);
    const m = Life.month();
    if (!a.offers.length) {
      a.st = 'lapsed'; a.decided = m;
      Life.addNews('auction', `🔨 Nobody sent an offer for ${this.nameOf(a)}. The auction ended without a sale.`, []);
      return;
    }
    a.st = 'decide'; a.closed = m;
    const amts = a.offers.map(o => o.amt), lo = Math.min(...amts), hi = Math.max(...amts), n = a.offers.length;
    Life.addNews('auction', `🔨 Offers closed for ${this.nameOf(a)}: ${n} citizen${n > 1 ? 's' : ''} offered ${lo === hi ? tk(hi) : `${tk(lo)} to ${tk(hi)}`}. The government will choose the buyer.`, a.offers.map(o => o.p).slice(0, 6));
    if (!Life.quiet) { UI.toast(`Offers are in for ${this.nameOf(a)}: choose a buyer (Permits Office)`, '🔨'); UI.updateHUD(); }
  },
  /** the government sells to the citizen it chose */
  accept(a, pid) {
    if (!this.live(a)) return 'This auction is over.';
    const b = this.valid(a);
    if (!b) { this.void(a); return 'It can no longer be sold.'; }
    const o = a.offers.find(x => x.p === pid), p = o && Life.get(pid);
    if (!o || !Life.alive(p)) return 'This citizen is no longer alive.';
    const need = o.amt * (1 + Gov.rate('stamp'));
    if (p.bal < need) return `${p.fn} no longer has ${tk(need)} (with stamp duty).`;
    if (b.owner === pid) return `${p.fn} already owns it.`;
    const name = this.nameOf(a), seller = a.owner ? Life.get(b.owner) : null;
    if (a.owner) {
      Life._saleOK = true;
      try { Life.sellBusiness(b, p, o.amt, 'auction'); } finally { Life._saleOK = false; }
    } else {
      const err = Gov.sellState(b, p, o.amt, 'auction');
      if (err) return err;
    }
    const n = a.offers.length, rank = 1 + a.offers.filter(x => x.amt > o.amt).length;
    a.st = 'sold'; a.price = o.amt; a.winner = pid; a.decided = Life.month(); a.rank = rank; a.seller = seller ? seller.id : 0;
    const which = n === 1 ? 'the only offer' : rank === 1 ? `the highest of ${n} offers` : `not the highest: number ${rank} of ${n} offers`;
    if (a.owner) {
      const nw = Life.news[0];
      if (nw && nw.t === 'bizsale') nw.txt += ` The government chose this offer (${which}).`;
    } else Life.addNews('auction', `🔨 Sold! The government chose ${Life.name(p)}'s offer of ${tk(o.amt)} for ${name} (${which}${o.amt > a.value ? `, ${tk(o.amt - a.value)} above its value` : ''}). It is now ${b.ent.name}.`, [pid]);
    for (const x of a.offers) if (x.p !== pid) { const q = Life.get(x.p); if (Life.alive(q)) Life.addEv(q, `The government chose another buyer for ${name}; my offer of ${tk(x.amt)} was not taken`); }
    return null;
  },
  cancel(a) {
    a.st = 'stopped'; a.decided = Life.month();
    const o = a.owner && Life.get(a.owner);
    if (Life.alive(o)) Life.addEv(o, `The government stopped the auction of ${a.name}: it stays mine`);
    Life.addNews('auction', `🔨 The government stopped the auction of ${this.nameOf(a)}${a.owner ? '; it stays with its owner' : ''}.`, []);
  },
  lapse(a) {
    a.st = 'lapsed'; a.decided = Life.month();
    Life.addNews('auction', `🔨 The government chose none of the offers for ${this.nameOf(a)} in time; the auction ended without a sale.`, []);
  },
  void(a) { a.st = 'void'; a.decided = Life.month(); },
  monthly() { for (const a of this.list.slice()) if (this.live(this.norm(a))) this.step(a); },
  waiting() { return this.list.filter(a => a.st === 'decide').length; },

  /* ---------- the auction card on a business's panel ---------- */
  card(b) {
    const a = this.open(b), priv = !!b.priv;
    if (!a) {
      if (!this.canAuction(b)) return '';
      const v = this.valueOf(b), o = priv && Life.get(b.owner);
      const pend = priv && Company.pendingSale(b);
      return `<div class="section-title">🔨 ${priv ? 'Government auction' : 'Auction it to citizens'}</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">
        <div class="muted" style="font-size:12px">${priv
          ? `The government can put any business up for auction. Citizens send their offers for 2 minutes, then you choose the buyer you like best. The money goes to the owner${o ? `, ${esc(Life.name(o))}` : ''}; the buyer gets the business, its capital and its land.`
          : 'Citizens send their offers for 2 minutes, then you choose the buyer you like best: not necessarily the highest offer. The money goes to the treasury and the land goes with it.'} Its value: ${tk(v)}.</div>
        ${pend ? '<div class="muted" style="font-size:12px">⏳ A sale of this business is waiting for your decision in the Permits Office.</div>'
          : `<div class="row wrap" style="gap:6px;justify-content:flex-end"><span class="muted" style="font-size:12px;align-self:center">Asking price:</span>
          ${[0.75, 1, 1.25].map(f => `<button class="btn btn-sm ${f === 1 ? 'btn-green' : 'btn-gold'}" data-act="aucStart" data-id="${b.id}" data-f="${f}">${Math.round(f * 100)}% · ${tkS(v * f)}</button>`).join('')}</div>`}</div>`;
    }
    const m = Life.month(), secs = mo => Math.ceil(Math.max(0, mo * LIFE.MONTH_MS / 1000));
    const seller = a.owner ? Life.get(b.owner) : null;
    const offers = a.offers.slice().sort((x, y) => y.amt - x.amt);
    const st = a.st === 'open' ? `Taking offers: ${secs(a.end - m)} s left` : `Offers closed: choose a buyer (${secs(a.end + FORTUNE.AUCTION_DECIDE - m)} s left)`;
    return `<div class="section-title">🔨 Auction</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
      <div class="frow"><span>${a.st === 'open' ? '⏳' : '👉'} ${esc(st)}</span></div>
      <div class="frow"><span>Asking price</span><b>${tk(a.ask)}</b></div>
      <div class="frow"><span>Value</span><b>${tk(a.value)}</b></div>
      <div class="frow"><span>The money goes to</span>${seller ? UI.chipP(seller.id) : '<b>🏛️ the treasury</b>'}</div>
      <div class="muted" style="font-size:12px">${offers.length ? `${offers.length} offer${offers.length > 1 ? 's' : ''}, one per family line (the member for whom it pays best). Choose any of them${a.st === 'open' ? ', now or when the offers close' : ''}: the buyer pays ${Math.round(Gov.rate('stamp') * 100)}% stamp duty on top.` : 'No offers yet.'}</div>
      ${offers.map(o => this.offerRow(a, o)).join('')}
      <div class="row" style="gap:8px;justify-content:flex-end;margin-top:4px"><button class="btn btn-sm btn-red" data-act="aucStop" data-id="${a.id}">Stop the auction</button></div></div>`;
  },
  offerRow(a, o) {
    const p = Life.get(o.p);
    if (!p) return '';
    const alive = Life.alive(p), ok = this.canPay(o), cls = WEALTH_CLASSES[p.cls ?? 1] || WEALTH_CLASSES[1];
    const n = alive ? Life.businessesOf(p).length : 0, pi = AUCTION_PITCH[o.why] || null, pct = Math.round(o.amt / (a.value || 1) * 100);
    const facts = [cls ? `${cls.icon} ${cls.name}` : '', Life.jobType(p) === a.type ? '🛠️ works in this trade' : '', n ? `🏢 owns ${n}` : '', o.up ? `raised ×${o.up}` : ''].filter(Boolean).join(' · ');
    return `<div style="display:flex;gap:8px;align-items:center;border-top:1px solid rgba(128,128,128,.25);padding-top:6px;margin-top:2px">
      <div style="flex:1;min-width:0">${UI.chipP(p.id)}<div class="muted" style="font-size:11px">${esc(facts)}</div>
      ${pi ? `<div style="font-size:12px">${pi[0]} “${esc(pi[1])}”</div>` : ''}
      <small class="muted">${pct}% of its value${!alive ? ' · ✝️ passed away' : !ok ? ' · ⚠️ cannot pay it now' : ''}</small></div>
      <div style="text-align:right"><b>${tk(o.amt)}</b><div><button class="btn btn-sm btn-gold ${ok ? '' : 'disabled'}" data-act="aucAccept" data-id="${a.id}" data-p="${p.id}">🔨 Sell</button></div></div></div>`;
  },
};
window.Auction = Auction;

Object.assign(Gov, {
  /** a state business becomes a citizen's: the price into the treasury, stamp duty on top */
  sellState(b, buyer, price, how) {
    if (!this.canPrivatize(b)) return 'This cannot be sold to a citizen.';
    const d = BUILDINGS[b.type], stamp = price * this.rate('stamp');
    if (buyer.bal < price + stamp) return `${buyer.fn} cannot pay ${tk(price + stamp)}.`;
    buyer.bal -= price + stamp;
    this.collect('bizSell', price, d.name);
    this.collect('stamp', stamp);
    // takings of the month not yet booked stay with the state
    if (b.mrev) { this.collect('enterprise', b.mrev); b.mrev = 0; }
    b.mcost = 0; b.mwage = 0;
    delete b.closed;
    b.priv = true; b.owner = buyer.id;
    b.ent = { name: Life.bizNameFor(buyer, b.type), invest: price, founded: Life.month(), value: price, wm: +(0.9 + (100 - (buyer.tr ? buyer.tr[1] : 50)) / 300).toFixed(2),
      crop: R.pick(Object.keys(CROPS).filter(c => CROPS[c].level <= Game.s.level)), bought: Life.month(), line: buyer.ln, cap: 0,
      hist: [{ n: `State ${d.name}`, by: 0, m: Life.month(), p: price }] };
    Land.transfer(b, buyer.id);
    Land.ver++;
    if (!buyer.job || buyer.job === 'self') buyer.job = b.id;
    Life.touch(buyer);
    const via = how === 'auction' ? ' at the government auction' : '';
    Life.addLedger('business-sale', buyer.id, 'town', price, `State ${d.name}${via}`);
    Life.addEv(buyer, `Bought the state ${d.name}${via} for ${tk(price)} (+ ${tk(stamp)} stamp duty). It is now ${b.ent.name}`);
    this.log(how === 'auction' ? '🔨' : '🏷️', `Sold the state ${d.name} to ${Life.name(buyer)}${via}`, price, 'in');
    if (how !== 'auction') Life.addNews('bizsale', `The government sold its ${d.name.toLowerCase()} to ${Life.name(buyer)} for ${tk(price)}. It is now ${b.ent.name}. 🤝`, [buyer.id]);
    if (Life._boV !== undefined) Life._boV++; else Life._boV = 1;
    Life.buildIndex();
    return null;
  },
});

(function wireFortune() {
  // after the businesses have closed their month (and the exchange has traded)
  const baseEnt = Life.enterprises;
  Life.enterprises = function () {
    const r = baseEnt.apply(this, arguments);
    try { Fortune.monthly(); } catch (e) { console.error(e); }
    try { Auction.monthly(); } catch (e) { console.error(e); }
    return r;
  };
  // the old direct sale uses the same path (and keeps the treasury's books)
  Gov.privatize = function (b) {
    if (!this.canPrivatize(b)) return 'This cannot be sold to a citizen.';
    if (Auction.open(b)) return 'It is up for auction: choose a buyer from the offers, or stop the auction first.';
    const price = this.saleValue(b), buyer = this.privateBuyer(b, price);
    if (!buyer) return `No citizen has ${tk(price * (1 + this.rate('stamp')))} to buy it right now.`;
    return this.sellState(b, buyer, price, 'direct');
  };
  // a business up for auction is not sold any other way (offers and listings wait)
  const baseAsk = Company.askSale;
  Company.askSale = function (b, buyer, price, how) {
    if (b && Auction.open(b)) return false;
    return baseAsk.apply(this, arguments);
  };
  // panels: business health, and the government's auction
  const baseEnt2 = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt2.call(this, b, ...rest);
    if (!this.panel || !b || !b.ent) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t);
      const cut = h.indexOf('<div class="section-title">🏦 The company</div>');
      const card = Fortune.card(b);
      const out = cut > 0 ? h.slice(0, cut) + card + h.slice(cut) : h + card;
      return b.priv && b.ent ? out + Auction.card(b) : out;
    };
    this.renderPanel(false);
  };
  const baseB = UI.openBuilding;
  UI.openBuilding = function (b) {
    baseB.call(this, b);
    if (!b || !this.panel || b.priv || !(Fortune.commercial(b) || Gov.canPrivatize(b))) return;
    const render = this.panel.render;
    this.panel.render = t => {
      let h = render(t);
      if (Fortune.commercial(b)) h += Fortune.card(b);
      else if (b.closed) h += `<div class="card" style="margin-top:10px;text-align:left"><div class="muted" style="font-size:12px">🏚️ Closed: the business that was here went bankrupt. A citizen who buys it opens it again.</div></div>`;
      return Gov.canPrivatize(b) ? h + Auction.card(b) : h;
    };
    this.renderPanel(false);
  };
  // the Permits Office lists the government's auctions
  const basePermits = UI.openPermits;
  UI.openPermits = function () {
    basePermits.call(this);
    if (!this.panel) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t), list = Auction.list;
      if (!list.length) return h;
      list.forEach(a => Auction.norm(a));
      const m = Life.month(), secs = mo => Math.ceil(Math.max(0, mo * LIFE.MONTH_MS / 1000));
      const live = list.filter(a => Auction.live(a)).sort((x, y) => (x.st === 'decide' ? 0 : 1) - (y.st === 'decide' ? 0 : 1));
      const done = list.filter(a => !Auction.live(a) && a.st !== 'void').slice(0, 8);
      const title = a => a.owner ? esc(a.name) : `State ${esc(BUILDINGS[a.type].name)}`;
      let s = `<div class="section-title">🔨 Government auctions${Auction.waiting() ? ` · ${Auction.waiting()} waiting for you` : ''}</div>`;
      s += live.map(a => {
        const best = a.offers.length ? Math.max(...a.offers.map(o => o.amt)) : 0;
        const sub = a.st === 'decide' ? `👉 Choose a buyer · ${a.offers.length} offers` : `Offers close in ${secs(a.end - m)} s · ${a.offers.length} offers`;
        return `<button class="prow" data-act="aucOpen" data-id="${a.bid}"><span class="pe"><img src="${UI.thumb(a.type)}" style="width:34px;height:28px;object-fit:contain"></span>
        <span class="pn"><b>${title(a)}</b><small>${sub} · asking ${tkS(a.ask)}${a.owner ? ' · money to the owner' : ''}</small></span><span class="pb">${best ? tkS(best) : '—'}</span></button>`;
      }).join('');
      s += done.map(a => `<div class="news"><span class="ni">${a.st === 'sold' ? '🔨' : '⌛'}</span><div><small>${Life.dateStr(a.decided || a.m)}</small><div>${title(a)} — ${a.st === 'sold'
        ? `sold to ${esc(Life.name(Life.get(a.winner)))} for ${tk(a.price)}${a.offers && a.offers.length > 1 ? ` (offer ${a.rank || 1} of ${a.offers.length})` : ''}`
        : a.st === 'stopped' ? 'auction stopped' : 'not sold'}</div></div></div>`).join('');
      return h + s;
    };
    this.renderPanel(false);
  };
})();

Object.assign(UI.acts, {
  aucStart(d) {
    const b = UI.byId(d.id);
    if (!b) return;
    const go = () => {
      const err = Auction.start(b, +d.f);
      if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); return; }
      Audio2.play('coin'); UI.toast('Up for auction: citizens are sending offers', '🔨'); UI.renderPanel(false);
    };
    if (!b.priv) return go();
    const o = Life.get(b.owner);
    UI.confirm('Auction this business?', `${b.ent.name} belongs to ${o ? Life.name(o) : 'a citizen'}. Citizens will send offers and you choose the buyer. The money goes to the owner, not the treasury.`, 'Auction', go);
  },
  aucAccept(d) {
    const a = Auction.byId(d.id), pid = +d.p;
    if (!a || !Auction.live(a)) return;
    const o = a.offers.find(x => x.p === pid), p = o && Life.get(pid);
    if (!p) return;
    const best = Math.max(...a.offers.map(x => x.amt)), seller = a.owner ? Life.get((Auction.bld(a) || {}).owner) : null;
    const stamp = o.amt * Gov.rate('stamp');
    UI.confirm(`Sell to ${p.fn}?`, `${Life.name(p)} buys ${Auction.nameOf(a)} for ${tk(o.amt)} (+ ${tk(stamp)} stamp duty to the treasury). The money goes to ${seller ? Life.name(seller) : 'the treasury'}.${best > o.amt ? ` There is a higher offer of ${tk(best)}.` : ''}${a.st === 'open' ? ' The auction ends now.' : ''}`, 'Sell', () => {
      const err = Auction.accept(a, pid);
      if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); UI.renderPanel(false); return; }
      Audio2.play('coin'); UI.toast(`Sold to ${Life.name(p)}`, '🔨');
      // inside the 🏢 Business hall the list stays open; elsewhere the panel closes
      if (UI.panel && UI.panel.bizHall) UI.renderPanel(false); else UI.closeSheet();
      UI.updateHUD();
    });
  },
  aucStop(d) {
    const a = Auction.byId(d.id);
    if (!a || !Auction.live(a)) return;
    Auction.cancel(a); Audio2.play('close'); UI.renderPanel(false);
  },
  aucOpen(d) { const b = UI.byId(d.id); if (b) { UI.closeSheet(); UI.openBuilding(b); } },
});
