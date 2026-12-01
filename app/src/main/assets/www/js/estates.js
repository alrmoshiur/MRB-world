/* MRB World — new land joins the town's streets.
   When a forest is bought (by a citizen developer or the government) its
   streets are planned so they join the roads already there:
   • a street that ends at the edge of the new land is continued straight in;
   • a cross street divides the land into blocks for plots;
   • if that still doesn't reach the town's road network, a connecting road is
     laid over free public land (up to 60 tiles, clearing old trees and rocks).
   So every new neighbourhood is reachable, and the streets line up. */
'use strict';

const Estates = {
  isRoad(x, y) { const o = Game.at(x, y); return !!o && (o.type === 'road' || o.type === 'path'); },
  /** road tiles connected to the town hall (the main network) */
  network() {
    const th = Game.townHall();
    const net = new Set(), q = [];
    const seed = (x, y) => { const i = y * MAP + x; if (this.isRoad(x, y) && !net.has(i)) { net.add(i); q.push(i); } };
    if (th) { const d = BUILDINGS[th.type]; for (let x = th.gx - 1; x <= th.gx + d.w; x++) for (let y = th.gy - 1; y <= th.gy + d.h; y++) seed(x, y); }
    if (!q.length) for (const b of Game.s.buildings) if (b.type === 'road') { seed(b.gx, b.gy); break; }
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], x = c % MAP, y = (c / MAP) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < MAP && ny < MAP) seed(nx, ny); }
    }
    return net;
  },
  plan(cx, cy) {
    const x0 = cx * CHUNK, y0 = cy * CHUNK, x1 = x0 + CHUNK - 1, y1 = y0 + CHUNK - 1, R = (x, y) => this.isRoad(x, y);
    let rows = [], cols = [];
    // streets that end at the edge of the new land carry on into it
    for (let y = y0; y <= y1; y++) { if (R(x0 - 1, y) && R(x0 - 2, y)) rows.push(y); if (R(x1 + 1, y) && R(x1 + 2, y)) rows.push(y); }
    for (let x = x0; x <= x1; x++) { if (R(x, y0 - 1) && R(x, y0 - 2)) cols.push(x); if (R(x, y1 + 1) && R(x, y1 + 2)) cols.push(x); }
    const pick = arr => {
      const out = [];
      for (const v of [...new Set(arr)].sort((a, b) => a - b)) if (!out.length || v - out[out.length - 1] >= 3) out.push(v);
      return out.slice(0, 2);
    };
    rows = pick(rows.filter(y => y > y0 && y < y1)); cols = pick(cols.filter(x => x > x0 && x < x1));
    const mid = Math.floor(CHUNK / 2);
    if (!rows.length && !cols.length) {
      const horiz = Game.chunkUnlocked(cx - 1, cy) || Game.chunkUnlocked(cx + 1, cy);
      if (horiz) rows = [y0 + mid]; else cols = [x0 + mid];
    }
    // a cross street makes blocks for plots
    if (rows.length && !cols.length) cols = [x0 + mid];
    if (cols.length && !rows.length) rows = [y0 + mid];
    const seen = new Set(), tiles = [];
    const add = (x, y) => { const i = y * MAP + x; if (!seen.has(i)) { seen.add(i); tiles.push([x, y]); } };
    for (const y of rows) for (let x = x0; x <= x1; x++) add(x, y);
    for (const x of cols) for (let y = y0; y <= y1; y++) add(x, y);
    return tiles;
  },
  /** shortest way over free public land from the planned streets to the main network */
  link(tiles, net) {
    const N = MAP * MAP, prev = new Int32Array(N).fill(-1), q = [];
    const planned = new Set(tiles.map(([x, y]) => y * MAP + x));
    for (const i of planned) { prev[i] = i; q.push(i); }
    const a = Land.arr();
    const passable = (x, y) => {
      if (!Game.isUnlocked(x, y) || (typeof Water !== 'undefined' && Water.has(x, y))) return false;
      const o = Game.at(x, y); if (o && !Land.isObstacle(o) && !(o.type === 'road' || o.type === 'path')) return false;
      const ow = a[y * MAP + x]; return ow === 0 || ow === GOV_LAND;
    };
    for (let qi = 0; qi < q.length && qi < 20000; qi++) {
      const c = q[qi], x = c % MAP, y = (c / MAP) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue;
        const n = ny * MAP + nx;
        if (prev[n] !== -1) continue;
        if (net.has(n)) {
          const out = [];
          for (let k = c; prev[k] !== k; k = prev[k]) out.push([k % MAP, (k / MAP) | 0]);
          return out.length <= 60 ? out : [];
        }
        if (!passable(nx, ny)) continue;
        prev[n] = c; q.push(n);
      }
    }
    return [];
  },
  joined(tiles, net) {
    for (const [x, y] of tiles) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (net.has((y + dy) * MAP + x + dx)) return true;
    return false;
  },
  /** lay the streets of a new land block; pay(cost) returns false when the money runs out */
  lay(cx, cy, pay, builtBy) {
    const net = this.network();
    let tiles = this.plan(cx, cy);
    if (!this.joined(tiles, net)) tiles = tiles.concat(this.link(tiles, net));
    let built = 0;
    for (const [x, y] of tiles) {
      if (!Game.isUnlocked(x, y) || (typeof Water !== 'undefined' && Water.has(x, y))) continue;
      const o = Game.at(x, y);
      if (o && (o.type === 'road' || o.type === 'path')) continue;
      if (o && !Land.isObstacle(o)) continue;
      const ow = Land.owner(x, y);
      if (ow > 0 && ow !== builtBy) continue;
      const cost = ROAD_TILE_COST + (o ? OBSTACLES[o.type].cost * 0.5 : 0);
      if (!pay(cost)) break;
      if (o) Game.s.obstacles = Game.s.obstacles.filter(q => q !== o);
      const r = Game.makeBuilding('road', x, y);
      if (builtBy) r.builtBy = builtBy;
      Game.s.buildings.push(r); built++;
      Land.arr()[y * MAP + x] = 0;      // streets are public
      Game.dirtyGrid = true;
    }
    Land.ver++;
    return built;
  },
};
window.Estates = Estates;

(function wireEstates() {
  // the state's forest: government land gets its streets too, paid by the treasury
  const baseForest = Gov.buyForest;
  Gov.buyForest = function (cx, cy) {
    const r = baseForest.call(this, cx, cy);
    if (r) return r;
    let spent = 0;
    const built = Estates.lay(cx, cy, c => { if (Game.s.coins < c) return false; this.spend('construction', c, false, 'Roads'); spent += c; return true; }, null);
    if (built) { Market.construction(spent); this.log('🛣️', `Laid ${built} road tiles in the new forest land, joined to the town's streets`, spent, 'out'); }
    return null;
  };
})();
