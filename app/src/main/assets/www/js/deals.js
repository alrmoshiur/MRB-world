/* MRB World — people sell only when it pays; homes go to automatic auctions.
   • A business owner sells only for a reason that leaves them better off:
     the business loses money, they are in debt or short of money, they are old
     and have no child to take it over, they need the money for a new business,
     or the business earns little for what it is worth (the money does better
     elsewhere). A business that earns well is kept unless there is such a
     special reason. An offer for a business is accepted only when it is worth
     more to the owner than what the business would earn them over the years.
   • A buyer pays only what a business is worth to them: what it earns over
     some years (never far above its value), less for one that loses money.
   • Houses and apartment blocks are sold at an automatic auction: the house is
     put up with an opening price, families who need a home (and, for rental
     blocks, investors) bid, and after a minute the highest bid wins on its own.
     The winner pays just above the second-highest bid. Nobody pays more than
     building such a home would cost. Unsold, the opening price comes down and
     the auction starts again. (Businesses and factories are not auctioned
     automatically: only the government can auction them.) */
'use strict';

const DEALS = {
  GOOD_YIELD: 0.12,     // a business earning 12% of its worth a year earns well: kept without a special reason
  POOR_YIELD: 0.04,     // under 4% a year it earns little for what it is worth
  PAYBACK: 8,           // a buyer pays up to 8 years of earnings
  HOME_MONTHS: 2,       // a home auction lasts 2 months (1 minute)
};
const SALE_WHY = {
  losing: 'it has been losing money',
  debt: 'the owner needs the money (debts)',
  retire: 'to retire: no child to take it over',
  invest: 'to put the money into a new business',
  poor: 'it earns little for what it is worth',
};
NEWS_ICON.hauc = '🔨';

const Deals = {
  /** a business's yearly earnings for its owner (the owner's part, for a listed company) */
  earn(b) {
    const e = b.ent;
    if (!e) return 0;
    const y = e.prof ?? e.profY ?? 0;
    return y * (window.Stocks ? Stocks.ownerFrac(b) : 1);
  },
  base(b) { return Auction.valueOf(b); },
  yieldOf(b) { const w = this.base(b); return w > 0 ? this.earn(b) / w : 0; },
  needsMoney(o) { return o.bal < 0 || o.defaulted || ((o.loan || 0) > 1 && o.bal < (o.loanPay || 0) * 3); },
  hasChildHeir(o) {
    const h = Life.bizHeir ? Life.bizHeir(o) : null;
    return !!(h && h.q && /son|daughter|grand/.test(h.rel || ''));
  },
  /** why an owner would sell now — or null: they keep it */
  sellReason(b, o) {
    const e = b.ent, m = Life.month(), earn = this.earn(b);
    if (earn < 0 && m - (e.founded || 0) > 24 && (e.profY ?? earn) <= 0) return { k: 'losing', p: 0.04, f: 0.85 };
    if (this.needsMoney(o)) return { k: 'debt', p: 0.05, f: 0.9 };
    if (Life.age(o) >= 68 && !this.hasChildHeir(o)) return { k: 'retire', p: 0.04, f: 1 };
    const plan = (Life.L.permits || []).find(a => a.st === 'pending' && (a.kind || 'biz') === 'biz' && a.by === o.id && !a.branchOf);
    if (plan && o.bal < (plan.inv || 0) * 1.2) return { k: 'invest', p: 0.05, f: 0.95 };
    if (this.yieldOf(b) < DEALS.POOR_YIELD && m - (e.founded || 0) > 36) return { k: 'poor', p: 0.006, f: 1 };
    return null;     // it pays its way: no reason to sell
  },
  /** the owner's asking price */
  askPrice(b, why) { return Math.max(60, Math.round(Math.max(this.base(b), this.earn(b) * DEALS.PAYBACK * 0.8) * (why ? why.f : 1))); },
  /** the least an owner without a reason would take: more than the business will earn them */
  keepValue(b, o) {
    const why = this.sellReason(b, o);
    if (why) return this.askPrice(b, why);
    if (this.yieldOf(b) >= DEALS.GOOD_YIELD) return Infinity;       // earns very well: not for sale
    const years = o.job === b.id && Life.age(o) < 55 ? 12 : 10;
    return Math.max(this.base(b) * 1.15, this.earn(b) * years);
  },
  /** the most a buyer would pay: what it earns over some years, never far above what it is worth */
  bizPrice(b, p) {
    const base = this.base(b), earn = this.earn(b), knows = Life.jobType(p) === b.type;
    let v = earn > 0 ? Math.max(base * 0.95, Math.min(earn * DEALS.PAYBACK, base * 1.8)) : base * (knows ? 0.85 : 0.6);
    const opp = Market.opportunity ? Market.opportunity(b.type) : 0;
    v *= (1 + R.clamp(opp || 0, -0.3, 0.6) * 0.3) * (knows ? 1.1 : 1);
    return v;
  },
  /** rent a block earns in a year (from the last months) */
  rentYear(b) {
    const m = Life.month(), k = b._rk || (b._rk = { m, v: b.rentY || 0 });
    if (m - k.m >= 24) { b._rk = { m: m - 12, v: k.v + ((b.rentY || 0) - k.v) / 2 }; }
    const months = Math.max(1, m - b._rk.m);
    return ((b.rentY || 0) - b._rk.v) / months * 12;
  },
};
window.Deals = Deals;

/* ---------- businesses: sold only when it pays ---------- */
Object.assign(Life, {
  bizMarket() {
    const m = this.month(), stamp = Gov.rate('stamp');
    for (const b of Game.s.buildings) {
      if (!b.priv || !b.ent || b.cons !== undefined || b.closed) continue;
      const e = b.ent, o = this.get(b.owner);
      if (!e.forSale) {
        if (!this.alive(o) || (e.bought && m - e.bought < 36) || Auction.open(b) || Company.pendingSale(b)) continue;
        const why = Deals.sellReason(b, o);
        if (!why || R.rnd() > why.p) continue;
        e.forSale = Deals.askPrice(b, why);
        e.saleM = m; e.saleWhy = why.k;
        this.addEv(o, `Put ${e.name} up for sale for ${tk(e.forSale)}: ${SALE_WHY[why.k]}`);
        this.addNews('bizsale', `${this.name(o)} put ${e.name} up for sale for ${tk(e.forSale)}: ${SALE_WHY[why.k]}. 🏷️`, [o.id]);
        continue;
      }
      if (!this.alive(o)) { e.forSale = 0; continue; }
      if (Company.pendingSale(b) || Auction.open(b)) continue;
      // the reason is gone (it makes money again, the debts are paid): the owner keeps it after all
      if (e.saleWhy && m - (e.saleM || m) >= 12 && !Deals.sellReason(b, o)) {
        e.forSale = 0; delete e.saleWhy;
        this.addEv(o, `Took ${e.name} off the market: it pays its way again`);
        continue;
      }
      // no buyer: the price comes down, but not below what the owner can accept
      if (m > (e.saleM || m) && (m - e.saleM) % 6 === 0) {
        const urgent = e.saleWhy === 'debt' || e.saleWhy === 'losing';
        e.forSale = Math.max(40, Math.round(Math.max(e.forSale * 0.94, Deals.base(b) * (urgent ? 0.5 : 0.85))));
      }
      if (R.rnd() > 0.15) continue;
      const price = e.forSale;
      // a buyer for whom it is worth the price (and who can pay)
      let buyer = null;
      for (const p of this.living) {
        if (p.id === o.id || p.id === o.spouse || p.plan || p.bal < price * (1 + stamp) * 1.1) continue;
        if (this.ageM(p) < 24 * 12 || this.ageM(p) >= 62 * 12 || (p.tr && p.tr[0] < 45) || this.businessesOf(p).length >= 2) continue;
        if (buyer && p.bal <= buyer.bal) continue;
        if (Deals.bizPrice(b, p) * (0.9 + R.rnd() * 0.2) < price) continue;
        buyer = p;
      }
      if (buyer) this.sellBusiness(b, buyer, price);
    }
  },

  /** private deals: a buyer makes an offer; the owner accepts only when it pays to sell */
  bizDeals() {
    const m = this.month(), stamp = Gov.rate('stamp');
    if (this.livingCount < 20) return;
    const forTrade = Game.s.buildings.filter(b => b.priv && b.ent && b.owner && b.cons === undefined && !b.closed && !b.ent.forSale
      && !(b.ent.bought && m - b.ent.bought < 48) && m - (b.ent.founded || 0) >= 24 && !Auction.open(b));
    if (!forTrade.length) return;
    const buyers = [];
    for (const p of this.living) {
      const a = this.ageM(p);
      if (a < 24 * 12 || a >= 63 * 12 || p.plan || (p.tr && p.tr[0] < 40) || p.bal < 400) continue;
      if (this.businessesOf(p).length >= ((p.cls ?? 1) >= 3 ? 4 : 2)) continue;
      buyers.push(p);
    }
    if (!buyers.length) return;
    buyers.sort((a, b) => b.bal - a.bal);
    let deals = 0;
    for (const buyer of buyers.slice(0, 40)) {
      if (deals >= 1 + Math.floor(this.livingCount / 1500) || R.rnd() > 0.02) continue;
      const fam = new Set([buyer.id, buyer.spouse, buyer.father, buyer.mother].filter(Boolean));
      const cash = buyer.bal / ((1 + stamp) * 1.05);
      // the best buy: what it would earn for the buyer against the price they would offer
      let best = null, bestS = 0;
      for (let k = 0; k < 12; k++) {
        const b = forTrade[(R.rnd() * forTrade.length) | 0];
        if (!b || fam.has(b.owner) || b.owner === buyer.id) continue;
        const most = Deals.bizPrice(b, buyer);
        const offer = Math.round(Math.min(cash, most * (0.85 + R.rnd() * 0.15)));
        if (offer < Deals.base(b) * 0.7) continue;
        const earn = Deals.earn(b);
        if (earn <= 0 && Life.jobType(buyer) !== b.type) continue;          // only someone who knows the trade buys a business in trouble
        const s = (Math.max(0, earn) / Math.max(1, offer) + 0.02) * (0.8 + R.rnd() * 0.4);
        if (s > bestS) { bestS = s; best = [b, offer]; }
      }
      if (!best) continue;
      const [b, offer] = best, e = b.ent, o = this.get(b.owner);
      if (!this.alive(o)) continue;
      // will the owner sell? Only if it leaves them better off
      const keep = Deals.keepValue(b, o);
      if (offer >= keep && R.rnd() < 0.75) {
        this.sellBusiness(b, buyer, offer, 'deal');
        deals++;
        forTrade.splice(forTrade.indexOf(b), 1);
      } else {
        this.addEv(o, `Turned down ${this.name(buyer)}'s offer of ${tk(offer)} for ${e.name}${keep === Infinity ? ': it earns too well to sell' : ''}`);
        this.addEv(buyer, `Offered ${tk(offer)} for ${e.name}; ${o.fn} said no`);
        e.bought = m - 36;            // no new offers for a year
      }
    }
  },
});

/* ---------- homes: automatic auctions ---------- */
const HomeAuction = {
  get S() { return Game.s.hauc || (Game.s.hauc = { list: [], seq: 0 }); },
  live() { return this.S.list.filter(a => a.st === 'open'); },
  of(b) { return this.S.list.find(a => a.bid === b.id && a.st === 'open'); },
  bld(a) { return Life.bmap.get(a.bid) || Game.s.buildings.find(x => x.id === a.bid); },
  name(a) { return `${BUILDINGS[a.type].name} #${a.bid}`; },
  valid(a) {
    const b = this.bld(a);
    if (!b || b.cons !== undefined || !b.owner || !b.forSale || BUILDINGS[b.type].cat !== 'house') return null;
    if (!a.rental && Life.residentsOf(b).length) return null;
    return b;
  },
  /** the price now: just above the second-highest bid (sealed limits, like bidding up by hand) */
  price(a) {
    const s = a.bids.map(x => x.max).sort((x, y) => y - x);
    if (!s.length || s[0] < a.reserve) return null;
    return Math.round(Math.min(s[0], Math.max(a.reserve, s.length > 1 ? s[1] * 1.03 : a.reserve)));
  },
  start(b) {
    const m = Life.month(), value = Math.round(b.value || Life.buildCost(b.type));
    const a = { id: ++this.S.seq, bid: b.id, type: b.type, seller: b.owner, rental: !!b.rental, m, end: m + DEALS.HOME_MONTHS, value,
      reserve: Math.round(Math.max(value * 0.5, b.forSale * 0.9)), bids: [], round: 1, st: 'open' };
    this.S.list.unshift(a);
    const done = this.S.list.filter(x => x.st !== 'open');
    if (done.length > 25) this.S.list = this.S.list.filter(x => x.st === 'open' || done.indexOf(x) < 25);
    b.forSale = a.reserve;
    const o = Life.get(b.owner);
    if (Life.alive(o)) Life.addEv(o, `The ${this.name(a)} goes to auction: opening price ${tk(a.reserve)}, the highest bid wins`);
    return a;
  },
  /** has someone of this family line already bid on this auction? */
  famBid(k, a) { return a.bids.some(y => Life.familyKey(Life.get(y.p)) === k); },
  bid(a, p, max) {
    const x = a.bids.find(y => y.p === p.id);
    if (x) { x.max = Math.max(x.max, max); x.m = Life.month(); } else a.bids.push({ p: p.id, max, m: Life.month(), fam: Life.familyKey(p) });
    p.hbid = a.id;
  },
  clearBids(a) { for (const x of a.bids) { const p = Life.get(x.p); if (p && p.hbid === a.id) delete p.hbid; } },
  /** a family that needs a home bids on one that fits (instead of buying at once) */
  tryBid(h) {
    const live = this.live().filter(a => !a.rental);
    if (!live.length) return false;
    const fam = Life.nuclear(h), oldHome = Life.bmap.get(h.home), need = fam.length + (h.spouse ? 2 : 0);
    const curCap = oldHome ? Life.capacity(oldHome) : 0;
    const curShared = oldHome ? Life.residentsOf(oldHome).some(r => !fam.includes(r) && Life.ageM(r) >= 216) : true;
    const minCap = oldHome && !curShared ? Math.max(curCap + 1, Math.min(need, 6)) : Math.min(need, 6);
    const stamp = Gov.rate('stamp'), cash = Life.wealth(h) * 0.9 / (1 + stamp);
    let best = null, bestB = null;
    for (const a of live) {
      const b = this.bld(a);
      if (!b || b.owner === h.id || (h.spouse && b.owner === h.spouse) || Life.capacity(b) < minCap) continue;
      if (this.famBid(Life.familyKey(h), a)) continue;                // one bidder per family line
      const cur = this.price(a) || a.reserve;
      if (cur > cash) continue;
      if (!best || Life.capacity(b) > Life.capacity(bestB) || (Life.capacity(b) === Life.capacity(bestB) && cur < (this.price(best) || best.reserve))) { best = a; bestB = b; }
    }
    if (!best) return false;
    // what it is worth to them: never more than building such a home themselves
    const d = BUILDINGS[bestB.type], replace = Life.buildCost(bestB.type) + Life.landPrice() * d.w * d.h;
    const max = Math.round(Math.min(cash, replace * (1 + R.rnd() * 0.15), Math.max(best.value, best.reserve) * (1.05 + R.rnd() * 0.35)));
    if (max < best.reserve) return false;
    this.bid(best, h, max);
    Life.addEv(h, `Bid for the ${this.name(best)} at auction (up to ${tk(max)})`);
    return true;
  },
  /** investors bid on apartment blocks for the rent they bring */
  investors(a, b) {
    const stamp = Gov.rate('stamp'), rent = Deals.rentYear(b);
    let n = 0;
    for (const p of Life.living) {
      if (n >= 3) break;
      if ((p.cls ?? 1) < 3 || p.id === b.owner || p.plan || p.bal < a.reserve * (1 + stamp) || Life.ageM(p) < 28 * 12 || Life.ageM(p) >= 72 * 12 || R.rnd() > 0.2) continue;
      if (this.famBid(Life.familyKey(p), a)) continue;                // one bidder per family line
      const max = Math.round(Math.min(p.bal * 0.9 / (1 + stamp), Math.max(a.value * 0.8, rent * 10) * (0.9 + R.rnd() * 0.3)));
      if (max < a.reserve) continue;
      this.bid(a, p, max);
      Life.addEv(p, `Bid for the ${this.name(a)} (homes for rent) at auction (up to ${tk(max)})`);
      n++;
    }
  },
  /** the hammer falls on its own: the highest bid that can pay wins */
  close(a, b) {
    const stamp = Gov.rate('stamp');
    const order = a.bids.slice().sort((x, y) => y.max - x.max);
    for (let i = 0; i < order.length; i++) {
      const x = order[i];
      if (x.max < a.reserve) break;
      const p = Life.get(x.p);
      if (!Life.alive(p)) continue;
      const next = order[i + 1];
      const price = Math.round(Math.min(x.max, Math.max(a.reserve, next ? next.max * 1.03 : a.reserve)));
      const have = a.rental ? p.bal : Life.wealth(p);
      if (have < price * (1 + stamp)) continue;
      this.sell(a, b, p, price, order.length);
      return;
    }
    // unsold: a lower opening price, and the auction starts again
    this.clearBids(a);
    a.round++; a.bids = [];
    a.reserve = Math.round(Math.max(a.value * 0.5, a.reserve * 0.92));
    a.end = Life.month() + DEALS.HOME_MONTHS;
    b.forSale = a.reserve;
  },
  sell(a, b, buyer, price, n) {
    const stamp = price * Gov.rate('stamp'), seller = Life.get(b.owner), d = BUILDINGS[b.type];
    if (a.rental) buyer.bal -= price + stamp; else Life.pay(buyer, price + stamp);
    Gov.collect('stamp', stamp);
    if (Life.alive(seller)) { seller.bal += price; seller.incY = (seller.incY || 0) + price; Life.addEv(seller, `Sold the ${this.name(a)} at auction for ${tk(price)} (${n} bidder${n > 1 ? 's' : ''})`); }
    else Gov.collect('landSale', price);
    Life.addLedger('house-sale', seller ? seller.id : 'town', buyer.id, price, `${d.name} #${b.id} (auction)`);
    this.clearBids(a);
    a.st = 'sold'; a.price = price; a.winner = buyer.id; a.decided = Life.month(); a.n = n; a.from = seller ? seller.id : 0;
    b.owner = buyer.id; b.forSale = 0; b.value = price;
    if (!a.rental) delete b.rental;
    Land.transfer(b, buyer.id);
    if (a.rental) {
      Life.addEv(buyer, `Won the auction for the ${this.name(a)} (homes for rent) with ${tk(price)}`);
      Life.addNews('hauc', `🔨 ${Life.name(buyer)} won the auction for a ${d.name} with homes for rent: ${tk(price)} (${n} bidder${n > 1 ? 's' : ''}), sold by ${seller ? Life.name(seller) : 'an estate'}.`, [buyer.id].concat(seller ? [seller.id] : []));
    } else {
      const oldHome = Life.bmap.get(buyer.home), fam = Life.nuclear(buyer);
      Life.moveFamily(fam, b);
      Life.afterMove(buyer, oldHome);
      L_inc('housesSold');
      Life.addEv(buyer, `Won the auction for the ${this.name(a)} with ${tk(price)} and moved in`);
      Life.addNews('hauc', `🔨 The ${buyer.ln} family won the auction for a ${d.name}: ${tk(price)} (${n} bidder${n > 1 ? 's' : ''}${price > a.value ? `, ${tk(price - a.value)} above its value` : ''}), bought from ${seller ? Life.name(seller) : 'an estate'}.`, fam.map(p => p.id).concat(seller ? [seller.id] : []));
    }
    Land.ver++;
    Life.buildIndex();
  },
  /** landlords sell an apartment block only when it pays */
  rentalSales() {
    const m = Life.month();
    for (const b of Game.s.buildings) {
      if (!b.rental || !b.owner || b.forSale || b.cons !== undefined || BUILDINGS[b.type].cat !== 'house') continue;
      const o = Life.get(b.owner);
      if (!Life.alive(o) || (b.boughtM && m - b.boughtM < 36)) continue;
      const value = b.value || Life.buildCost(b.type), rent = Deals.rentYear(b);
      let why = null;
      if (Deals.needsMoney(o)) why = ['the owner needs the money', 0.05];
      else if (Life.age(o) >= 72 && !Deals.hasChildHeir(o)) why = ['the owner is retiring', 0.01];
      else if (m - (b.builtM ?? b._rk?.m ?? m) > 24 && rent < value * 0.03) why = ['it brings little rent', 0.01];
      if (!why || R.rnd() > why[1]) continue;
      b.forSale = Math.round(value);
      Life.addEv(o, `Put the ${BUILDINGS[b.type].name} #${b.id} (homes for rent) up for auction: ${why[0]}`);
      Life.addNews('sale', `${Life.name(o)} is selling a ${BUILDINGS[b.type].name} with homes for rent at auction: ${why[0]}. 🏷️`, [o.id]);
    }
  },
  monthly() {
    const m = Life.month();
    this.rentalSales();
    // every house put up for sale goes to auction
    const on = new Set(this.live().map(a => a.bid));
    for (const b of Game.s.buildings) {
      if (!b.forSale || !b.owner || b.cons !== undefined || on.has(b.id) || BUILDINGS[b.type].cat !== 'house') continue;
      if (!b.rental && Life.residentsOf(b).length) continue;
      this.start(b);
    }
    for (const a of this.live()) {
      const b = this.valid(a);
      if (!b) { this.clearBids(a); a.st = 'void'; a.decided = m; continue; }
      b.forSale = a.reserve;
      if (a.rental) this.investors(a, b);
      // bidders who died or can no longer pay drop out
      a.bids = a.bids.filter(x => { const p = Life.get(x.p); return Life.alive(p) && (a.rental ? p.bal : Life.wealth(p)) >= x.max * 0.5; });
      // one bid per family line, even after a bidder married into a line that has already bid: the highest stays
      const top = new Map();
      for (const x of a.bids) { const k = Life.familyKey(Life.get(x.p)); const t = top.get(k); if (!t || x.max > t.max) top.set(k, x); }
      if (top.size < a.bids.length) {
        for (const x of a.bids) if (top.get(Life.familyKey(Life.get(x.p))) !== x) { const p = Life.get(x.p); if (p && p.hbid === a.id) delete p.hbid; }
        a.bids = a.bids.filter(x => top.get(Life.familyKey(Life.get(x.p))) === x);
      }
      if (m >= a.end) this.close(a, b);
    }
  },
  /** the panel of a house for sale */
  card(b) {
    const a = this.of(b);
    if (!a) return '';
    const cur = this.price(a), secs = Math.ceil(Math.max(0, (a.end - Life.month()) * LIFE.MONTH_MS / 1000));
    const top = a.bids.slice().sort((x, y) => y.max - x.max)[0], tp = top && Life.get(top.p);
    return `<div class="section-title">🔨 Automatic auction</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
      <div class="frow"><span>Ends in</span><b>${secs} s${a.round > 1 ? ` · round ${a.round}` : ''}</b></div>
      <div class="frow"><span>Opening price</span><b>${tk(a.reserve)}</b></div>
      <div class="frow"><span>Bidders</span><b>${a.bids.length}</b></div>
      <div class="frow"><span>Price now</span><b>${cur ? tk(cur) : 'no bid yet'}</b></div>
      ${tp && cur ? `<div class="frow"><span>Leading</span>${UI.chipP(tp.id)}</div>` : ''}
      <div class="muted" style="font-size:12px">Homes are sold at auction on their own: ${a.rental ? 'investors bid for the rent it brings' : 'families who need a home bid'} (one bidder per family line), and when the time is up the highest bid wins, paying just above the second-highest. Unsold, the opening price comes down and it starts again.</div></div>`;
  },
};
window.HomeAuction = HomeAuction;

(function wireDeals() {
  // a bought block is not sold again at once
  const baseSell = HomeAuction.sell;
  HomeAuction.sell = function (a, b) { b.boughtM = Life.month(); return baseSell.apply(this, arguments); };
  // a family that needs a home bids at an auction (and waits for it) before it builds
  const baseSeek = Life.seekHome;
  Life.seekHome = function (h) {
    if (h.hbid) {
      if (HomeAuction.S.list.some(a => a.id === h.hbid && a.st === 'open')) return;      // waiting for the hammer
      delete h.hbid;
    }
    if (HomeAuction.tryBid(h)) return;
    // houses at auction are not bought at a fixed price
    const hidden = [];
    for (const a of HomeAuction.live()) { const b = HomeAuction.bld(a); if (b && b.forSale) { hidden.push([b, b.forSale, b.owner]); b.forSale = 0; } }
    try { return baseSeek.call(this, h); } finally {
      for (const [b, v, o] of hidden) if (!b.forSale && b.owner === o && (b.rental || !Life.residentsOf(b).length)) b.forSale = v;
    }
  };
  // once a month, after the families have looked for homes
  const baseHousing = Life.housing;
  Life.housing = function () {
    const r = baseHousing.apply(this, arguments);
    try { HomeAuction.monthly(); } catch (e) { console.error(e); }
    return r;
  };
  // auctions of private businesses value them by what they earn
  const baseWorth = Auction.worthTo;
  Auction.worthTo = function (p, a) {
    const b = a.owner && Auction.bld(a);
    if (b && b.ent) return Deals.bizPrice(b, p) * (0.85 + R.rnd() * 0.3);
    return baseWorth.call(this, p, a);
  };
  // the house panel shows its auction
  const baseHH = UI.openHousehold;
  UI.openHousehold = function (id) {
    baseHH.call(this, id);
    const b = Game.s.buildings.find(x => x.id === +id);
    if (!this.panel || !b) return;
    const render = this.panel.render;
    this.panel.render = t => render(t) + HomeAuction.card(b);
    this.renderPanel(false);
  };
  // a business panel says why it is for sale
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt.call(this, b, ...rest);
    if (!this.panel || !b || !b.ent) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t), e = b.ent;
      if (!e || !e.forSale || !e.saleWhy) return h;
      return h.replace(/(<div class="nm">For sale: [^<]*<\/div>)/, `$1<div style="font-size:12px">Why: ${esc(SALE_WHY[e.saleWhy] || '')}</div>`);
    };
    this.renderPanel(false);
  };
  // the Business hall shows the home auctions too
  if (window.BizHall) {
    const baseAuc = BizHall.auctions;
    BizHall.auctions = function () {
      let h = baseAuc.call(this);
      const live = HomeAuction.live(), done = HomeAuction.S.list.filter(a => a.st === 'sold').slice(0, 8);
      h += `<div class="section-title">🏠 Home auctions (automatic) · ${live.length} running</div>
        <div class="muted" style="font-size:12px;margin-bottom:4px">Houses and apartment blocks are sold at auction on their own: the highest bid wins when the time is up.</div>`;
      h += live.slice(0, 15).map(a => {
        const cur = HomeAuction.price(a), secs = Math.ceil(Math.max(0, (a.end - Life.month()) * LIFE.MONTH_MS / 1000));
        return `<button class="prow" data-act="household" data-id="${a.bid}"><span class="pe"><img src="${UI.thumb(a.type)}" style="width:34px;height:28px;object-fit:contain"></span>
          <span class="pn"><b>${esc(HomeAuction.name(a))}${a.rental ? ' · 🏘️ for rent' : ''}</b><small>${a.bids.length} bidders · ends in ${secs} s · opening ${tkS(a.reserve)}</small></span><span class="pb">${cur ? tkS(cur) : '—'}</span></button>`;
      }).join('');
      h += done.map(a => `<div class="news"><span class="ni">🏠</span><div><small>${Life.dateStr(a.decided || a.m)}</small><div>${esc(HomeAuction.name(a))} — won by ${esc(Life.name(Life.get(a.winner)))} for ${tk(a.price)} (${a.n} bidder${a.n > 1 ? 's' : ''})</div></div></div>`).join('');
      return h;
    };
  }
})();

/* ---------- a business in trouble gets a second chance under its new owner ----------
   When a business changes hands (at an auction, a sale or a private deal) the
   new owner sets things right: customers give it another chance, a buyer with
   money to spare renovates it (better machines and service), and for two years
   a capable owner wins its good name back month by month. A careless owner
   hardly helps. */
const Turnaround = {
  MONTHS: 24,
  start(b, buyer, how) {
    if (!b || !Life.alive(buyer)) return;
    const m = Life.month(), rep0 = b.rep || 1, e = b.ent;
    b.fresh = { m, by: buyer.id, rep0, how: how || 'sale' };
    // customers give the new owner a chance
    if (rep0 < 1) b.rep = +(rep0 + (1 - rep0) * 0.25).toFixed(3);
    b.why = null;
    // a buyer with money to spare renovates (paid to the town's builders)
    const cost = Math.round(Life.bizCost(b.type) * 0.12 * 100) / 100;
    let reno = false;
    if (e && buyer.bal >= cost * 2) {
      buyer.bal -= cost;
      const vat = cost * Gov.rate('vat') / (1 + Gov.rate('vat'));
      Gov.collect('vat', vat, 'Renovations');
      if (Market.construction) Market.construction(cost - vat);
      e.q = +R.clamp((e.q || 1) + 0.12, COMPANY.Q_MIN, COMPANY.Q_MAX).toFixed(3);
      e.upM = m;
      MoneyBook.move('reinvest', cost);
      reno = true;
    }
    b.fresh.reno = reno;
    Fortune.note(b, `🆕 New owner ${Life.name(buyer)}${reno ? ` renovated it (${tk(cost)})` : ''}: customers give it another chance`);
    Life.addEv(buyer, `Took over ${Fortune.nameOf(b)}${reno ? ` and renovated it for ${tk(cost)}` : ''}: time to set things right`);
  },
  monthly() {
    const m = Life.month();
    for (const b of Game.s.buildings) {
      const f = b.fresh;
      if (!f) continue;
      const o = b.priv ? Life.get(b.owner) : null;
      if (!o || o.id !== f.by || !Fortune.commercial(b)) { delete b.fresh; continue; }
      if (m - f.m >= this.MONTHS) {
        const rep = b.rep || 1;
        if (f.rep0 < 0.9 && rep >= 1) {
          const star = r => Math.max(1, Math.min(5, Math.round((r - 0.5) / 1.1 * 4) + 1));
          Fortune.note(b, `🔄 Turned around under ${Life.name(o)}: ${'★'.repeat(star(f.rep0))} → ${'★'.repeat(star(rep))}`);
          Life.addNews('fortune', `🔄 Under its new owner ${Life.name(o)}, ${Fortune.nameOf(b)} has turned around: once in trouble, now customers like it again.`, [o.id]);
        }
        delete b.fresh;
        continue;
      }
      // a capable owner wins the good name back; a careless one hardly
      const s = o.tr ? (o.tr[2] + o.tr[0]) / 200 : 0.5;
      const gain = 0.003 + s * 0.017;
      if ((b.rep || 1) < 1.3) b.rep = +R.clamp((b.rep || 1) + gain, FORTUNE.REP_MIN, FORTUNE.REP_MAX).toFixed(3);
      if (s >= 0.45 && b.why && b.why !== 'not enough workers') b.why = null;
    }
  },
};
window.Turnaround = Turnaround;

(function wireTurnaround() {
  const after = (b, owner0, buyer, how) => { if (b && b.owner !== owner0 && buyer && b.owner === buyer.id) { try { Turnaround.start(b, buyer, how); } catch (e) { console.error(e); } } };
  const baseSell = Life.sellBusiness;
  Life.sellBusiness = function (b, buyer, price, how) {
    const o0 = b && b.owner, r = baseSell.apply(this, arguments);
    after(b, o0, buyer, how);
    return r;
  };
  const baseState = Gov.sellState;
  Gov.sellState = function (b, buyer, price, how) {
    const o0 = b && b.owner, r = baseState.apply(this, arguments);
    if (!r) after(b, o0, buyer, how);
    return r;
  };
  const baseMonthly = Fortune.monthly;
  Fortune.monthly = function () {
    const r = baseMonthly.apply(this, arguments);
    try { Turnaround.monthly(); } catch (e) { console.error(e); }
    return r;
  };
  const baseCard = Fortune.card;
  Fortune.card = function (b) {
    const h = baseCard.call(this, b), f = b && b.fresh;
    if (!f) return h;
    const left = Math.ceil(Math.max(0, (f.m + Turnaround.MONTHS - Life.month()) * LIFE.MONTH_MS / 60000));
    return h.replace('<div class="frow"><span>Good name with customers</span>', `<div class="frow"><span>🔄 New owner: a second chance</span><small class="muted">${left} min left</small></div><div class="frow"><span>Good name with customers</span>`);
  };
})();
