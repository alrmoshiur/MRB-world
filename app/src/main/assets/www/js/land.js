/* MRB World — land ownership.
   Every tile belongs to the state (0) or to a citizen. Before anybody builds
   anything, the land must be theirs (or their spouse's or parents'): they buy it
   first, from the state or from another citizen, and only then build on it.
   Land is inherited, taxed, and sold again when owners need money. */
'use strict';

const Land = {
  ver: 0, _cnt: null, _cntM: -1,
  arr() {
    const s = Game.s;
    if (!s.land || s.land.length !== MAP * MAP) { s.land = new Array(MAP * MAP).fill(0); this.migrate(); }
    return s.land;
  },
  sale() { return Game.s.landSale || (Game.s.landSale = {}); },
  events() { return Game.s.landEv || (Game.s.landEv = []); },
  owner(x, y) { return x < 0 || y < 0 || x >= MAP || y >= MAP ? 0 : this.arr()[y * MAP + x] || 0; },
  set(x, y, id) { const i = y * MAP + x; this.arr()[i] = id || 0; delete this.sale()[i]; this.ver++; },

  /* older saves: houses & businesses already stand on their owners' land */
  migrate() {
    const s = Game.s, a = s.land, sale = this.sale();
    for (const b of s.buildings) {
      if (!b.owner || !Life.people.has(b.owner)) continue;
      const d = BUILDINGS[b.type];
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) a[(b.gy + y) * MAP + b.gx + x] = b.owner;
    }
    if (s.landOwners) for (const k in s.landOwners) {
      const cx = +k % CHUNKS, cy = Math.floor(+k / CHUNKS), id = s.landOwners[k];
      if (!Life.people.has(id)) continue;
      for (let y = cy * CHUNK; y < cy * CHUNK + CHUNK; y++) for (let x = cx * CHUNK; x < cx * CHUNK + CHUNK; x++) {
        const i = y * MAP + x;
        if (a[i] || Game.at(x, y)) continue;
        a[i] = id; sale[i] = Math.round(Life.landPrice() * 1.1);
      }
    }
    this.ver++;
  },

  /* ---------- prices ---------- */
  statePrice(x, y, lp) {
    const th = Game.townHall();
    const d = th ? Math.hypot(x - th.gx - 1, y - th.gy - 1) : 10;
    return Math.round((lp || Life.landPrice()) * R.clamp(1.35 - d / 40, 0.8, 1.35));
  },
  price(x, y) {
    const i = y * MAP + x, o = this.arr()[i];
    return o ? (this.sale()[i] || Math.round(this.statePrice(x, y) * 1.2)) : this.statePrice(x, y);
  },
  famIds(p) {
    const s = new Set([p.id]);
    if (p.spouse) s.add(p.spouse);
    if (p.father) s.add(p.father);
    if (p.mother) s.add(p.mother);
    return s;
  },
  usable(p, x, y) { const o = this.owner(x, y); return !!o && this.famIds(p).has(o); },
  isObstacle(o) { return !!(o && OBSTACLES[o.type] && !o.water && !BUILDINGS[o.type]); },

  /**
   * best plot for a building. opts: ownOnly (family land only), stateOnly, zones, near [x,y]
   * returns {gx, gy, cost, own} — cost = price of land still to buy + clearing
   */
  findPlot(p, type, opts = {}) {
    const d = BUILDINGS[type];
    if (!d) return null;
    const a = this.arr(), sale = this.sale();
    const fam = p ? this.famIds(p) : null;
    const zones = Game.s.zones || {};
    const useZones = opts.zones && !opts.ownOnly && d.cat === 'house' && Object.keys(zones).length > 0;
    const D = typeof Districts !== 'undefined' ? Districts : null;
    const th = Game.townHall();
    const [cx, cy] = opts.near || [th ? th.gx + 1 : 24, th ? th.gy + 1 : 24];
    const reserved = this.reservedTiles(opts.forApp);
    Game.rebuildGrid();
    const g = Game.grid;
    const isR = (x, y) => { if (x < 0 || y < 0 || x >= MAP || y >= MAP) return false; const o = g[y * MAP + x]; return !!o && (o.type === 'road' || o.type === 'path'); };
    // the full check of one position (as before)
    const check = (gx, gy) => {
      if (gx < 0 || gy < 0 || gx > MAP - d.w || gy > MAP - d.h) return null;
      let cost = 0, own = 0;
      for (let y = gy; y < gy + d.h; y++) for (let x = gx; x < gx + d.w; x++) {
        const i = y * MAP + x;
        if (!Game.isUnlocked(x, y) || reserved.has(i)) return null;
        const o = g[i];
        if (o) { if (this.isObstacle(o)) cost += OBSTACLES[o.type].cost * 0.5; else return null; }
        if ((useZones || D) && D && !D.allowed(type, i)) return null;
        const ow = a[i];
        if (ow && fam && fam.has(ow)) { own++; continue; }
        if (opts.ownOnly) return null;
        if (!ow) cost += this.statePrice(x, y);
        else if (opts.stateOnly || !sale[i]) return null;
        else cost += sale[i];
      }
      if (opts.stateOnly && own) return null;
      let road = false;
      for (let x = gx; x < gx + d.w && !road; x++) if (isR(x, gy - 1) || isR(x, gy + d.h)) road = true;
      for (let y = gy; y < gy + d.h && !road; y++) if (isR(gx - 1, y) || isR(gx + d.w, y)) road = true;
      return road ? { cost, own } : null;
    };
    const scoreOf = (gx, gy, cost, own) => cost + Math.hypot(gx - cx, gy - cy) * 4 - own * 2000 + (D ? D.score(type, gx, gy, d.w, d.h) : 0);
    let best = null;
    // 1) plots touching the family's own land (only a few tiles to look at)
    if (fam) {
      const seen = new Set();
      for (const id of fam) for (const i of this.tilesOwnedBy(id)) {
        const x = i % MAP, y = (i / MAP) | 0;
        for (let dy = 0; dy < d.h; dy++) for (let dx = 0; dx < d.w; dx++) {
          const gx = x - dx, gy = y - dy, k = gy * MAP + gx;
          if (seen.has(k)) continue; seen.add(k);
          const r = check(gx, gy);
          if (!r) continue;
          const score = scoreOf(gx, gy, r.cost, r.own);
          if (!best || score < best.score) best = { gx, gy, cost: r.cost, own: r.own === d.w * d.h, score };
        }
      }
    }
    if (opts.ownOnly) return best;
    // 2) land on the market: the list of free plots beside a road is made once a month
    const cands = [];
    for (const c of this.plotCache(d.w, d.h)) {
      if (c.dead) continue;
      let ok = true;
      for (let y = c.gy; y < c.gy + d.h && ok; y++) for (let x = c.gx; x < c.gx + d.w; x++) {
        const i = y * MAP + x;
        if (reserved.has(i) || (D && (useZones || D) && !D.allowed(type, i))) { ok = false; break; }
      }
      if (ok) cands.push([c, scoreOf(c.gx, c.gy, c.cost, 0)]);
    }
    cands.sort((u, v) => u[1] - v[1]);
    for (const [c] of cands) {
      if (best && scoreOf(c.gx, c.gy, c.cost, 0) >= best.score) break;
      const r = check(c.gx, c.gy);            // still free and for sale?
      if (!r) { c.dead = true; continue; }
      const score = scoreOf(c.gx, c.gy, r.cost, r.own);
      if (!best || score < best.score) best = { gx: c.gx, gy: c.gy, cost: r.cost, own: r.own === d.w * d.h, score };
      break;
    }
    return best;
  },
  /** tiles reserved for pending permits (their plots and planned roads) */
  reservedTiles(skip) {
    const out = new Set();
    for (const a of (Game.s.life && Game.s.life.permits) || []) {
      if (a.st !== 'pending' || a.gx == null || !BUILDINGS[a.type] || skip === a.id) continue;
      const ad = BUILDINGS[a.type];
      for (let y = a.gy; y < a.gy + (a.h || ad.h); y++) for (let x = a.gx; x < a.gx + (a.w || ad.w); x++) out.add(y * MAP + x);
      if (a.tiles) for (const [x, y] of a.tiles) out.add(y * MAP + x);
    }
    return out;
  },
  /** the tiles each owner has (rebuilt when land changes hands) */
  tilesOwnedBy(id) {
    if (this._oiV !== this.ver || !this._oi) {
      const m = new Map(), a = this.arr();
      for (let i = 0; i < a.length; i++) { const o = a[i]; if (o > 0) { let l = m.get(o); if (!l) m.set(o, l = []); l.push(i); } }
      this._oi = m; this._oiV = this.ver;
    }
    return this._oi.get(id) || [];
  },
  /** free plots beside a road that are on the market (public land or for sale), made once a month */
  plotCache(w, h) {
    const key = `${Life.month()}|${Game.s.buildings.length}|${Game.s.obstacles.length}|${Game.s.expansions}`;
    this._pc = this._pc || {};
    const k2 = w + 'x' + h, c = this._pc[k2];
    if (c && c.key === key) return c.list;
    Game.rebuildGrid();
    const g = Game.grid, a = this.arr(), sale = this.sale(), LB = Game.landBox(), list = [];
    const isR = (x, y) => { if (x < 0 || y < 0 || x >= MAP || y >= MAP) return false; const o = g[y * MAP + x]; return !!o && (o.type === 'road' || o.type === 'path'); };
    const lp = Life.landPrice();
    for (let gy = LB.y0; gy <= LB.y1 - h; gy++) for (let gx = LB.x0; gx <= LB.x1 - w; gx++) {
      let cost = 0, ok = true;
      for (let y = gy; y < gy + h && ok; y++) for (let x = gx; x < gx + w; x++) {
        const i = y * MAP + x;
        if (!Game.isUnlocked(x, y)) { ok = false; break; }
        const o = g[i];
        if (o) { if (this.isObstacle(o)) cost += OBSTACLES[o.type].cost * 0.5; else { ok = false; break; } }
        const ow = a[i];
        if (!ow) cost += this.statePrice(x, y, lp);
        else if (sale[i]) cost += sale[i];
        else { ok = false; break; }
      }
      if (!ok) continue;
      let road = false;
      for (let x = gx; x < gx + w && !road; x++) if (isR(x, gy - 1) || isR(x, gy + h)) road = true;
      for (let y = gy; y < gy + h && !road; y++) if (isR(gx - 1, y) || isR(gx + w, y)) road = true;
      if (road) list.push({ gx, gy, cost });
    }
    this._pc[k2] = { key, list };
    return list;
  },

  /** buy every tile of a plot that the family doesn't own yet. Returns what was paid (incl. stamp duty). */
  buy(buyer, gx, gy, w, h, note) {
    const a = this.arr(), sale = this.sale(), fam = buyer ? this.famIds(buyer) : new Set([0]);
    let total = 0, clear = 0;
    const sellers = new Map();
    for (let y = gy; y < gy + h; y++) for (let x = gx; x < gx + w; x++) {
      const i = y * MAP + x, ow = a[i];
      const o = Game.at(x, y);
      if (this.isObstacle(o)) { clear += OBSTACLES[o.type].cost * 0.5; Game.s.obstacles = Game.s.obstacles.filter(q => q !== o); Game.dirtyGrid = true; }
      if ((ow && fam.has(ow)) || (!buyer && !ow)) continue;
      const price = ow ? (sale[i] || Math.round(this.statePrice(x, y) * 1.2)) : this.statePrice(x, y);
      total += price;
      sellers.set(ow, (sellers.get(ow) || 0) + price);
      a[i] = buyer ? buyer.id : 0; delete sale[i];
    }
    const stamp = buyer ? total * Gov.rate('stamp') : 0;
    if (buyer) { Life.pay(buyer, total + stamp + clear); Gov.collect('stamp', stamp); }
    else Gov.spend('construction', total + clear, false);
    for (const [ow, amt] of sellers) {
      if (!ow) { Gov.collect('landSale', amt); Life.L.stats.landSold = (Life.L.stats.landSold || 0) + amt; Life.addLedger('land', buyer ? buyer.id : 'town', 'town', amt, note || 'State land'); continue; }
      const s = Life.get(ow);
      if (Life.alive(s)) {
        s.bal += amt; s.incY = (s.incY || 0) + amt; s.earned += amt;
        Life.addEv(s, `Sold land to ${buyer ? Life.name(buyer) : 'the government'} for ${tk(amt)}`);
      } else Gov.collect('landSale', amt);
      Life.addLedger('land', buyer ? buyer.id : 'town', ow, amt, note || 'Land');
    }
    this.ver++;
    const ev = this.events();
    ev.unshift({ x: gx, y: gy, w, h, m: Life.month(), by: buyer ? buyer.id : 0 });
    if (ev.length > 24) ev.length = 24;
    if (!buyer) return total + clear;
    buyer.landBought = (buyer.landBought || 0) + total;
    Life.addEv(buyer, `Bought ${w * h} tiles of land for ${tk(total + stamp)} (${note || 'land'})`);
    return total + stamp + clear;
  },
  /** transfer land under a house or business that changed hands */
  transfer(b, to) {
    const d = BUILDINGS[b.type];
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) this.set(b.gx + x, b.gy + y, to);
  },

  /* ---------- per-citizen land holdings (cached per month) ---------- */
  counts() {
    if (this._cnt && this._cntM === Life.month() && this._cntV === this.ver) return this._cnt;
    const a = this.arr(), c = new Map();
    for (let i = 0; i < a.length; i++) {
      const o = a[i]; if (!o) continue;
      let e = c.get(o); if (!e) c.set(o, e = { tiles: 0, vacant: 0, sale: 0 });
      e.tiles++;
      if (!Game.grid || !Game.grid[i]) e.vacant++;
      if (this.sale()[i]) e.sale++;
    }
    this._cnt = c; this._cntM = Life.month(); this._cntV = this.ver;
    return c;
  },
  holding(p) { return this.counts().get(p.id) || { tiles: 0, vacant: 0, sale: 0 }; },
  stateTiles() {
    if (this._stV === this.ver && this._stE === Game.s.expansions) return this._st;
    let n = 0; const a = this.arr(); for (let i = 0; i < a.length; i++) if (!a[i] && Game.s.chunks[Math.floor(Math.floor(i / MAP) / CHUNK) * CHUNKS + Math.floor((i % MAP) / CHUNK)]) n++;
    this._stV = this.ver; this._stE = Game.s.expansions; this._st = n; return n;
  },

  /* ---------- monthly: land tax, people who need money sell land ---------- */
  monthly() {
    Game.rebuildGrid();
    const c = this.counts(), rate = Gov.rate('land'), base = Life.landPrice();
    for (const [id, e] of c) {
      const p = Life.get(id);
      if (!Life.alive(p) || !e.vacant) continue;
      const tax = e.vacant * base * rate / 12;
      const paid = Math.min(Math.max(0, p.bal), tax);
      p.bal -= paid; p.tax += paid; Gov.collect('land', paid);
    }
    // the poor sell land they don't use; so do owners who left town for good (dead with no heir is handled at death)
    if (Life.month() % 3 === 0) {
      const a = this.arr(), sale = this.sale();
      for (const [id, e] of c) {
        const p = Life.get(id);
        if (!Life.alive(p) || !e.vacant || e.sale >= e.vacant) continue;
        const needy = (p.cls ?? 1) === 0 && p.bal < 60;
        const oldOwner = Life.age(p) >= 70;
        if (!needy && !(oldOwner && R.rnd() < 0.1) || p.plan) continue;
        let n = 0;
        for (let i = 0; i < a.length; i++) if (a[i] === id && !Game.grid[i] && !sale[i]) { sale[i] = Math.round(this.statePrice(i % MAP, Math.floor(i / MAP)) * (needy ? 0.95 : 1.15)); n++; }
        if (n) Life.addNews('landsale', `${Life.name(p)} put ${n} tiles of land up for sale${needy ? ' to pay the bills' : ''}. 🏷️`, [p.id]);
      }
    }
  },
};
window.Land = Land;

/* ================= citizens: houses, businesses and permits on their own land ================= */
Object.assign(Life, {
  netWorth(p) {
    let nw = p.bal;
    // what each owner's buildings are worth, indexed once (asked for every citizen)
    const key = Game.s.buildings.length + ':' + this.month() + ':' + Math.round(Date.now() / 2000);
    if (this._bvK !== key) { this._bvK = key; const m = this._bv = new Map(); for (const b of Game.s.buildings) if (b.owner) m.set(b.owner, (m.get(b.owner) || 0) + ((b.ent ? b.ent.value : b.value) || 0)); }
    nw += this._bv.get(p.id) || 0;
    if (p.car) nw += VEHICLES[p.car.m].price * 0.5;
    nw += Land.holding(p).vacant * this.landPrice();
    return nw;
  },
  houseCost(type) { return this.buildCost(type); },
  startHouse(h, type, gx, gy, rental) {
    const cost = this.buildCost(type);
    const d = BUILDINGS[type];
    this.pay(h, cost);
    const vat = cost * Gov.rate('vat') / (1 + Gov.rate('vat'));
    Gov.collect('vat', vat, 'New homes');
    const b = Game.makeBuilding(type, gx, gy);
    b.owner = h.id; b.value = Math.round(cost + this.landPrice() * d.w * d.h);
    if (rental) b.rental = true;
    b.consM = this.month() + Math.ceil((d.build || 10) / 10) + 2;
    b.cons = Date.now() + (b.consM - this.month()) * LIFE.MONTH_MS;
    delete b.rentAt;
    Game.s.buildings.push(b); Game.dirtyGrid = true;
    this.addLedger('construction', h.id, 'builders', cost, `${d.name} #${b.id}`);
    this.addEv(h, `Started building a ${d.name}${rental ? ' to rent out' : ''} on their own land (${tk(cost)})`);
    L_inc('housesBuilt');
    if (!rental) this.addNews('build', `The ${h.ln} family started building their ${d.name} on their own land. 🏗️`, this.nuclear(h).map(p => p.id));
    else this.addNews('build', `${this.name(h)} is building a ${d.name} with homes to rent out. 🏗️`, [h.id]);
    Events.emit('citizenBuilding', { b, h, land: 0 });
    return b;
  },
  needsHome(h) {
    if (h.plan) return false;
    if (!h.home) return true;
    if (this.month() - (h.mv ?? -999) < 24) return false;
    if (Game.s.buildings.some(b => b.owner === h.id && b.cons !== undefined && !b.rental && !b.priv)) return false;
    const b = this.bmap.get(h.home);
    if (!b) return true;
    const owns = b.owner === h.id || (h.spouse && b.owner === h.spouse);
    const fam = this.nuclear(h);
    const res = this.residentsOf(b);
    const crowded = res.length > this.capacity(b);
    if (owns) return crowded && this.wealth(h) > this.buildCost('cottage') * 3;
    const othersAdult = res.some(r => !fam.includes(r) && this.ageM(r) >= 216);
    if (h.spouse && othersAdult) return true;
    if (crowded) return true;
    if (this.wealth(h) > this.buildCost('cottage') * 2) return true;
    if (Land.holding(h).vacant >= 4 && this.wealth(h) > this.buildCost('cottage') * 1.1) return true;
    return false;
  },
  seekHome(h) {
    const fam = this.nuclear(h);
    const need = fam.length + (h.spouse ? 2 : 0);
    const money = this.wealth(h);
    const oldHome = this.bmap.get(h.home);
    const owned = Game.s.buildings.filter(b => b.cons === undefined && BUILDINGS[b.type].cat === 'house' && !b.rental && (b.owner === h.id || (h.spouse && b.owner === h.spouse)));
    const curCap = oldHome ? this.capacity(oldHome) : 0;
    const curShared = oldHome ? this.residentsOf(oldHome).some(r => !fam.includes(r) && this.ageM(r) >= 216) : true;
    // 1. a house they own that has room
    for (const b of owned) {
      if (b.id === h.home) continue;
      if (this.residentsOf(b).some(r => !fam.includes(r))) continue;
      if (this.capacity(b) < fam.length || (!curShared && this.capacity(b) <= curCap)) continue;
      this.moveFamily(fam, b); b.forSale = 0;
      this.addNews('move', `The ${h.ln} family moved into their own ${BUILDINGS[b.type].name}.`, fam.map(p => p.id));
      this.afterMove(h, oldHome);
      return;
    }
    const minCap = oldHome && !curShared ? Math.max(curCap + 1, Math.min(need, 6)) : Math.min(need, 6);
    // 2. buy a house that is for sale (the land under it changes hands too)
    const stamp = Gov.rate('stamp');
    const forSale = Game.s.buildings.filter(b => b.forSale && b.cons === undefined && !this.residentsOf(b).length && b.owner !== h.id && b.owner !== h.spouse && this.capacity(b) >= minCap && b.forSale * (1 + stamp) <= money * 0.9)
      .sort((a, b) => this.capacity(b) - this.capacity(a) || a.forSale - b.forSale);
    if (forSale.length) {
      const b = forSale[0];
      const price = b.forSale;
      const seller = this.get(b.owner);
      this.pay(h, price * (1 + stamp));
      Gov.collect('stamp', price * stamp);
      if (this.alive(seller)) { seller.bal += price; this.addEv(seller, `Sold ${BUILDINGS[b.type].name} #${b.id} for ${tk(price)}`); }
      else Gov.collect('landSale', price);
      this.addLedger('house-sale', seller ? seller.id : 'town', h.id, price, `${BUILDINGS[b.type].name} #${b.id}`);
      b.owner = h.id; b.forSale = 0; b.value = price; delete b.rental;
      Land.transfer(b, h.id);
      this.moveFamily(fam, b);
      this.addEv(h, `Bought ${BUILDINGS[b.type].name} #${b.id} with its land for ${tk(price)}`);
      L_inc('housesSold');
      this.addNews('buy', `The ${h.ln} family bought a ${BUILDINGS[b.type].name} from ${seller ? this.name(seller) : 'the state'} for ${tk(price)}.`, fam.map(p => p.id));
      this.afterMove(h, oldHome);
      return;
    }
    // 3. build on land the family owns — or buy land first
    const types = CITIZEN_HOUSES.filter(t => BUILDINGS[t].level <= Game.s.level && BUILDINGS[t].pop >= minCap);
    const pickType = budget => {
      const ok = types.filter(t => this.buildCost(t) <= budget);
      if (!ok.length) return null;
      const fit = ok.filter(t => BUILDINGS[t].pop >= need).sort((a, b) => this.buildCost(a) - this.buildCost(b));
      // well-off families choose a better home than the cheapest that fits
      if (fit.length && (h.cls ?? 1) >= 3) { const nice = fit.filter(t => this.buildCost(t) <= budget * 0.6); if (nice.length) return nice[nice.length - 1]; }
      return fit.length ? fit[0] : ok.sort((a, b) => BUILDINGS[b].pop - BUILDINGS[a].pop)[0];
    };
    if (types.length) {
      const now = pickType(money * 0.9);
      if (now) {
        const own = Land.findPlot(h, now, { ownOnly: true });
        if (own) { this.startHouse(h, now, own.gx, own.gy); return; }
      }
      const spot = Land.findPlot(h, types[0], { zones: true });
      if (spot) {
        const landCost = spot.cost * (1 + stamp);
        const type = pickType(money * 0.9 - landCost);
        if (type || money * 0.9 >= landCost + this.buildCost('cottage') * 0.3) {
          Land.buy(h, spot.gx, spot.gy, 2, 2, 'House plot');
          if (type) h.plan = { k: 'house', type, gx: spot.gx, gy: spot.gy, m: this.month() + 1 };
          this.addNews('land', type ? `The ${h.ln} family bought a plot of land for ${tk(landCost)}. They will build a ${BUILDINGS[type].name} on it next. 🗺️`
            : `The ${h.ln} family bought a plot of land for ${tk(landCost)} and are saving up to build a house on it. 🗺️`, fam.map(p => p.id));
          return;
        }
      } else this.L.noLand = this.month();
    }
    // 4. rent: a state home or a private rental with room
    if (oldHome && !oldHome.owner && this.residentsOf(oldHome).length <= this.capacity(oldHome) && !(h.spouse && this.residentsOf(oldHome).some(r => !fam.includes(r) && this.ageM(r) >= 216))) return;
    const rentals = Game.s.buildings.filter(b => (!b.owner || (b.rental && this.alive(this.get(b.owner)))) && BUILDINGS[b.type].cat === 'house' && b.cons === undefined && b.id !== h.home)
      .map(b => ({ b, free: this.capacity(b) - this.residentsOf(b).length }))
      .filter(x => x.free >= fam.length && (!h.spouse || !this.residentsOf(x.b).some(r => !fam.includes(r) && !x.b.rental)))
      .sort((a, b) => this.residentsOf(a.b).length - this.residentsOf(b.b).length || b.free - a.free);
    if (rentals.length) {
      const b = rentals[0].b;
      this.moveFamily(fam, b);
      this.residents.set(b.id, (this.residents.get(b.id) || []).concat(fam));
      if (oldHome) this.residents.set(oldHome.id, this.residentsOf(oldHome).filter(r => !fam.includes(r)));
      const ll = this.get(b.owner);
      this.addNews('rent', ll ? `The ${h.ln} family is now renting a home from ${this.name(ll)}.` : `The ${h.ln} family is now renting a state ${BUILDINGS[b.type].name}.`, fam.map(p => p.id));
    }
  },

  /* families who bought land build when the plan is due and the money is there */
  plans() {
    const m = this.month();
    for (const h of this.living) {
      const pl = h.plan;
      if (!pl || m < pl.m) continue;
      const d = BUILDINGS[pl.type];
      let ok = true;
      for (let y = pl.gy; y < pl.gy + d.h && ok; y++) for (let x = pl.gx; x < pl.gx + d.w; x++) if (!Land.usable(h, x, y) || Game.at(x, y)) { ok = false; break; }
      if (!ok) { delete h.plan; continue; }
      if (this.wealth(h) >= this.buildCost(pl.type)) { delete h.plan; this.startHouse(h, pl.type, pl.gx, pl.gy, pl.rental); continue; }
      if (m - pl.m > 36) delete h.plan;
    }
  },

  /* landlords: rich citizens build homes to rent out when people need rooms */
  landlords() {
    const m = this.month();
    const L = this.L;
    if (m - (L.lastLandlord || -99) < 18 || R.rnd() > 0.2) return;
    const crowded = this.living.filter(p => !p.home).length + Game.s.buildings.filter(b => BUILDINGS[b.type].cat === 'house' && this.residentsOf(b).length > this.capacity(b)).length * 2;
    if (crowded < 4) return;
    // the biggest rental building the richest landlord can afford
    const types = ['condo', 'highrise', 'apartment', 'tower', 'duplex', 'rowhouse', 'townhouse', 'bungalow', 'cabin'].filter(t => BUILDINGS[t] && BUILDINGS[t].level <= Game.s.level);
    if (!types.length) return;
    const invOf = t => this.buildCost(t) + this.landPrice() * 4 * 1.2;
    const p = this.living.filter(x => this.ageM(x) >= 30 * 12 && this.ageM(x) < 70 * 12 && (x.cls ?? 1) >= 3 && x.bal > invOf(types[types.length - 1]) * 1.6 && !x.plan).sort((a, b) => b.bal - a.bal)[0];
    if (!p) return;
    const type = types.find(t => p.bal > invOf(t) * 1.6);
    if (!type) return;
    let spot = Land.findPlot(p, type, { ownOnly: true });
    if (!spot) {
      spot = Land.findPlot(p, type, {});
      if (!spot || spot.cost * 1.1 + this.buildCost(type) > p.bal * 0.8) return;
      Land.buy(p, spot.gx, spot.gy, BUILDINGS[type].w, BUILDINGS[type].h, 'Land for rental homes');
    }
    L.lastLandlord = m;
    p.plan = { k: 'house', type, gx: spot.gx, gy: spot.gy, m: m + 1, rental: true };
    this.addNews('land', `${this.name(p)} bought land to build ${BUILDINGS[type].name.toLowerCase()} homes for rent. 🏘️`, [p.id]);
  },

  /* ================= businesses: buy land first, then ask the government ================= */
  /** permits that need treasury money (public works, a state bank loan) or the
      government's own land are never approved automatically: they wait for a decision */
  heldPermit(a) {
    const k = a.kind || 'biz';
    if (k === 'public' || k === 'landbuy') return true;
    if (k !== 'biz') return false;
    const p = this.get(a.by);
    if (!this.alive(p)) return false;
    return this.loanNeed(a) > 0;
  },
  /** what a business applicant would have to borrow from the state bank today */
  loanNeed(a) {
    const p = this.get(a.by);
    if (!this.alive(p) || !BUILDINGS[a.type]) return 0;
    const sp = this.get(p.spouse);
    const funds = p.bal + (this.alive(sp) ? sp.bal * 0.5 : 0);
    return Math.max(0, Math.ceil(a.inv + this.permitFee(a.type) - funds));
  },
  bizCost(type) { return Math.round(BUILDINGS[type].cost * 2.5 + 300); },   // building + equipment + first stock
  investment(type) { return this.bizCost(type) + this.landPrice() * BUILDINGS[type].w * BUILDINGS[type].h; },
  applications() {
    const L = this.L;
    L.permits = L.permits || [];
    const m = this.month();
    for (const a of L.permits) {
      // a permit that waits for the government's decision is not waited for forever: after
      // 5 years (30 minutes) without an answer the citizen withdraws it and makes other plans
      if (a.st === 'pending' && m - a.m >= HELD_PATIENCE && this.heldPermit(a)) {
        a.st = 'expired'; a.decided = m; a.why = 'No decision after 5 years: the citizen withdrew the application';
        const who = this.get(a.by);
        if (this.alive(who)) { this.addEv(who, `Withdrew the application for ${a.name}: no decision after 5 years`); this.addNews('permit', `${this.name(who)} stopped waiting for the government and withdrew the application for ${a.name}. ⌛`, [who.id]); }
        continue;
      }
      if (a.st === 'pending' && m - a.m >= AUTO_APPROVE_MONTHS && !this.heldPermit(a)) {
        const err = this.approve(a);
        a.auto = true;
        if (err && /land|treasury/i.test(err) && a.st === 'pending' && (a.retries || 0) < 6) {
          a.retries = (a.retries || 0) + 1; a.m = m - AUTO_APPROVE_MONTHS + 12; L.noLand = m; a.waitLand = true;
          continue;
        }
        if (err) { a.st = 'expired'; a.why = err; a.decided = m; }
        else this.addNews('approved', `${a.name} was approved automatically after 10 minutes. ✅`, [a.by]);
      }
    }
    if (this.devApplications) this.devApplications();
    // permits that wait for the government's own decision don't stop new applications
    const pending = L.permits.filter(a => a.st === 'pending' && !this.heldPermit(a)).length;
    if (pending >= 8 + Math.floor(this.livingCount / 25) || this.livingCount < 6) return;
    // bigger towns: several people may apply in the same month
    let slots = 1 + Math.floor(this.livingCount / 120);
    const sm = this._sumCache && Date.now() - this._sumT < 2000 ? this._sumCache : (this._sumCache = this.summary(), this._sumT = Date.now(), this._sumCache);
    const jobless = sm.adults ? sm.unemployed / sm.adults : 0;
    const types = ENT_TYPES.filter(t => BUILDINGS[t] && BUILDINGS[t].level <= Game.s.level);
    const counts = {};
    for (const b of Game.s.buildings) counts[b.type] = (counts[b.type] || 0) + 1;
    const opp = {};
    for (const t of types) opp[t] = (typeof Market !== 'undefined') ? Market.opportunity(t) : 0;
    const bestOpp = Math.max(0, ...Object.values(opp));
    for (const p of this.living) {
      const a = this.ageM(p);
      if (a < 20 * 12 || a > 65 * 12) continue;
      this.ensureTraits(p);
      if (p.tr[0] < 38 || p.tr[4] < 25 || p.plan) continue;
      if (this.businessesOf(p).length >= ((p.cls ?? 1) >= 3 ? 3 : 2) || L.permits.some(x => x.by === p.id && x.st === 'pending')) continue;
      if (p.rej && m - p.rej < 36) continue;
      // the market decides: shortages and good margins make people want to start something
      // more likely: the ambitious, the educated, the self-employed who want to grow, those with savings or their own land
      const drive = (1 + (p.edu || 0) * 0.25) * (p.job === 'self' ? 1.8 : !p.job ? 1.4 : 1) * (Land.holding(p).vacant >= 4 ? 1.6 : 1) * (1 + Math.min(1.5, Math.max(0, p.bal) / 3000));
      if (R.rnd() > (0.03 + (p.tr[0] - 38) / 1200) * (1 + jobless * 4) * (1 + Math.max(0, bestOpp) * 2) * (1 + this.livingCount / 400) * drive) continue;
      const funds = p.bal + (this.get(p.spouse) || { bal: 0 }).bal * 0.5 + (this.loanRoom ? this.loanRoom(p) : 0);
      const ownLand = Land.holding(p).vacant;
      const civic = ['school', 'hospital', 'library', 'cinema', 'mine'];
      const options = types.filter(t => this.bizCost(t) + (ownLand >= BUILDINGS[t].w * BUILDINGS[t].h ? 0 : this.landPrice() * BUILDINGS[t].w * BUILDINGS[t].h * 1.3) <= funds
        && (!civic.includes(t) || (counts[t] || 0) < 1 + Math.floor(this.livingCount / 150))
        && !L.permits.some(x => x.st === 'pending' && x.type === t && !this.heldPermit(x)) && opp[t] > -0.1);
      if (!options.length) continue;
      const own = this.jobType(p);
      // what pays best and what the town lacks most; people prefer their own trade if it pays
      // many of one kind already: less attractive; a kind the town doesn't have yet: a little more (people copy success, but also try new things)
      // the well-off invest in bigger, more modern enterprises
      const big = (p.cls ?? 1) >= 3 ? t => Math.min(1, this.bizCost(t) / 8000) * 0.8 : () => 0;
      const score = t => (opp[t] > 0 ? opp[t] / (1 + 0.6 * (counts[t] || 0)) + (counts[t] ? 0 : 0.4) + big(t) : opp[t]) + R.rnd() * 0.6;
      const type = options.includes(own) && opp[own] > 0.1 && R.rnd() < 0.5 ? own : options.map(t => [t, score(t)]).sort((x, y) => y[1] - x[1])[0][0];
      const d = BUILDINGS[type];
      const name = `${p.ln} ${PRIVATE_NAMES[type] || d.name}`;
      // land first: their own (or parents') land, otherwise buy a plot now
      let spot = Land.findPlot(p, type, { ownOnly: true });
      let landPaid = 0;
      if (!spot) {
        spot = Land.findPlot(p, type, {});
        if (!spot) { L.noLand = m; continue; }
        if (spot.cost * (1 + Gov.rate('stamp')) + this.bizCost(type) > funds) continue;
        if (this.borrow) this.borrow(p, spot.cost * (1 + Gov.rate('stamp')) * 1.05 - p.bal, `land for ${name}`);
        landPaid = Land.buy(p, spot.gx, spot.gy, d.w, d.h, `Land for ${name}`);
        this.addNews('land', `${this.name(p)} bought land for ${tk(landPaid)} to open ${name}. 🗺️`, [p.id]);
      }
      const app = { id: (L.permitSeq = (L.permitSeq || 0) + 1), kind: 'biz', by: p.id, type, name, inv: this.bizCost(type), land: Math.round(landPaid), jobs: Math.floor(JOBS[type] ? JOBS[type][0] : 2), m, st: 'pending', gx: spot.gx, gy: spot.gy };
      L.permits.unshift(app);
      if (L.permits.length > 80) L.permits.length = 80;
      this.addEv(p, `Applied to the government for a permit to build ${name} on their land`);
      this.addNews('permit', `${this.name(p)} asks permission to build ${name} on their own land. 📝`, [p.id]);
      Events.emit('permitNew', app);
      if (--slots <= 0) break;
    }
  },
  approve(app) {
    if (app.kind === 'road') return this.approveRoad(app);
    if (app.kind === 'expand') return this.approveExpand(app);
    if (app.kind === 'public') return Gov.approvePublic(app);
    const p = this.get(app.by);
    const d = BUILDINGS[app.type];
    if (!this.alive(p)) { app.st = 'expired'; return 'The applicant has passed away.'; }
    const free = (gx, gy) => { for (let y = gy; y < gy + d.h; y++) for (let x = gx; x < gx + d.w; x++) { if (!Land.usable(p, x, y)) return false; const o = Game.at(x, y); if (o && !Land.isObstacle(o)) return false; } return true; };
    let spot = app.gx != null && free(app.gx, app.gy) ? { gx: app.gx, gy: app.gy } : Land.findPlot(p, app.type, { ownOnly: true });
    if (!spot) {
      // their land was used for something else: buy another plot if they can
      const s2 = Land.findPlot(p, app.type, {});
      if (!s2) return 'No land beside a road for this project yet.';
      if (p.bal < s2.cost * 1.1 + app.inv) { app.st = 'expired'; return `${p.fn} no longer has land or money for it.`; }
      Land.buy(p, s2.gx, s2.gy, d.w, d.h, `Land for ${app.name}`);
      spot = s2;
    }
    const sp = this.get(p.spouse);
    const fee = this.permitFee(app.type);
    if (this.borrow && p.bal + (this.alive(sp) ? sp.bal * 0.5 : 0) < app.inv + fee) this.borrow(p, app.inv + fee - p.bal - (this.alive(sp) ? sp.bal * 0.5 : 0), app.name);
    const funds = p.bal + (this.alive(sp) ? sp.bal * 0.5 : 0);
    if (funds < app.inv + fee) { app.st = 'expired'; return `${p.fn} no longer has enough money (${tk(funds)} of ${tk(app.inv + fee)}).`; }
    let need = app.inv + fee;
    const fromP = Math.min(p.bal, need); p.bal -= fromP; need -= fromP;
    if (need > 0 && sp) sp.bal -= need;
    Gov.collect('permit', fee);
    for (let y = spot.gy; y < spot.gy + d.h; y++) for (let x = spot.gx; x < spot.gx + d.w; x++) { const o = Game.at(x, y); if (Land.isObstacle(o)) { Game.s.obstacles = Game.s.obstacles.filter(q => q !== o); Game.dirtyGrid = true; } }
    const b = Game.makeBuilding(app.type, spot.gx, spot.gy);
    b.owner = p.id; b.priv = true;
    b.ent = { name: app.name, invest: app.inv + (app.land || 0), founded: this.month(), value: app.inv + (app.land || 0), wm: +(0.9 + (100 - p.tr[1]) / 300).toFixed(2), crop: R.pick(Object.keys(CROPS).filter(c => CROPS[c].level <= Game.s.level)) };
    b.consM = this.month() + Math.max(2, Math.ceil((d.build || 20) / 30));
    b.cons = Date.now() + (b.consM - this.month()) * LIFE.MONTH_MS;
    delete b.rentAt;
    Game.s.buildings.push(b); Game.dirtyGrid = true;
    p.job = b.id;
    app.st = 'approved'; app.bid = b.id; app.decided = this.month();
    this.addEv(p, `The government approved the permit. Started building ${app.name}`);
    this.addLedger('permit', p.id, 'town', fee, `Permit fee: ${app.name}`);
    this.addLedger('construction', p.id, 'builders', app.inv, app.name);
    this.addNews('approved', `${app.name} got its permit. Construction has begun! 🏗️`, [p.id]);
    this.buildIndex();
    return null;
  },
});

(function patchLand() {
  // heirs inherit land; land of people without heirs returns to the state
  const baseDie = Life.die;
  Life.die = function (p) {
    const sp = this.get(p.spouse), spAlive = this.alive(sp);
    baseDie.call(this, p);
    const kids = p.kids.map(id => this.get(id)).filter(k => this.alive(k)).sort((a, b) => a.born - b.born);
    const heir = spAlive ? sp : kids[0] || null;
    const a = Land.arr(), sale = Land.sale();
    let n = 0;
    Game.rebuildGrid();
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== p.id) continue;
      // land under somebody else's house or business goes to that building's owner
      const o = Game.grid[i];
      if (o && o.owner && o.owner !== p.id && this.alive(this.get(o.owner))) { a[i] = o.owner; delete sale[i]; n++; continue; }
      a[i] = heir ? heir.id : 0; if (!heir) delete sale[i]; n++;
    }
    if (n) {
      Land.ver++;
      if (heir) this.addEv(heir, `Inherited ${n} tiles of land from ${this.name(p)}`);
    }
    delete p.plan;
  };
  // monthly: build planned houses, landlords
  Life.housing = function () {
    this.plans();
    const m = this.month();
    for (const b of Game.s.buildings) {
      if (!b.owner || b.cons === undefined || BUILDINGS[b.type].cat !== 'house' || !(b.consM ? m >= b.consM : Date.now() >= b.cons)) continue;
      delete b.cons; delete b.consM;
      const o = this.get(b.owner);
      if (b.rental) { if (this.alive(o)) this.addNews('house', `${this.name(o)} opened a ${BUILDINGS[b.type].name} with homes for rent. 🏘️`, [o.id]); }
      else if (this.alive(o)) {
        const fam = this.nuclear(o);
        this.moveFamily(fam, b);
        this.addNews('house', `The ${o.ln} family finished building their ${BUILDINGS[b.type].name}! 🏡`, fam.map(p => p.id));
      }
      Events.emit('citizenBuilt', b);
    }
    this.buildIndex();
    for (const b of Game.s.buildings) {
      if (!b.owner || b.rental || b.forSale || b.cons !== undefined || BUILDINGS[b.type].cat !== 'house' || this.residentsOf(b).length) continue;
      const o = this.get(b.owner);
      if (!this.alive(o) || o.home === b.id) continue;
      b.forSale = Math.round(b.value || this.buildCost(b.type));
      this.addNews('sale', `${this.name(o)} put a ${BUILDINGS[b.type].name} up for sale for ${tk(b.forSale)}. 🏷️`, [o.id]);
    }
    for (const p of this.living) {
      if (p.home) continue;
      const par = [this.get(p.mother), this.get(p.father), this.get(p.spouse)].find(x => this.alive(x) && x.home);
      if (par) p.home = par.home;
    }
    let budget = 40;
    for (const h of this.living) {
      if (budget <= 0) break;
      const isHead = (h.spouse && h.g === 'm') || (!h.spouse && this.ageM(h) >= 25 * 12 && !this.livesWithParents(h)) || (!h.spouse && !h.home && this.ageM(h) >= 216);
      if (!isHead) continue;
      if (h.spouse && !this.alive(this.get(h.spouse))) continue;
      if (!this.needsHome(h)) continue;
      budget--;
      this.seekHome(h);
    }
    this.landlords();
  };
  // private houses and businesses taken over by the state: the land goes with them
  const baseEnt = Life.enterprises;
  Life.enterprises = function () {
    const before = new Map(Game.s.buildings.filter(b => b.priv).map(b => [b.id, b.owner]));
    baseEnt.call(this);
    for (const b of Game.s.buildings) if (before.has(b.id) && !b.priv && !b.owner) Land.transfer(b, 0);
  };
  // developers: streets only on state land; new land belongs to the developer, plots for sale
  const baseFree = Life.freeTile;
  Life.freeTile = function (x, y) { return baseFree.call(this, x, y) && !Land.owner(x, y); };
  const baseExpand = Life.approveExpand;
  Life.approveExpand = function (app) {
    const err = baseExpand.call(this, app);
    if (err) return err;
    const p = this.get(app.by);
    const a = Land.arr(), sale = Land.sale();
    for (let y = app.cy * CHUNK; y < app.cy * CHUNK + CHUNK; y++) for (let x = app.cx * CHUNK; x < app.cx * CHUNK + CHUNK; x++) {
      const i = y * MAP + x, o = Game.at(x, y);
      if (o && o.type === 'road') { a[i] = 0; continue; }
      a[i] = p.id; sale[i] = Math.round(Land.statePrice(x, y) * 1.15);
    }
    Land.ver++;
    Land.events().unshift({ x: app.cx * CHUNK, y: app.cy * CHUNK, w: CHUNK, h: CHUNK, m: this.month(), by: p.id });
    return null;
  };
})();
