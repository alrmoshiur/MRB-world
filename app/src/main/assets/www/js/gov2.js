/* MRB World — the government's own books, land and enterprises.
   • Every taka in or out of the treasury is booked by kind (and sub-kind: VAT by
     what was bought, salaries by department) for this month, last month, this
     year and last year, plus a log of the government's own transactions.
   • Government land: the state can reserve public land or buy land from citizens.
     Government land (owner −1) is never sold or built on privately; every state
     building stands on it.
   • The state can build any business with its own money; its sales go to the
     treasury. It can also take over a citizen's permit and build it itself. */
'use strict';

const GOV_LAND = -1;
Object.assign(GOV_LABEL, {
  repaid: 'Loan repayments', loans: 'Loans given by the state bank', landBuy: 'Land bought by the government',
  enterprise: 'Sales of state enterprises', rent: 'Rent (state homes & leased land)', loanInt: 'Interest on state bank loans',
});
const INCOME_GROUPS = [
  ['🧾 Taxes', ['income', 'vat', 'business', 'property', 'land', 'stamp', 'duty', 'permit', 'estate']],
  ['🏛️ Other income', ['enterprise', 'landSale', 'rent', 'loanInt', 'repaid']],
];
const SPEND_GROUPS = [
  ['👷 Running the state', ['salaries', 'inputs', 'upkeep']],
  ['🤝 Welfare', ['poor', 'pension', 'child', 'aid']],
  ['🏗️ Investment', ['construction', 'landBuy', 'loans']],
];

Object.assign(Gov, {
  book() {
    const g = this.g;
    if (!g.mo) g.mo = { in: {}, out: {}, sub: {} };
    if (!g.y.sub) g.y.sub = {};
    return g;
  },
  /** book an amount that already moved (or moves now) */
  record(dir, kind, amt, sub) {
    if (!(amt > 0)) return;
    const g = this.book();
    for (const b of [g.y, g.mo]) {
      b[dir][kind] = (b[dir][kind] || 0) + amt;
      if (sub) { const k = dir + ':' + kind; b.sub = b.sub || {}; const o = b.sub[k] = b.sub[k] || {}; o[sub] = (o[sub] || 0) + amt; }
    }
  },
  collect(kind, amt, sub) {
    if (!(amt > 0)) return 0;
    Game.s.coins += amt;
    this.record('in', kind, amt, sub);
    if (TAX_KINDS.includes(kind)) this.monthTax += amt;
    return amt;
  },
  spend(kind, amt, partial = true, sub) {
    if (!(amt > 0)) return 0;
    const have = Math.max(0, Game.s.coins);
    const paid = partial ? Math.min(have, amt) : have >= amt ? amt : 0;
    Game.s.coins -= paid;
    this.record('out', kind, paid, sub);
    return paid;
  },
  dept(type) {
    if (type === 'townhall') return 'Administration';
    if (['school', 'university', 'library'].includes(type)) return 'Education';
    if (type === 'hospital') return 'Health';
    if (type === 'police' || type === 'firehouse') return 'Police & fire';
    if (type === 'field') return 'State farms';
    if (['cinema', 'museum', 'stadium'].includes(type)) return 'Culture & sport';
    if (type === 'barn' || type === 'orders') return 'Storage & trade';
    return 'State enterprises';
  },
  log(icon, text, amt, dir) {
    const g = this.g;
    g.log = g.log || [];
    g.log.unshift({ m: Life.month(), i: icon, t: text, a: Math.round((amt || 0) * 100) / 100, d: dir || '' });
    if (g.log.length > 80) g.log.length = 80;
  },
  rollMonth() {
    const g = this.book();
    g.lastMo = g.mo;
    g.mo = { in: {}, out: {}, sub: {} };
    g.months = g.months || [];
    g.months.push({ m: Life.month(), in: Math.round(this.sum(g.lastMo.in) * 100) / 100, out: Math.round(this.sum(g.lastMo.out) * 100) / 100 });
    if (g.months.length > 36) g.months.shift();
  },

  /* ---------- government land ---------- */
  govTiles() { let n = 0; const a = Land.arr(); for (let i = 0; i < a.length; i++) if (a[i] === GOV_LAND) n++; return n; },
  claim(gx, gy, w, h) {
    const a = Land.arr(), sale = Land.sale();
    for (let y = gy; y < gy + h; y++) for (let x = gx; x < gx + w; x++) { const i = y * MAP + x; if (a[i] <= 0) { a[i] = GOV_LAND; delete sale[i]; } }
    Land.ver++;
  },
  /** what the state pays for one tile: unused public land is free; a citizen's land at the asking price or with compensation */
  tileCost(x, y) {
    const o = Land.owner(x, y);
    if (o === GOV_LAND || o === 0) return 0;
    const s = Land.sale()[y * MAP + x];
    return s || Math.round(Land.statePrice(x, y) * 1.5);
  },
  /** reserve (public land) or buy (citizen land) one tile for the government */
  acquire(x, y) {
    if (!Game.isUnlocked(x, y)) return 'locked';
    const o = Land.owner(x, y);
    if (o === GOV_LAND) return 'already';
    const ob = Game.at(x, y);
    if (ob && !Land.isObstacle(ob)) return ob.type === 'road' ? 'road' : 'built';
    const cost = this.tileCost(x, y);
    if (cost) {
      if (Game.s.coins < cost) return 'money';
      this.spend('landBuy', cost, false, 'From citizens');
      const p = Life.get(o);
      if (Life.alive(p)) { p.bal += cost; p.incY += cost; Life.addEv(p, `Sold land to the government for ${tk(cost)}${Land.sale()[y * MAP + x] ? '' : ' (compulsory purchase with compensation)'}`); }
      Life.addLedger('land', 'town', o, cost, `Government bought land (${x}, ${y})`);
    }
    const a = Land.arr(); a[y * MAP + x] = GOV_LAND; delete Land.sale()[y * MAP + x]; Land.ver++;
    if (Game.s.lease) delete Game.s.lease[y * MAP + x];
    this.log('🗺️', cost ? `Bought land at (${x}, ${y}) from ${Life.name(Life.get(o))}` : `Reserved public land at (${x}, ${y})`, cost, cost ? 'out' : '');
    return cost ? 'bought' : 'reserved';
  },
  release(x, y) {
    if (Land.owner(x, y) !== GOV_LAND || Game.at(x, y)) return false;
    Land.arr()[y * MAP + x] = 0; Land.ver++;
    return true;
  },
  /** a plot for a state building: government land first, then public land, then land citizens are selling */
  plotFor(type) { return Land.findPlot(null, type, { stateOnly: true }) || Land.findPlot(null, type, {}) || Land.findPlot(null, type, { compulsory: true }); },

  /* ---------- the state builds with its own money ---------- */
  buildCost(type) {
    const d = BUILDINGS[type];
    if (d.cat === 'house') return Life.buildCost(type);
    if (d.cat === 'road' || d.cat === 'decor' || type === 'field') return d.cost;
    return Life.bizCost(type);
  },
  buildAt(type, gx, gy, why) {
    const d = BUILDINGS[type];
    this.claim(gx, gy, d.w, d.h);
    for (let y = gy; y < gy + d.h; y++) for (let x = gx; x < gx + d.w; x++) { const o = Game.at(x, y); if (Land.isObstacle(o)) { Game.s.obstacles = Game.s.obstacles.filter(q => q !== o); Game.dirtyGrid = true; } }
    const b = Game.makeBuilding(type, gx, gy);
    const months = Math.max(2, Math.ceil((d.build || 20) / 30));
    if (d.build) { b.consM = Life.month() + months; b.cons = Date.now() + months * LIFE.MONTH_MS; }
    b.pub = true; delete b.rentAt;
    Game.s.buildings.push(b); Game.dirtyGrid = true;
    Life.buildIndex();
    this.log('🏗️', `${why || 'Built'}: state ${d.name}`, this.buildCost(type), 'out');
    return b;
  },
  /** the state takes over a citizen's permit and builds the project with treasury money */
  buildForPermit(app) {
    const kind = app.kind || 'biz';
    const p = Life.get(app.by);
    if (kind === 'road') {
      const tiles = (app.tiles || []).filter(([x, y]) => Life.freeTile(x, y));
      const cost = tiles.length * ROAD_TILE_COST;
      if (!tiles.length) return 'That land has been built on in the meantime.';
      if (Game.s.coins < cost) return `The treasury needs ${tk(cost)}.`;
      this.spend('construction', cost, false, 'Roads');
      for (const [x, y] of tiles) Game.s.buildings.push(Game.makeBuilding('road', x, y));
      Game.dirtyGrid = true; Market.construction(cost);
      this.log('🛣️', `Built ${app.name.replace(/^.* Street$/, 'a new street')} with state money`, cost, 'out');
    } else if (kind === 'expand') {
      if (!Game.chunkBuyable(app.cx, app.cy)) return 'That land is no longer available.';
      const price = Game.expandCost().coins, cost = price + CHUNK * ROAD_TILE_COST;
      if (Game.s.coins < cost) return `The treasury needs ${tk(cost)}.`;
      this.spend('landBuy', price, false, 'New land (forest)');
      Game.s.chunks[app.cy * CHUNKS + app.cx] = true; Game.s.expansions++; Game.dirtyGrid = true;
      const x0 = app.cx * CHUNK, y0 = app.cy * CHUNK, mid = Math.floor(CHUNK / 2);
      const horiz = Game.chunkUnlocked(app.cx - 1, app.cy) || Game.chunkUnlocked(app.cx + 1, app.cy);
      const street = []; for (let i = 0; i < CHUNK; i++) street.push(horiz ? [x0 + i, y0 + mid] : [x0 + mid, y0 + i]);
      let built = 0;
      for (const [x, y] of street.concat(Life.linkToRoad(street))) if (Life.freeTile(x, y)) { Game.s.buildings.push(Game.makeBuilding('road', x, y)); built++; Game.dirtyGrid = true; }
      this.spend('construction', built * ROAD_TILE_COST, true, 'Roads');
      Market.construction(built * ROAD_TILE_COST);
      Events.emit('expanded', { cx: app.cx, cy: app.cy });
      this.log('🌳', 'Opened new public land with state money (citizens can buy plots there)', cost, 'out');
    } else if (kind === 'public') {
      return this.approvePublic(app);
    } else {
      const d = BUILDINGS[app.type];
      const spot = this.plotFor(app.type);
      if (!spot) return 'No government or public land beside a road for it. Buy land for the government first.';
      const cost = this.buildCost(app.type);
      if (Game.s.coins < cost + spot.cost) return `The treasury needs ${tk(cost + spot.cost)} (it has ${tk(Game.s.coins)}).`;
      if (spot.cost) Land.buy(null, spot.gx, spot.gy, d.w, d.h, `Land for the state ${d.name.toLowerCase()}`);
      this.spend('construction', cost, false, 'State enterprises');
      Market.construction(cost);
      const b = this.buildAt(app.type, spot.gx, spot.gy, 'Took over a permit');
      app.bid = b.id;
      if (Life.alive(p)) Life.addEv(p, `The government decided to build the ${d.name.toLowerCase()} itself, with state money. ${p.fn} keeps the land.`);
    }
    app.st = 'state'; app.decided = Life.month();
    Life.addNews('approved', `The government will build ${app.name.replace(/^\S+ /, 'the ')} with state money. 🏛️`, p ? [p.id] : []);
    Life.buildIndex();
    return null;
  },
  stateBuildCost(app) {
    const kind = app.kind || 'biz';
    if (kind === 'road') return (app.tiles || []).length * ROAD_TILE_COST;
    if (kind === 'expand') return Game.expandCost().coins + CHUNK * ROAD_TILE_COST;
    if (kind === 'public') return this.publicCost(app.type);
    return this.buildCost(app.type);
  },
});

/* ---------- wiring ---------- */
(function wireGov2() {
  // land: the government is a buyer (owner −1); state buildings stand on government land
  const baseFind = Land.findPlot;
  Land.findPlot = function (p, type, opts = {}) {
    if (p) return baseFind.call(this, p, type, opts);
    // the state: its own land costs nothing, public land is free to take, citizens' land only if for sale
    const d = BUILDINGS[type];
    const a = this.arr(), sale = this.sale();
    const th = Game.townHall();
    const [cx, cy] = opts.near || [th ? th.gx + 1 : 24, th ? th.gy + 1 : 24];
    let best = null;
    const LB = Game.landBox();
    for (let gy = LB.y0; gy <= LB.y1 - d.h; gy++) for (let gx = LB.x0; gx <= LB.x1 - d.w; gx++) {
      let cost = 0, own = 0, ok = true;
      for (let y = gy; y < gy + d.h && ok; y++) for (let x = gx; x < gx + d.w; x++) {
        if (!Game.isUnlocked(x, y)) { ok = false; break; }
        const o = Game.at(x, y);
        if (o && !this.isObstacle(o)) { ok = false; break; }
        const i = y * MAP + x, ow = a[i];
        if (ow === GOV_LAND) { own++; continue; }
        if (ow === 0) continue;
        if (opts.stateOnly || (!sale[i] && !opts.compulsory)) { ok = false; break; }
        cost += sale[i] || Math.round(this.statePrice(x, y) * 1.5);
      }
      if (!ok) continue;
      let road = false;
      const isR = (x, y) => { const o = Game.at(x, y); return !!o && (o.type === 'road' || o.type === 'path'); };
      for (let x = gx; x < gx + d.w && !road; x++) if (isR(x, gy - 1) || isR(x, gy + d.h)) road = true;
      for (let y = gy; y < gy + d.h && !road; y++) if (isR(gx - 1, y) || isR(gx + d.w, y)) road = true;
      if (!road) continue;
      const score = cost + Math.hypot(gx - cx, gy - cy) * 4 - own * 300;
      if (!best || score < best.score) best = { gx, gy, cost, own: own === d.w * d.h, score };
    }
    return best;
  };
  const baseBuy = Land.buy;
  Land.buy = function (buyer, gx, gy, w, h, note) {
    if (buyer) return baseBuy.call(this, buyer, gx, gy, w, h, note);
    // the government buys: citizens' tiles at their asking price, public tiles are simply claimed
    let total = 0;
    for (let y = gy; y < gy + h; y++) for (let x = gx; x < gx + w; x++) {
      const o = this.owner(x, y);
      if (o > 0) { const c = Gov.tileCost(x, y); if (Gov.spend('landBuy', c, false, 'From citizens') < c) continue; total += c; const p = Life.get(o); if (Life.alive(p)) { p.bal += c; p.incY += c; Life.addEv(p, `Sold land to the government for ${tk(c)}`); } Life.addLedger('land', 'town', o, c, note || 'Land for the state'); this.arr()[y * MAP + x] = GOV_LAND; delete this.sale()[y * MAP + x]; }
      const ob = Game.at(x, y); if (this.isObstacle(ob)) { Game.s.obstacles = Game.s.obstacles.filter(q => q !== ob); Game.dirtyGrid = true; }
    }
    Gov.claim(gx, gy, w, h);
    if (total) Gov.log('🗺️', note || 'Bought land', total, 'out');
    return total;
  };
  // land leases may also use government land until the state builds there
  Lease.get = (function (base) {
    return function (p) {
      const keep = Land.owner;
      Land.owner = function (x, y) { const o = keep.call(this, x, y); return o === GOV_LAND ? 0 : o; };
      try { return base.call(this, p); } finally { Land.owner = keep; }
    };
  })(Lease.get);
  Lease.clean = function () {
    const l = this.map();
    for (const k in l) {
      const p = Life.get(l[k]), x = k % MAP, y = Math.floor(k / MAP);
      if (!Life.alive(p) || p.job !== 'self' || p.self !== 'farmer' || Land.owner(x, y) > 0 || Game.at(x, y)) delete l[k];
    }
  };
  // older saves: state buildings stand on government land
  const baseArr = Land.arr;
  Land.arr = function () {
    const a = baseArr.call(this);
    if (!Game.s.landV2) {
      Game.s.landV2 = true;
      for (const b of Game.s.buildings) {
        if (b.owner || b.type === 'road' || b.type === 'path') continue;
        const d = BUILDINGS[b.type];
        for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const i = (b.gy + y) * MAP + b.gx + x; if (!a[i]) a[i] = GOV_LAND; }
      }
      this.ver++;
    }
    return a;
  };
  // public works approved by the government stand on government land
  const basePub = Gov.approvePublic;
  Gov.approvePublic = function (app) {
    const err = basePub.call(this, app);
    if (!err) { const b = Game.s.buildings.find(x => x.id === app.bid); if (b) { const d = BUILDINGS[b.type]; this.claim(b.gx, b.gy, d.w, d.h); this.log('🏫', `Public ${d.name.toLowerCase()} (asked for by citizens)`, this.publicCost(app.type), 'out'); } }
    return err;
  };
  // a bankrupt private business: its land goes back to public land (not to the government)
  // the shop: the state pays the same building costs as citizens
  Game.priceOf = function (type) { return Gov.buildCost(type); };
  const baseMonthly = Gov.monthly;
  Gov.monthly = function () { baseMonthly.call(this); this.rollMonth(); };
  // state enterprises: monthly sales & wages for the panels
  const baseCredit = Market.creditB;
  const basePE = Gov.publicEnterprises;
  Gov.publicEnterprises = function () {
    for (const b of Game.s.buildings) if (!b.priv && !b.owner) { b.lastRev = b.revMo || 0; b.revMo = 0; b.lastWage = (b.wy || 0) - (b.wyMark || 0); b.wyMark = b.wy || 0; }
    const f = this.g.farm = this.g.farm || {}; f.lastRev = (f.revY || 0) - (f.revMark || 0); f.revMark = f.revY || 0;
    basePE.call(this);
    for (const b of Game.s.buildings) if (Life.month() % 12 === 0) b.wyMark = 0;
    if (Life.month() % 12 === 0) f.revMark = 0;
  };
  // the farm's sales are booked as state enterprise income with a sub-kind
  const baseCreditP = Market.credit;
  Market.credit = function (pr, v) {
    if (pr.key === 'farm' && v > 0) { Gov.collect('enterprise', v, 'State farms'); const f = Gov.g.farm = Gov.g.farm || {}; f.revY = (f.revY || 0) + v; return; }
    return baseCreditP.call(this, pr, v);
  };
  Market.creditB = (function (base) {
    return function (b, v) {
      if (b && !b.priv && v > 0) { Gov.collect('enterprise', v, BUILDINGS[b.type].name); b.grevY = (b.grevY || 0) + v; b.revMo = (b.revMo || 0) + v; return; }
      return base.call(this, b, v);
    };
  })(baseCredit);
})();
