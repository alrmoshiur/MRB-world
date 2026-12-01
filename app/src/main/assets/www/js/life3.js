/* MRB World — citizens develop the town themselves: developers pay from their own
   bank balance to expand the island and lay new streets, then sell the plots to
   families. Everything needs the Mayor's permit (auto-approved after 30 minutes). */
'use strict';

const ROAD_TILE_COST = 45;

Object.assign(Life, {
  /* who owns the land under a tile (developers own the land they opened up) */
  landOwner(gx, gy) {
    const o = Game.s.landOwners;
    if (!o) return null;
    const id = o[Math.floor(gy / CHUNK) * CHUNKS + Math.floor(gx / CHUNK)];
    const p = this.get(id);
    return this.alive(p) ? p : null;
  },
  /** land money goes to the developer who owns the land, otherwise to the town */
  payLand(buyer, amount, gx, gy, note) {
    const owner = this.landOwner(gx, gy);
    if (owner && owner !== buyer && (!buyer || owner.id !== buyer.spouse)) {
      owner.bal += amount;
      owner.incY = (owner.incY || 0) + amount; owner.earned += amount;
      this.addEv(owner, `Sold a plot for ${Math.round(amount)} coins`);
      this.addLedger('land', buyer ? buyer.id : 'town', owner.id, amount, note || 'Plot');
    } else {
      Game.addCoins(amount);
      this.L.stats.landSold += amount;
      this.addLedger('land', buyer ? buyer.id : 'town', 'town', amount, note || 'Plot');
    }
  },

  /* ---------- finding development opportunities ---------- */
  freeTile(x, y) { return x >= 0 && y >= 0 && x < MAP && y < MAP && Game.isUnlocked(x, y) && !Game.at(x, y); },
  roadOpportunity() {
    let best = null;
    for (const b of Game.s.buildings) {
      if (b.type !== 'road') continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const tiles = [];
        let x = b.gx + dx, y = b.gy + dy;
        while (tiles.length < 10 && this.freeTile(x, y)) { tiles.push([x, y]); x += dx; y += dy; }
        if (tiles.length < 4) continue;
        // value = free land on both sides of the new street (future plots)
        let side = 0;
        for (const [tx, ty] of tiles) for (const s of [1, 2]) {
          if (this.freeTile(tx + dy * s, ty + dx * s)) side++;
          if (this.freeTile(tx - dy * s, ty - dx * s)) side++;
        }
        if (side < tiles.length * 2) continue;
        if (!best || side > best.side) best = { tiles, side };
      }
    }
    return best;
  },
  buyableChunks() {
    const out = [];
    for (let cy = 0; cy < CHUNKS; cy++) for (let cx = 0; cx < CHUNKS; cx++) if (Game.chunkBuyable(cx, cy)) out.push([cx, cy]);
    return out;
  },
  developers(minBal) {
    return this.living.filter(p => this.ageM(p) >= 25 * 12 && this.ageM(p) < 70 * 12 && p.tr && p.tr[0] >= 50 && p.bal >= minBal)
      .sort((a, b) => b.bal - a.bal);
  },

  devApplications() {
    const L = this.L;
    const m = this.month();
    if (L.permits.some(a => a.st === 'pending' && (a.kind === 'road' || a.kind === 'expand'))) return;
    if (m - (L.lastDev || -99) < 8) return;
    const needLand = L.noLand != null && m - L.noLand < 8;
    if (!needLand && R.rnd() > 0.06) return;
    // 1) a new street through land that already belongs to the town
    const opp = this.roadOpportunity();
    if (opp && (needLand || R.rnd() < 0.6)) {
      const cost = opp.tiles.length * ROAD_TILE_COST;
      const dev = this.developers(cost * 1.4)[0];
      if (dev) {
        const name = `${dev.ln} Street`;
        this.file(dev, { kind: 'road', type: 'road', name, inv: cost, jobs: 0, tiles: opp.tiles, gx: opp.tiles[0][0], gy: opp.tiles[0][1] },
          `wants to build ${name} (${opp.tiles.length} road tiles) with private money`);
        return;
      }
    }
    // 2) open up new land: buy a forest plot next to town and lay a road through it
    const chunks = this.buyableChunks();
    if (!chunks.length) return;
    const th = Game.townHall();
    chunks.sort((a, b) => Math.hypot(a[0] * CHUNK - (th ? th.gx : 24), a[1] * CHUNK - (th ? th.gy : 24)) - Math.hypot(b[0] * CHUNK - (th ? th.gx : 24), b[1] * CHUNK - (th ? th.gy : 24)));
    const [cx, cy] = chunks[0];
    const cost = Game.expandCost().coins + CHUNK * ROAD_TILE_COST;
    const dev = this.developers(cost * 1.25)[0];
    if (!dev) return;
    const name = `${dev.ln} Estate`;
    this.file(dev, { kind: 'expand', type: 'expand', name, inv: cost, jobs: 0, cx, cy, gx: cx * CHUNK, gy: cy * CHUNK },
      `wants to buy forest land next to town and develop ${name}`);
  },
  file(p, app, what) {
    const L = this.L;
    app.id = (L.permitSeq = (L.permitSeq || 0) + 1);
    app.by = p.id; app.m = this.month(); app.st = 'pending';
    L.permits.unshift(app);
    if (L.permits.length > 80) L.permits.length = 80;
    L.lastDev = this.month();
    this.addEv(p, `Applied for a permit: ${app.name}`);
    this.addNews('permit', `${this.name(p)} ${what}. 📝`, [p.id]);
    Events.emit('permitNew', app);
  },

  /* ---------- carrying out approved developments ---------- */
  approveRoad(app) {
    const p = this.get(app.by);
    if (!this.alive(p)) { app.st = 'expired'; return 'The applicant has passed away.'; }
    const tiles = app.tiles.filter(([x, y]) => this.freeTile(x, y));
    if (tiles.length < 2) { app.st = 'expired'; return 'That land has been built on in the meantime.'; }
    const cost = tiles.length * ROAD_TILE_COST;
    if (p.bal < cost) { app.st = 'expired'; return `${p.fn} no longer has enough money.`; }
    p.bal -= cost;
    for (const [x, y] of tiles) { const r = Game.makeBuilding('road', x, y); r.builtBy = p.id; Game.s.buildings.push(r); }
    Game.dirtyGrid = true;
    app.st = 'approved'; app.decided = this.month();
    this.addEv(p, `Built ${app.name} (${tiles.length} tiles) for ${cost} coins`);
    this.addLedger('construction', p.id, 'builders', cost, app.name);
    this.addNews('approved', `${app.name} is open! Paid for by ${this.name(p)}. 🛣️`, [p.id]);
    this.buildIndex();
    return null;
  },
  approveExpand(app) {
    const p = this.get(app.by);
    if (!this.alive(p)) { app.st = 'expired'; return 'The applicant has passed away.'; }
    if (!Game.chunkBuyable(app.cx, app.cy)) { app.st = 'expired'; return 'That land is no longer available.'; }
    const price = Game.expandCost().coins;
    if (p.bal < price + CHUNK * ROAD_TILE_COST * 0.5) { app.st = 'expired'; return `${p.fn} no longer has enough money.`; }
    const s = Game.s;
    const idx = app.cy * CHUNKS + app.cx;
    p.bal -= price;
    Game.addCoins(price);
    s.chunks[idx] = true;
    s.expansions++;
    s.landOwners = s.landOwners || {};
    s.landOwners[idx] = p.id;
    Game.dirtyGrid = true;
    // lay a street through the middle of the new land, connected to the nearest road
    const x0 = app.cx * CHUNK, y0 = app.cy * CHUNK, mid = Math.floor(CHUNK / 2);
    const horiz = Game.chunkUnlocked(app.cx - 1, app.cy) || Game.chunkUnlocked(app.cx + 1, app.cy);
    const street = [];
    for (let i = 0; i < CHUNK; i++) street.push(horiz ? [x0 + i, y0 + mid] : [x0 + mid, y0 + i]);
    const link = this.linkToRoad(street);
    let built = 0;
    for (const [x, y] of street.concat(link)) {
      if (!this.freeTile(x, y) || p.bal < ROAD_TILE_COST) continue;
      p.bal -= ROAD_TILE_COST; built++;
      const r = Game.makeBuilding('road', x, y); r.builtBy = p.id; Game.s.buildings.push(r);
      Game.dirtyGrid = true;
    }
    app.st = 'approved'; app.decided = this.month();
    this.addEv(p, `Bought new land (${app.name}) for ${price} coins and built ${built} road tiles`);
    this.addLedger('land', p.id, 'town', price, `${app.name}: new land`);
    this.addLedger('construction', p.id, 'builders', built * ROAD_TILE_COST, `${app.name}: streets`);
    this.addNews('approved', `${this.name(p)} opened up new land: ${app.name}! Families can now buy plots there. 🌳➡️🏘️`, [p.id]);
    Events.emit('expanded', { cx: app.cx, cy: app.cy });
    this.buildIndex();
    return null;
  },
  linkToRoad(street) {
    // shortest path over free unlocked land from the new street to an existing road
    const isRoad = (x, y) => { const o = Game.at(x, y); return o && o.type === 'road'; };
    const N = MAP * MAP, prev = new Int32Array(N).fill(-1), q = [];
    for (const [x, y] of street) { const i = y * MAP + x; prev[i] = i; q.push(i); }
    for (let qi = 0; qi < q.length && qi < 4000; qi++) {
      const c = q[qi], x = c % MAP, y = (c / MAP) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue;
        const n = ny * MAP + nx;
        if (prev[n] !== -1) continue;
        if (isRoad(nx, ny)) {
          const out = [];
          for (let k = c; prev[k] !== k; k = prev[k]) out.push([k % MAP, (k / MAP) | 0]);
          return out.length <= 14 ? out : [];
        }
        if (!this.freeTile(nx, ny)) continue;
        prev[n] = c; q.push(n);
      }
    }
    return [];
  },
});

(function patchApprove() {
  const base = Life.approve;
  Life.approve = function (app) {
    if (app.kind === 'road') return this.approveRoad(app);
    if (app.kind === 'expand') return this.approveExpand(app);
    // no plot beside a road? the entrepreneur pays for an access street first
    if (app.gx == null || !Game.canPlace(app.type, app.gx, app.gy)) {
      if (!this.findPlot(app.type, true)) {
        const p = this.get(app.by), opp = this.roadOpportunity();
        if (this.alive(p) && opp) {
          const tiles = opp.tiles.slice(0, 6), cost = tiles.length * ROAD_TILE_COST;
          if (p.bal >= app.inv + cost) {
            p.bal -= cost;
            for (const [x, y] of tiles) { const r = Game.makeBuilding('road', x, y); r.builtBy = p.id; Game.s.buildings.push(r); }
            Game.dirtyGrid = true;
            this.addEv(p, `Paid ${cost} coins for an access road to the new ${BUILDINGS[app.type].name.toLowerCase()}`);
            this.addLedger('construction', p.id, 'builders', cost, `Access road for ${app.name}`);
          }
        }
      }
    }
    return base.call(this, app);
  };
  // private schools, clinics, cinemas, mines: friendlier names
  const baseName = Life.entName;
  Life.entName = function (b) { return baseName.call(this, b); };
})();
