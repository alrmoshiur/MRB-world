/* MRB World — who is rich and who is poor, counted properly.
   • Net worth = cash + government bonds + every tile of land owned (at its
     location's market price, also the land under one's buildings) + homes (what
     it would cost to build them today, less wear) + businesses (their value
     and the capital in their account, the owner's part of a listed company) +
     shares at today's price + a vehicle − bank loans.
   • The class is decided per household: the couple's net worth and yearly
     income, shared over the family (children count less than adults), compared
     with the price of a simple family home with its land. So a town that gets
     richer really has more middle-class and rich families, and a family with
     many children is less well-off than a couple with the same money.
   • Money shapes work: the poor take any job and look harder for better pay,
     and work longer before retiring; the rich are choosy, rather invest, and
     retire earlier. People with children look for better pay most of all:
     raising children and earning more are everyone's main goals. */
'use strict';
const ASSET_CACHE = new WeakMap();

const CLASS_LIMITS = [0.45, 1.4, 4, 12];      // standing in "family homes": poor < 0.45 ≤ working < 1.4 ≤ middle < 4 ≤ upper < 12 ≤ rich
const RETIRE_AGE = [72, 69, 65, 62, 60];        // by class: the poor work longer

Object.assign(Life, {
  /** a family home with its plot: the yardstick for being well-off */
  homeYardstick() { return this.buildCost('cottage') + this.landPrice() * 4; },
  /** everything a person owns, valued today */
  assets(p) {
    const m = this.month();
    // the cache is kept beside the person, not in the saved record
    const c0 = ASSET_CACHE.get(p);
    if (c0 && c0.m === m && c0.v === Land.ver) return c0.a;
    let land = 0;
    for (const i of Land.tilesOwnedBy(p.id)) land += Land.statePrice(i % MAP, (i / MAP) | 0);
    let homes = 0, biz = 0;
    for (const b of this.ownedIndex().get(p.id) || []) {
      const d = BUILDINGS[b.type];
      if (b.priv && b.ent) biz += window.Company ? Company.worth(b) * (window.Stocks ? Stocks.ownerFrac(b) : 1) : b.ent.value || 0;
      else if (d.cat === 'house') homes += this.buildCost(b.type) * (b.cons !== undefined ? 0.5 : 0.85);
      else homes += (b.value || d.cost * 3) * 0.85;
    }
    const vehicle = p.car && VEHICLES[p.car.m] ? VEHICLES[p.car.m].price * 0.5 : 0;
    const shares = p.stk && window.Stocks ? Stocks.valueOf(p) : 0;
    const a = { cash: p.bal || 0, bonds: p.bond || 0, land, homes, biz, shares, vehicle, debt: p.loan || 0 };
    a.net = a.cash + a.bonds + a.land + a.homes + a.biz + a.shares + a.vehicle - a.debt;
    ASSET_CACHE.set(p, { a, m, v: Land.ver });
    return a;
  },
  ownedIndex() {
    const key = Game.s.buildings.length + ':' + this.month();
    if (this._oxK !== key) {
      this._oxK = key;
      const m = this._ox = new Map();
      for (const b of Game.s.buildings) if (b.owner) { let l = m.get(b.owner); if (!l) m.set(b.owner, l = []); l.push(b); }
    }
    return this._ox;
  },
  /** the household's standing, in family homes per family member */
  standing(p) {
    const sp = this.get(p.spouse), spouse = this.alive(sp) ? sp : null;
    const nw = this.assets(p).net + (spouse ? this.assets(spouse).net : 0);
    const inc = Math.max(0, p.inc || 0) + (spouse ? Math.max(0, spouse.inc || 0) : 0);
    const kids = p.kids.filter(id => { const k = this.get(id); return this.alive(k) && this.ageM(k) < 216 && k.home === p.home; }).length;
    const members = 1 + (spouse ? 0.8 : 0) + kids * 0.35;
    return (nw + inc * 4) / members / this.homeYardstick();
  },
});

(function wireWealth() {
  // net worth everywhere (registry, ranks, the online database) uses the full count
  Life.netWorth = function (p) { return this.assets(p).net; };
  // classes by household standing
  Life.classify = function () {
    for (const p of this.living) {
      if (this.ageM(p) < 216) continue;
      const s = this.standing(p);
      let c = 0; while (c < 4 && s >= CLASS_LIMITS[c]) c++;
      // a family that can't buy enough food is poor, whatever it owns on paper
      if ((p.fed ?? 1) < 0.6 && c > 0) c = 0;
      p.cls = c; p.nw = Math.round(this.assets(p).net); p.stand = +s.toFixed(2);
    }
    for (const p of this.living) {
      if (this.ageM(p) >= 216) continue;
      const par = [this.get(p.father), this.get(p.mother)].filter(x => this.alive(x));
      p.cls = par.length ? Math.max(...par.map(q => q.cls ?? 1)) : 1;
      p.nw = Math.round(p.bal);
    }
  };
})();

/* ---------- the citizen profile: what they own, and why they are in their class ---------- */
(function wireWealthCard() {
  UI.wealthOf = function (p) {
    const a = Life.assets(p);
    return { cash: a.cash + a.bonds, prop: a.homes, biz: a.biz, land: a.land, car: a.vehicle, debt: a.debt, total: a.net };
  };
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    const h = baseCit.call(this, p);
    if (!p || p.dead != null || Life.ageM(p) < 216) return h;
    const a = Life.assets(p), sp = Life.get(p.spouse), spouse = Life.alive(sp) ? sp : null;
    const hh = a.net + (spouse ? Life.assets(spouse).net : 0);
    const c = Life.wealthClass(p), tiles = Land.tilesOwnedBy(p.id).length;
    const row = (k, v, neg) => v ? `<div class="frow"><span>${k}</span><b${neg ? ' style="color:#c0392b"' : ''}>${neg ? '−' : ''}${tk(Math.abs(v))}</b></div>` : '';
    const next = (p.cls ?? 0) < 4 ? CLASS_LIMITS[p.cls ?? 0] : null;
    const card = `<div class="section-title">🧮 Why ${esc(p.fn)} is ${c.name.toLowerCase()}</div><div class="card" style="text-align:left;align-items:stretch">
      ${row('🏦 Government bonds', a.bonds)}${row('📈 Shares', a.shares)}${row('📉 Bank loan', a.debt, true)}
      <div class="frow"><span>Net worth</span><b>${tk(a.net)}</b></div>
      ${spouse ? `<div class="frow"><span>Household with ${esc(spouse.fn)}</span><b>${tk(hh)}</b></div>` : ''}
      <div class="frow"><span>Household income last year</span><b>${tk(Math.max(0, p.inc || 0) + (spouse ? Math.max(0, spouse.inc || 0) : 0))}</b></div>
      <div class="frow"><span>Standing (family homes per member)</span><b>${c.icon} ${(p.stand ?? Life.standing(p)).toFixed(2)}${next ? ` <span class="muted">· next class at ${next}</span>` : ''}</b></div>
      <div class="muted" style="font-size:11px;margin-top:4px">Net worth counts cash, bonds, all land at its location's price, homes at today's building cost less wear, businesses and a vehicle, minus loans. The class: the household's net worth plus 4 years of its income, shared over the family (children count less), measured in simple family homes with land (now ${tk(Life.homeYardstick())}). Poor below ${CLASS_LIMITS[0]}, working class below ${CLASS_LIMITS[1]}, middle below ${CLASS_LIMITS[2]}, upper middle below ${CLASS_LIMITS[3]}, rich from ${CLASS_LIMITS[3]}.</div></div>`;
    const cut = h.indexOf('<div class="section-title">📖 Life story</div>');
    return cut > 0 ? h.slice(0, cut) + card + h.slice(cut) : h + card;
  };
})();

/* ---------- life goals: children first, then earning more ---------- */
(function wireGoals() {
  const baseWish = Life.wish;
  Life.wish = function (p) {
    if (p.dead != null || this.age(p) < 18 || (p.fed ?? 1) < 0.7 || p.plan) return baseWish.call(this, p);
    const w = p.g === 'f' ? p : this.get(p.spouse);
    if (p.spouse && w && this.alive(w) && this.age(w) < 45 && w.kids.length < w.wantKids) return { i: '👶', t: `Wants more children (${w.kids.length} of ${w.wantKids})` };
    const kids = p.kids.filter(id => { const k = this.get(id); return this.alive(k) && this.ageM(k) < 216; }).length;
    if ((p.cls ?? 1) <= 2 && kids && this.age(p) < this.retireAgeM(p) / 12) return { i: '💰', t: p.job && p.job !== 'self' ? `Looking for better pay for ${kids} children` : `Working hard to earn more for ${kids} children` };
    return baseWish.call(this, p);
  };
})();
