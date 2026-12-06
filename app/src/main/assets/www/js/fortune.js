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

/* ---------- state auctions ---------- */
const Auction = {
  get list() { return Game.s.auctions || (Game.s.auctions = []); },
  open(b) { return this.list.find(a => a.bid === b.id && a.st === 'open'); },
  start(b, frac) {
    if (!Gov.canPrivatize(b)) return 'This cannot be sold to a citizen.';
    if (this.open(b)) return 'It is already up for auction.';
    const value = Gov.saleValue(b), m = Life.month();
    const a = { id: (Game.s.aucSeq = (Game.s.aucSeq || 0) + 1), bid: b.id, type: b.type, m, end: m + FORTUNE.AUCTION_MONTHS, value, reserve: Math.round(value * frac), top: null, bids: [], st: 'open' };
    this.list.unshift(a);
    if (this.list.length > 30) this.list.length = 30;
    Life.addNews('auction', `🔨 The government put its ${BUILDINGS[b.type].name.toLowerCase()} up for auction. Lowest price: ${tk(a.reserve)}. Citizens can bid for 2 minutes.`, []);
    Gov.log('🔨', `Auction opened: state ${BUILDINGS[b.type].name}`, a.reserve, 'in');
    return null;
  },
  /** what a citizen would pay at most for it */
  worthTo(p, a) {
    const opp = Market.opportunity(a.type);
    const own = Life.jobType(p) === a.type ? 1.15 : 1;
    return a.value * (0.75 + R.rnd() * 0.5) * (1 + R.clamp(opp, -0.3, 0.6) * 0.5) * own;
  },
  bidders(a) {
    const stamp = Gov.rate('stamp'), min = Math.max(a.reserve * 0.6, a.top ? a.top[1] * 1.04 : 0);
    return Life.living.filter(p => Life.ageM(p) >= 22 * 12 && Life.ageM(p) < 66 * 12 && !p.plan && (!p.tr || p.tr[0] >= 30)
      && p.bal >= min * (1 + stamp) && Life.businessesOf(p).length < 4);
  },
  /** a month of bidding */
  step(a) {
    const m = Life.month(), stamp = Gov.rate('stamp');
    const pool = this.bidders(a).sort(() => R.rnd() - 0.5).slice(0, 30);
    let rounds = 0;
    for (const p of pool) {
      if (rounds >= 6) break;
      if (a.top && a.top[0] === p.id) continue;
      const cur = a.top ? a.top[1] : 0;
      const next = Math.round(Math.max(a.reserve * (a.top ? 0 : 1), cur * (1.04 + R.rnd() * 0.06), cur + 1));
      const limit = Math.min(this.worthTo(p, a), p.bal / (1 + stamp) * 0.9);
      if (next > limit || R.rnd() > 0.6) continue;
      a.top = [p.id, next];
      a.bids.unshift([p.id, next, m]);
      if (a.bids.length > 12) a.bids.length = 12;
      a.n = (a.n || 0) + 1;
      rounds++;
      Life.addEv(p, `Bid ${tk(next)} for the state ${BUILDINGS[a.type].name.toLowerCase()} at the government's auction`);
    }
    if (m >= a.end) this.close(a);
  },
  /** the hammer falls: the highest bidder who can still pay buys it */
  close(a, early) {
    const b = Game.s.buildings.find(x => x.id === a.bid);
    const name = BUILDINGS[a.type].name.toLowerCase();
    a.decided = Life.month();
    if (!b || !Gov.canPrivatize(b)) { a.st = 'void'; return 'It can no longer be sold.'; }
    const stamp = Gov.rate('stamp');
    for (const [pid, amt] of a.bids) {
      if (amt < a.reserve && !early) break;
      const p = Life.get(pid);
      if (!Life.alive(p) || p.bal < amt * (1 + stamp)) continue;
      const err = Gov.sellState(b, p, amt, 'auction');
      if (err) continue;
      a.st = 'sold'; a.price = amt; a.winner = pid;
      Life.addNews('auction', `🔨 Sold! ${Life.name(p)} won the auction for the state ${name} with ${tk(amt)} (${a.n || 1} bid${(a.n || 1) > 1 ? 's' : ''}${amt > a.value ? `, ${tk(amt - a.value)} above its value` : ''}). It is now ${b.ent.name}.`, [pid]);
      return null;
    }
    a.st = 'unsold';
    Life.addNews('auction', `🔨 The auction of the state ${name} ended without a sale: ${a.top ? `the highest bid, ${tk(a.top[1])}, was below the lowest price of ${tk(a.reserve)}` : 'nobody bid'}.`, []);
    return 'No bidder could buy it.';
  },
  cancel(a) { a.st = 'stopped'; a.decided = Life.month(); Life.addNews('auction', `🔨 The government stopped the auction of its ${BUILDINGS[a.type].name.toLowerCase()}.`, []); },
  monthly() { for (const a of this.list.slice()) if (a.st === 'open') this.step(a); },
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
    if (Auction.open(b)) return 'It is up for auction: wait for the auction to end, or stop it first.';
    const price = this.saleValue(b), buyer = this.privateBuyer(b, price);
    if (!buyer) return `No citizen has ${tk(price * (1 + this.rate('stamp')))} to buy it right now.`;
    return this.sellState(b, buyer, price, 'direct');
  };
  // panels: business health, and the auction on the state's panel
  const baseEnt2 = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt2.call(this, b, ...rest);
    if (!this.panel || !b || !b.ent) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t);
      const cut = h.indexOf('<div class="section-title">🏦 The company</div>');
      const card = Fortune.card(b);
      return cut > 0 ? h.slice(0, cut) + card + h.slice(cut) : h + card;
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
      if (!Gov.canPrivatize(b)) return h;
      const a = Auction.open(b);
      if (a) {
        const left = Math.max(0, (a.end - Life.month()) * LIFE.MONTH_MS / 1000);
        const top = a.top && Life.get(a.top[0]);
        h += `<div class="section-title">🔨 Auction</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
          <div class="frow"><span>Ends in</span><b>${Math.ceil(left)} s</b></div>
          <div class="frow"><span>Lowest price</span><b>${tk(a.reserve)}</b></div>
          <div class="frow"><span>Highest bid</span><b>${a.top ? `${tk(a.top[1])}` : 'no bids yet'}</b></div>
          ${top ? `<div class="frow"><span>Highest bidder</span>${UI.chipP(top.id)}</div>` : ''}
          ${a.bids.slice(1, 6).map(([pid, x]) => `<div class="frow"><span class="muted" style="font-size:12px">${esc(Life.name(Life.get(pid)))}</span><small class="muted">${tk(x)}</small></div>`).join('')}
          <div class="row" style="gap:8px;justify-content:flex-end;margin-top:4px">
            <button class="btn btn-sm btn-red" data-act="aucStop" data-id="${a.id}">Stop</button>
            ${a.top ? `<button class="btn btn-sm btn-gold" data-act="aucSell" data-id="${a.id}">🔨 Sell now ${tkS(a.top[1])}</button>` : ''}</div></div>`;
      } else {
        const v = Gov.saleValue(b);
        h += `<div class="section-title">🔨 Auction it to citizens</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">
          <div class="muted" style="font-size:12px">Citizens with savings bid against each other for 2 minutes. The highest bid at or above your lowest price buys it: the money goes to the treasury and the land goes with it. Its value: ${tk(v)}.</div>
          <div class="row wrap" style="gap:6px;justify-content:flex-end"><span class="muted" style="font-size:12px;align-self:center">Lowest price:</span>
          ${[0.5, 0.75, 1, 1.25].map(f => `<button class="btn btn-sm ${f === 1 ? 'btn-green' : 'btn-gold'}" data-act="aucStart" data-id="${b.id}" data-f="${f}">${Math.round(f * 100)}% · ${tkS(v * f)}</button>`).join('')}</div></div>`;
      }
      return h;
    };
    this.renderPanel(false);
  };
  // the Permits Office lists the state's auctions
  const basePermits = UI.openPermits;
  UI.openPermits = function () {
    basePermits.call(this);
    if (!this.panel) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t), list = Auction.list;
      if (!list.length) return h;
      const open = list.filter(a => a.st === 'open'), done = list.filter(a => a.st !== 'open').slice(0, 8);
      let s = `<div class="section-title">🔨 State auctions</div>`;
      s += open.map(a => `<button class="prow" data-act="aucOpen" data-id="${a.bid}"><span class="pe"><img src="${UI.thumb(a.type)}" style="width:34px;height:28px;object-fit:contain"></span>
        <span class="pn"><b>State ${esc(BUILDINGS[a.type].name)}</b><small>Ends in ${Math.ceil(Math.max(0, (a.end - Life.month()) * LIFE.MONTH_MS / 1000))} s · lowest ${tkS(a.reserve)} · ${a.n || 0} bids</small></span><span class="pb">${a.top ? tkS(a.top[1]) : '—'}</span></button>`).join('');
      s += done.map(a => `<div class="news"><span class="ni">${a.st === 'sold' ? '🔨' : '⌛'}</span><div><small>${Life.dateStr(a.decided || a.m)}</small><div>State ${esc(BUILDINGS[a.type].name)} — ${a.st === 'sold' ? `sold to ${esc(Life.name(Life.get(a.winner)))} for ${tk(a.price)}` : a.st === 'stopped' ? 'auction stopped' : 'not sold'}</div></div></div>`).join('');
      return h + s;
    };
    this.renderPanel(false);
  };
})();

Object.assign(UI.acts, {
  aucStart(d) {
    const b = UI.byId(d.id);
    if (!b) return;
    const err = Auction.start(b, +d.f);
    if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); return; }
    Audio2.play('coin'); UI.toast('Up for auction: citizens are bidding', '🔨'); UI.renderPanel(false);
  },
  aucSell(d) {
    const a = Auction.list.find(x => x.id === +d.id);
    if (!a || a.st !== 'open') return;
    UI.confirm('Sell now?', `The highest bidder buys it for ${tk(a.top[1])}, even if that is below your lowest price.`, 'Sell', () => {
      const err = Auction.close(a, true);
      if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); return; }
      Audio2.play('coin'); UI.toast('Sold at auction', '🔨'); UI.closeSheet(); UI.updateHUD();
    });
  },
  aucStop(d) {
    const a = Auction.list.find(x => x.id === +d.id);
    if (!a || a.st !== 'open') return;
    Auction.cancel(a); Audio2.play('close'); UI.renderPanel(false);
  },
  aucOpen(d) { const b = UI.byId(d.id); if (b) { UI.closeSheet(); UI.openBuilding(b); } },
});
