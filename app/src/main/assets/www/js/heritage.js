/* MRB World — businesses stay in the family; homes and businesses are renewed.
   • When a business owner dies, the business keeps running under the next
     owner: the eldest living son; with no son the only (or eldest) daughter;
     then a grandson; and with no children at all the nearest relative: the
     widow (or widower), a brother, a brother's son, a sister, a sister's son,
     the father or mother, an uncle or a cousin on the father's side. Only
     when nobody of the family is alive does the state take it over (it becomes
     a state enterprise, its land state land). The heir's name goes on the sign
     (e.g. "Kar Bhuiyan Bakery"). It comes on top of the heir's share of the
     rest of the estate.
   • Families renew their homes: a family that has done well, or that has
     outgrown its house, pulls the old house down and builds a modern one on the
     same plot, paying for it. They stay with relatives meanwhile.
   • Owners modernise old businesses: a business that has run for years is
     rebuilt as a bigger, more modern one of the same kind (a grocery becomes a
     supermarket, a bakery a food plant …), paid by the owner; it closes for a
     few months while being rebuilt. */
'use strict';

NEWS_ICON.renew = '🛠️';

Object.assign(Life, {
  /** who takes over a business: { q: the heir, rel: how they are related } or null (the state) */
  bizHeir(p) {
    const live = ids => (ids || []).map(id => this.get(id)).filter(q => q && this.alive(q) && q.id !== p.id).sort((a, b) => a.born - b.born || a.id - b.id);
    const all = ids => (ids || []).map(id => this.get(id)).filter(Boolean).sort((a, b) => a.born - b.born || a.id - b.id);
    const kids = live(p.kids), sons = kids.filter(k => k.g === 'm'), daus = kids.filter(k => k.g === 'f');
    if (sons.length) return { q: sons[0], rel: kids.length === 1 ? 'only son' : 'eldest son' };
    if (daus.length) return { q: daus[0], rel: daus.length === 1 ? 'only daughter' : 'eldest daughter' };
    // grandchildren (children of sons first, grandsons before granddaughters)
    const kidsAll = all(p.kids), byLine = kidsAll.filter(k => k.g === 'm').concat(kidsAll.filter(k => k.g === 'f'));
    for (const g of ['m', 'f']) for (const k of byLine) { const gk = live(k.kids).find(x => x.g === g); if (gk) return { q: gk, rel: g === 'm' ? 'grandson' : 'granddaughter' }; }
    // the nearest relatives
    const sp = this.get(p.spouse);
    if (sp && this.alive(sp)) return { q: sp, rel: sp.g === 'f' ? 'widow' : 'widower' };
    const father = this.get(p.father), mother = this.get(p.mother);
    const sibIds = new Set();
    for (const par of [father, mother]) if (par) for (const k of par.kids || []) if (k !== p.id) sibIds.add(k);
    const sibsAll = all([...sibIds]);
    const bro = sibsAll.filter(x => x.g === 'm' && this.alive(x));
    if (bro.length) return { q: bro[0], rel: 'brother' };
    for (const b of sibsAll.filter(x => x.g === 'm')) { const n = live(b.kids).find(x => x.g === 'm'); if (n) return { q: n, rel: 'nephew' }; }
    const sis = sibsAll.filter(x => x.g === 'f' && this.alive(x));
    if (sis.length) return { q: sis[0], rel: 'sister' };
    for (const b of sibsAll.filter(x => x.g === 'f')) { const n = live(b.kids).find(x => x.g === 'm'); if (n) return { q: n, rel: 'nephew' }; }
    for (const b of sibsAll) { const n = live(b.kids)[0]; if (n) return { q: n, rel: n.g === 'm' ? 'nephew' : 'niece' }; }
    if (father && this.alive(father)) return { q: father, rel: 'father' };
    if (mother && this.alive(mother)) return { q: mother, rel: 'mother' };
    // the father's side: uncles, then their sons
    const gf = father && this.get(father.father), gm = father && this.get(father.mother);
    const unc = new Set();
    for (const g of [gf, gm]) if (g) for (const k of g.kids || []) if (k !== father.id) unc.add(k);
    const uncles = all([...unc]);
    const u = uncles.find(x => x.g === 'm' && this.alive(x));
    if (u) return { q: u, rel: 'uncle' };
    for (const x of uncles) { const c = live(x.kids).find(y => y.g === 'm') || live(x.kids)[0]; if (c) return { q: c, rel: 'cousin' }; }
    return null;
  },
  /** pass a dead owner's businesses on before the rest of the estate is divided */
  passBusinesses(p) {
    const bizs = Game.s.buildings.filter(b => b.owner === p.id && b.priv && b.ent);
    if (!bizs.length) return;
    const hr = this.bizHeir(p), heir = hr && hr.q, m = this.month();
    const a = Land.arr(), sale = Land.sale();
    for (const b of bizs) {
      const e = b.ent, oldName = e.name, d = BUILDINGS[b.type];
      if (heir) {
        b.owner = heir.id;
        e.forSale = 0;
        e.hist = (e.hist || []).concat([{ n: oldName, by: p.id, m, p: 0, inh: 1 }]).slice(-6);
        e.name = this.bizNameFor(heir, b.type); e.line = heir.ln;
        Land.transfer(b, heir.id);
        if (this.ageM(heir) >= 216 && (!heir.job || heir.job === 'self')) heir.job = b.id;
        this.touch(heir);
        const rel = hr.rel, minor = this.ageM(heir) < 216 ? ' The staff run it until the heir grows up.' : '';
        this.addEv(heir, `Inherited ${oldName} from ${this.name(p)} as the ${rel}. It is now ${e.name}`);
        this.addNews('estate', `${this.name(heir)}, the ${rel} of ${this.name(p)}, inherited ${oldName}. It is now ${e.name} and keeps running.${minor} 🏢`, [heir.id, p.id]);
      } else {
        // no children: the state takes it over and runs it
        this.addNews('estate', `${this.name(p)} left no family: ${oldName} now belongs to the state. 🏛️`, [p.id]);
        if (window.Company) Company.dissolve(b, null, 'estate');      // the money in its account goes with it
        delete b.priv; delete b.owner; delete b.ent; delete b.lvl;
        for (let y = b.gy; y < b.gy + d.h; y++) for (let x = b.gx; x < b.gx + d.w; x++) { const i = y * MAP + x; a[i] = GOV_LAND; delete sale[i]; }
      }
      if (p.job === b.id) p.job = null;
    }
    Land.ver++;
    if (this._boV !== undefined) this._boV++; else this._boV = 1;
  },

  /* ---------- renewing homes and businesses (monthly) ---------- */
  renewals() {
    this.rebuildHomes();
    this.modernise();
  },
  /** a family pulls its old house down and builds a modern one on the same plot */
  rebuildHomes() {
    const m = this.month();
    let n = 1 + Math.floor(this.livingCount / 400);
    const houses = CITIZEN_HOUSES.filter(t => BUILDINGS[t] && BUILDINGS[t].level <= Game.s.level);
    for (const b of Game.s.buildings) {
      if (n <= 0) break;
      const d = BUILDINGS[b.type];
      if (d.cat !== 'house' || !b.owner || b.rental || b.forSale || b.cons !== undefined) continue;
      if (b.renewM !== undefined && m - b.renewM < 120) continue;     // not twice within 10 years
      const o = this.get(b.owner);
      if (!this.alive(o) || o.home !== b.id || o.plan || this.ageM(o) < 25 * 12 || this.ageM(o) > 75 * 12) continue;
      const res = this.residentsOf(b), crowded = res.length > d.pop;
      const money = this.wealth(o), cur = this.buildCost(b.type);
      // who: families who outgrew the house, and families who can easily afford something much better
      const chance = crowded ? 0.06 : (o.cls ?? 1) >= 2 ? 0.02 : 0.005;
      if (R.rnd() > chance) continue;
      const need = res.length;
      const options = houses.filter(t => t !== b.type && BUILDINGS[t].w <= d.w && BUILDINGS[t].h <= d.h && this.buildCost(t) > cur * 1.3
        && (BUILDINGS[t].pop >= Math.min(need, 30) || BUILDINGS[t].pop > d.pop) && this.buildCost(t) * 0.95 <= money * 0.7);
      if (!options.length) continue;
      // the biggest home the family needs, the nicest the well-off can afford
      options.sort((x, y) => (o.cls ?? 1) >= 3 ? this.buildCost(y) - this.buildCost(x) : (BUILDINGS[y].pop >= need) - (BUILDINGS[x].pop >= need) || this.buildCost(x) - this.buildCost(y));
      const type = options[0], nd = BUILDINGS[type];
      const cost = Math.round(this.buildCost(type) * 0.95);        // the old bricks are reused
      this.pay(o, cost);
      const vatH = cost * Gov.rate('vat') / (1 + Gov.rate('vat'));
      Gov.collect('vat', vatH, 'House building');
      if (typeof Market !== 'undefined' && Market.construction) Market.construction(cost - vatH);
      const from = b.type;
      b.renew = (b.renew || []).concat([{ from, to: type, m, cost }]).slice(-4);
      b.renewM = m;
      b.type = type;
      b.value = Math.round(this.buildCost(type) + this.landPrice() * nd.w * nd.h);
      b.consM = m + Math.max(2, Math.ceil((nd.build || 20) / 30));
      b.cons = Date.now() + (b.consM - m) * LIFE.MONTH_MS;
      Game.dirtyGrid = true;
      this.addLedger('construction', o.id, 'builders', cost, `Rebuilt ${BUILDINGS[from].name} #${b.id} as a ${nd.name}`);
      this.addEv(o, `Pulled down the old ${BUILDINGS[from].name} and is building a modern ${nd.name} on the same plot (${tk(cost)})`);
      this.addNews('renew', `The ${o.ln} family pulled down their old ${BUILDINGS[from].name} and is building a modern ${nd.name} in its place. 🏗️`, this.nuclear(o).map(x => x.id));
      L_inc('housesRebuilt');
      n--;
    }
  },
  /** an owner rebuilds an old business as a bigger, more modern one of the same kind */
  modernise() {
    const m = this.month();
    let n = 1 + Math.floor(this.livingCount / 800);
    for (const b of Game.s.buildings) {
      if (n <= 0) break;
      if (!b.priv || !b.ent || b.cons !== undefined || b.closed) continue;
      const e = b.ent, d = BUILDINGS[b.type];
      // at least 10 years old; a company with capital to spare grows sooner (after 5 years)
      const rich = (e.cap || 0) > this.bizCost(b.type) * 0.6;
      if (m - Math.max(e.founded || 0, e.upM || 0, e.bought || 0) < (rich ? 60 : 120) || R.rnd() > (rich ? 0.08 : 0.03)) continue;
      const o = this.get(b.owner);
      if (!this.alive(o) || this.ageM(o) < 22 * 12) continue;
      if (!['business', 'factory', 'farm'].includes(d.cat)) continue;
      // the same trade, bigger and more modern (a grocery → a supermarket, a coop → a cow pasture …)
      const kind = t => STAGE[t] || BUILDINGS[t].cat;
      const curOpp = Market.opportunity(b.type);
      const options = ENT_TYPES.filter(t => t !== b.type && BUILDINGS[t] && BUILDINGS[t].cat === d.cat && kind(t) === kind(b.type) && BUILDINGS[t].w === d.w && BUILDINGS[t].h === d.h
        && BUILDINGS[t].level <= Game.s.level && BUILDINGS[t].level > d.level && BUILDINGS[t].cost > d.cost * 1.3 && Market.opportunity(t) > Math.max(0.05, curOpp - 0.05));
      const type = options.length ? options.map(t => [t, Market.opportunity(t) + R.rnd() * 0.3]).sort((x, y) => y[1] - x[1])[0][0] : b.type;
      const same = type === b.type;
      if (same && ((b.lvl || 1) >= 3 || (e.prof || 0) <= 0 || curOpp < 0)) continue;     // only a business that still pays, up to size 3
      // a new building of another kind, or a full refurbishment (new machines, a new front, one size bigger)
      const cost = Math.round(same ? this.bizCost(type) * 0.45 * (b.lvl || 1) : this.bizCost(type) - (e.value || 0) * 0.3);
      if (cost <= 0) continue;
      // the company's capital pays first, the owner the rest
      const fromCap = Math.max(0, Math.min(e.cap || 0, cost)), rest = cost - fromCap;
      if (o.bal < rest && this.borrow) this.borrow(o, rest - o.bal + 10, `modernising ${e.name}`);
      if (o.bal < rest) continue;
      o.bal -= rest; e.cap = (e.cap || 0) - fromCap;
      if (fromCap > 0 && window.MoneyBook) MoneyBook.move('reinvest', fromCap);
      const vatB = cost * Gov.rate('vat') / (1 + Gov.rate('vat'));
      Gov.collect('vat', vatB, 'Business renewals');
      if (Market.construction) Market.construction(cost - vatB);
      const from = b.type, oldName = e.name, nd = BUILDINGS[type];
      e.up = (e.up || []).concat([{ from, to: type, m, cost }]).slice(-4);
      e.upM = m;
      e.invest = (e.invest || 0) + cost;
      if (same) {
        e.value = Math.round((e.value || 0) + cost * 0.8);
        b.lvl = (b.lvl || 1) + 1; b.lvlM = m;
        b.consM = m + 1;
      } else {
        b.type = type;
        if (!nd.biz) { delete b.stock; delete b.reg; }      // the old shop shelves go with the old trade
        else if (!b.stock) { b.stock = []; b.reg = 0; b.last = Date.now(); }
        if (!RECIPES[type]) { delete b.queue; delete b.done; }
        e.name = this.bizNameFor(o, type);
        e.value = Math.round((e.value || 0) * 0.3 + cost);
        delete b.lvl; delete b.lvlM;
        b.consM = m + Math.max(2, Math.ceil((nd.build || 20) / 30));
      }
      b.cons = Date.now() + (b.consM - m) * LIFE.MONTH_MS;
      Game.dirtyGrid = true;
      this.addLedger('construction', o.id, 'builders', cost, same ? `${oldName} refurbished` : `${oldName} rebuilt as ${e.name}`);
      if (same) {
        this.addEv(o, `Refurbished the old ${oldName}: new machines and a new front, size ${b.lvl || 1} (${tk(cost)})`);
        this.addNews('renew', `${this.name(o)} is refurbishing the old ${oldName}: new machines, a modern front${b.lvl ? `, size ${b.lvl}` : ''}. 🛠️`, [o.id]);
      } else {
        this.addEv(o, `Rebuilt the old ${BUILDINGS[from].name} as a modern ${nd.name}: ${e.name} (${tk(cost)})`);
        this.addNews('renew', `${this.name(o)} is rebuilding the old ${oldName} as a modern ${nd.name}: ${e.name}. 🛠️`, [o.id]);
      }
      n--;
    }
  },
});

(function wireHeritage() {
  // the businesses are passed on first, then the rest of the estate is divided as before
  const baseSettle = Life.settleEstate;
  Life.settleEstate = function (p) {
    try { this.passBusinesses(p); } catch (e) { console.error(e); }
    return baseSettle.call(this, p);
  };
  // a family whose home is being rebuilt waits for it (staying with relatives meanwhile)
  const baseNeeds = Life.needsHome;
  Life.needsHome = function (h) {
    const b = h.home && this.bmap.get(h.home);
    if (b && b.renewM !== undefined && b.cons !== undefined && (b.owner === h.id || (h.spouse && b.owner === h.spouse))) return false;
    return baseNeeds.call(this, h);
  };
  // monthly, after the permits
  const baseApps = Life.applications;
  Life.applications = function () { baseApps.call(this); this.renewals(); };
  // a rebuilt home tells its story
  const baseFinish = Life.housing;
  Life.housing = function () {
    const due = Game.s.buildings.filter(b => b.renewM !== undefined && b.cons !== undefined && b.consM && this.month() >= b.consM);
    const r = baseFinish.apply(this, arguments);
    for (const b of due) if (b.cons === undefined) { const o = this.get(b.owner); if (this.alive(o)) this.addEv(o, `Moved back into the new ${BUILDINGS[b.type].name}`); }
    return r;
  };
  // the business panel: earlier rebuilds
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt.call(this, b, ...rest);
    if (!this.panel || !b || !b.ent || !(b.ent.up || []).length) return;
    const render = this.panel.render;
    this.panel.render = t => render(t) + `<div class="section-title">🛠️ Modernised</div><div class="card" style="text-align:left;align-items:stretch">${b.ent.up.slice().reverse().map(u => `<div class="frow"><span>${Life.dateStr(u.m)} · ${u.from === u.to ? `Refurbished (${esc(BUILDINGS[u.to] ? BUILDINGS[u.to].name : u.to)})` : `${esc(BUILDINGS[u.from] ? BUILDINGS[u.from].name : u.from)} → ${esc(BUILDINGS[u.to] ? BUILDINGS[u.to].name : u.to)}`}</span><b>${tkS(u.cost)}</b></div>`).join('')}</div>`;
    this.renderPanel(false);
  };
})();
