/* MRB World — land with a way in.
   When no plot beside a road is left, citizens look a little further: a plot
   up to 8 tiles from the nearest road, if a short road can be laid to it over
   free public land (or their own). They work out the cost of that road before
   buying, buy the plot, and then ask the government for a permit to build the
   connecting road with their own money. They only build once the road is there. */
'use strict';

const ACCESS_MAX = 8;

Object.assign(Land, {
  /** distance (in road tiles to lay) from every free tile to the nearest road, with the way back */
  accessMap(fam) {
    const key = Life.month() + ':' + Game.s.buildings.length + ':' + this.ver;
    if (!fam && this._am && this._amKey === key) return this._am;
    const N = MAP * MAP, dist = new Int16Array(N).fill(-1), prev = new Int32Array(N).fill(-1);
    const a = this.arr(), q = [];
    const LB = Game.landBox();
    for (const b of Game.s.buildings) if (b.type === 'road' || b.type === 'path') { const i = b.gy * MAP + b.gx; dist[i] = 0; prev[i] = i; q.push(i); }
    const passable = (x, y) => {
      if (x < LB.x0 || y < LB.y0 || x >= LB.x1 || y >= LB.y1 || !Game.isUnlocked(x, y) || Game.at(x, y)) return false;
      if (typeof Water !== 'undefined' && Water.has(x, y)) return false;
      const o = a[y * MAP + x];
      return o === 0 || (fam && fam.has(o));
    };
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], x = c % MAP, y = (c / MAP) | 0;
      if (dist[c] >= ACCESS_MAX) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, n = ny * MAP + nx;
        if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP || dist[n] !== -1 || !passable(nx, ny)) continue;
        dist[n] = dist[c] + 1; prev[n] = c; q.push(n);
      }
    }
    const out = { dist, prev };
    if (!fam) { this._am = out; this._amKey = key; }
    return out;
  },
  /** the road tiles to lay from a plot's edge to the nearest road, or null */
  linkFor(gx, gy, w, h, am) {
    let best = -1, bd = 1e9;
    const inPlot = (x, y) => x >= gx && x < gx + w && y >= gy && y < gy + h;
    for (let y = gy - 1; y <= gy + h; y++) for (let x = gx - 1; x <= gx + w; x++) {
      if (inPlot(x, y) || x < 0 || y < 0 || x >= MAP || y >= MAP) continue;
      if ((x < gx || x >= gx + w) && (y < gy || y >= gy + h)) continue;          // no corners
      const i = y * MAP + x, d = am.dist[i];
      if (d > 0 && d < bd) { bd = d; best = i; }
    }
    if (best < 0) return null;
    const tiles = [];
    for (let c = best; am.dist[c] > 0; c = am.prev[c]) {
      const x = c % MAP, y = (c / MAP) | 0;
      if (inPlot(x, y)) return null;
      tiles.push([x, y]);
    }
    return tiles.length ? tiles : null;
  },
  /** a plot one can reach with a short new road: {gx, gy, cost, link, roadCost} */
  findPlotWithAccess(p, type, opts = {}) {
    const d = BUILDINGS[type];
    if (!d) return null;
    const list = this.accessCache(d.w, d.h);
    if (!list.length) return null;
    const reserved = this.reservedTiles();
    const th = Game.townHall();
    const [cx, cy] = opts.near || [th ? th.gx + 1 : MAP / 2, th ? th.gy + 1 : MAP / 2];
    const cands = [];
    for (const c of list) {
      if (c.dead) continue;
      let ok = !c.link.some(([x, y]) => reserved.has(y * MAP + x));
      for (let y = c.gy; y < c.gy + d.h && ok; y++) for (let x = c.gx; x < c.gx + d.w; x++) { const i = y * MAP + x; if (reserved.has(i) || !Districts.allowed(type, i)) { ok = false; break; } }
      if (ok) cands.push([c, c.cost + c.link.length * ROAD_TILE_COST + Math.hypot(c.gx - cx, c.gy - cy) * 4 + Districts.score(type, c.gx, c.gy, d.w, d.h)]);
    }
    cands.sort((u, v) => u[1] - v[1]);
    const a = this.arr(), sale = this.sale();
    Game.rebuildGrid();
    for (const [c, score] of cands) {
      // still free, still on the market, and the way to the road still open?
      let ok = true;
      for (let y = c.gy; y < c.gy + d.h && ok; y++) for (let x = c.gx; x < c.gx + d.w; x++) { const i = y * MAP + x, o = Game.grid[i]; if ((o && !this.isObstacle(o)) || (a[i] && !sale[i])) { ok = false; break; } }
      if (ok) for (const [x, y] of c.link) { const o = Game.grid[y * MAP + x]; if (o && !this.isObstacle(o)) { ok = false; break; } }
      if (!ok) { c.dead = true; continue; }
      const roadCost = c.link.length * ROAD_TILE_COST;
      return { gx: c.gx, gy: c.gy, cost: c.cost + roadCost, landCost: c.cost, roadCost, link: c.link, score, own: false };
    }
    return null;
  },
  /** plots a short new road can reach, found once a month */
  accessCache(w, h) {
    const key = `${Life.month()}|${Game.s.buildings.length}|${Game.s.obstacles.length}|${Game.s.expansions}`;
    this._ac = this._ac || {};
    const k2 = w + 'x' + h, cached = this._ac[k2];
    if (cached && cached.key === key) return cached.list;
    const a = this.arr(), sale = this.sale(), am = this.accessMap(null), LB = Game.landBox(), list = [];
    Game.rebuildGrid();
    const g = Game.grid, lp = Life.landPrice();
    for (let gy = LB.y0; gy <= LB.y1 - h; gy++) for (let gx = LB.x0; gx <= LB.x1 - w; gx++) {
      let cost = 0, ok = true;
      for (let y = gy; y < gy + h && ok; y++) for (let x = gx; x < gx + w; x++) {
        const i = y * MAP + x;
        if (!Game.isUnlocked(x, y) || (typeof Water !== 'undefined' && Water.has(x, y))) { ok = false; break; }
        const o = g[i];
        if (o) { if (this.isObstacle(o)) cost += OBSTACLES[o.type].cost * 0.5; else { ok = false; break; } }
        const ow = a[i];
        if (!ow) cost += this.statePrice(x, y, lp);
        else if (sale[i]) cost += sale[i];
        else { ok = false; break; }
      }
      if (!ok) continue;
      // quick filter: some edge tile must be close to a road
      let near = false;
      for (let x = gx; x < gx + w && !near; x++) for (const y of [gy - 1, gy + h]) { if (y >= 0 && y < MAP && am.dist[y * MAP + x] > 0) { near = true; break; } }
      for (let y = gy; y < gy + h && !near; y++) for (const x of [gx - 1, gx + w]) { if (x >= 0 && x < MAP && am.dist[y * MAP + x] > 0) { near = true; break; } }
      if (!near) continue;
      const link = this.linkFor(gx, gy, w, h, am);
      if (link) list.push({ gx, gy, cost, link });
    }
    this._ac[k2] = { key, list };
    return list;
  },
  hasRoad(gx, gy, w, h) {
    const isR = (x, y) => { const o = Game.at(x, y); return !!o && (o.type === 'road' || o.type === 'path'); };
    for (let x = gx; x < gx + w; x++) if (isR(x, gy - 1) || isR(x, gy + h)) return true;
    for (let y = gy; y < gy + h; y++) if (isR(gx - 1, y) || isR(gx + w, y)) return true;
    return false;
  },
});

Object.assign(Life, {
  /** after buying a plot without a road: ask for a permit to build the connecting road */
  askForAccess(p, gx, gy, w, h, link) {
    const L = this.L;
    if (L.permits.some(a => a.st === 'pending' && a.kind === 'road' && a.forPlot && a.forPlot[0] === gx && a.forPlot[1] === gy)) return;
    const cost = link.length * ROAD_TILE_COST;
    const name = `${p.ln} Lane`;
    this.file(p, { kind: 'road', type: 'road', name, inv: cost, jobs: 0, tiles: link, gx: link[0][0], gy: link[0][1], forPlot: [gx, gy, w, h] },
      `bought a plot with no road and asks to build ${name} (${link.length} road tiles, ${tk(cost)} of their own money) to reach it`);
  },
  waitingForRoad(p) {
    const ids = new Set([p.id, p.spouse].filter(Boolean));
    return this.L.permits.some(a => a.st === 'pending' && a.kind === 'road' && a.forPlot && ids.has(a.by));
  },
});

(function wireAccess() {
  // citizens: if nothing beside a road is left, look for a plot a short new road can reach
  const baseFind = Land.findPlot;
  Land.findPlot = function (p, type, opts = {}) {
    const r = baseFind.call(this, p, type, opts);
    if (r || !p || opts.ownOnly || opts.stateOnly || opts.noAccess || !BUILDINGS[type]) return r;
    const a = this.findPlotWithAccess(p, type, opts);
    if (a) this._access = { pid: p.id, gx: a.gx, gy: a.gy, link: a.link, m: Life.month() };
    return a;
  };
  // the purchase of such a plot comes with a road permit
  const baseBuy = Land.buy;
  Land.buy = function (buyer, gx, gy, w, h, note) {
    const paid = baseBuy.call(this, buyer, gx, gy, w, h, note);
    const ac = this._access;
    if (buyer && ac && ac.pid === buyer.id && ac.gx === gx && ac.gy === gy) {
      this._access = null;
      if (!this.hasRoad(gx, gy, w, h)) {
        Life.askForAccess(buyer, gx, gy, w, h, ac.link);
        Life.addEv(buyer, `Bought a plot ${ac.link.length} tiles from the road; planned a road to reach it`);
      }
    }
    return paid;
  };
  // building waits until the road is there
  const basePlans = Life.plans;
  Life.plans = function () {
    const m = this.month();
    for (const h of this.living) {
      const pl = h.plan;
      if (!pl || m < pl.m || !BUILDINGS[pl.type]) continue;
      const d = BUILDINGS[pl.type];
      if (!Land.hasRoad(pl.gx, pl.gy, d.w, d.h) && this.waitingForRoad(h)) pl.m = m + 1;
    }
    return basePlans.call(this);
  };
  // a business on a plot that still needs its road: the road is built first, with the same money
  const baseApprove = Life.approve;
  Life.approve = function (app) {
    if ((app.kind || 'biz') === 'biz' && app.gx != null) {
      const road = this.L.permits.find(r => r.st === 'pending' && r.kind === 'road' && r.forPlot && r.by === app.by && r.forPlot[0] === app.gx && r.forPlot[1] === app.gy);
      if (road) { const err = this.approveRoad(road); if (err) { road.why = err; if (road.st === 'pending') road.st = 'expired'; road.decided = this.month(); } }
    }
    return baseApprove.call(this, app);
  };
  // a one-tile road to a plot is fine too
  const baseRoad = Life.approveRoad;
  Life.approveRoad = function (app) {
    if (!app.forPlot) return baseRoad.call(this, app);
    const tiles = app.tiles.filter(([x, y]) => this.freeTile(x, y));
    if (tiles.length === 1 && app.tiles.length === 1) {
      const keep = app.tiles; app.tiles = [tiles[0], tiles[0]];
      try {
        const p = this.get(app.by);
        if (!this.alive(p)) { app.st = 'expired'; return 'The applicant has passed away.'; }
        const cost = ROAD_TILE_COST;
        if (p.bal < cost) { app.st = 'expired'; return `${p.fn} no longer has enough money.`; }
        p.bal -= cost;
        const r = Game.makeBuilding('road', tiles[0][0], tiles[0][1]); r.builtBy = p.id; Game.s.buildings.push(r);
        Game.dirtyGrid = true;
        app.st = 'approved'; app.decided = this.month();
        this.addEv(p, `Built ${app.name} (1 tile) for ${tk(cost)}`);
        this.addLedger('construction', p.id, 'builders', cost, app.name);
        this.addNews('approved', `${app.name} is open! Paid for by ${this.name(p)}. 🛣️`, [p.id]);
        this.buildIndex();
        return null;
      } finally { app.tiles = keep; }
    }
    return baseRoad.call(this, app);
  };
})();
