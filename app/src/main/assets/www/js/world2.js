/* MRB World — a bigger country with water.
   • The map is 128×128 tiles: a big island of forest around the town. Older 48×48
     and 80×80 towns are moved to the middle of the new map.
   • Rivers, ponds and a lake with a small island. Water can't be built on or
     sold; the state can bridge rivers with roads.
   • The state can clear unwanted old trees and rocks.
   • Buildings can be turned to face the other way. */
'use strict';

const OLD_MAP = 48;
const Water = {
  set: null, ver: -1,
  has(x, y) { return !!(this.set && this.set.has(y * MAP + x)); },
  build() { this.set = new Set(Game.s.water || []); this.ver = (Game.s.water || []).length; },
  /* deterministic water for a town: only on forest (locked) land or empty public land far from buildings */
  generate(s) {
    let seed = s.created || 12345;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const out = new Set();
    const locked = (x, y) => x >= 0 && y >= 0 && x < MAP && y < MAP && !s.chunks[Math.floor(y / CHUNK) * CHUNKS + Math.floor(x / CHUNK)];
    const ok = (x, y) => locked(x, y);
    const add = (x, y) => { if (ok(x, y)) out.add(y * MAP + x); };
    const F = MAP / 80, S = v => Math.round(v * F);
    // a river winding from the north edge to the south edge, west of the town
    let x = S(6) + Math.floor(rnd() * S(8));
    for (let y = 0; y < MAP; y++) {
      add(x, y); add(x + 1, y);
      if (rnd() < 0.35) x += rnd() < 0.5 ? -1 : 1;
      x = Math.max(2, Math.min(S(18), x));
    }
    // a second, smaller river in the east flowing to the sea
    let y2 = S(52) + Math.floor(rnd() * S(10));
    for (let xx = MAP - 1; xx > S(58); xx--) { add(xx, y2); if (rnd() < 0.3) y2 += rnd() < 0.5 ? -1 : 1; y2 = Math.max(S(46), Math.min(MAP - 6, y2)); }
    // lakes with islands: one in the north-east, and on a big map another in the south-west
    const lake = (lx, ly, rx, ry) => {
      for (let yy = ly - ry - 1; yy <= ly + ry + 1; yy++) for (let xx = lx - rx - 1; xx <= lx + rx + 1; xx++) {
        const d = Math.hypot((xx - lx) / rx, (yy - ly) / ry);
        if (d <= 1 && d > 0.34) add(xx, yy);
      }
    };
    lake(S(62) + Math.floor(rnd() * S(6)), S(10) + Math.floor(rnd() * S(6)), 6 * Math.min(F, 1.4), 4.6 * Math.min(F, 1.4));
    if (MAP > 80) lake(S(22) + Math.floor(rnd() * S(6)), S(66) + Math.floor(rnd() * S(6)), 5.5, 4.2);
    // ponds
    for (let k = 0; k < Math.round(7 * F * F); k++) {
      const px = 2 + Math.floor(rnd() * (MAP - 4)), py = 2 + Math.floor(rnd() * (MAP - 4));
      const r = 1 + rnd() * 1.2;
      for (let yy = py - 2; yy <= py + 2; yy++) for (let xx = px - 2; xx <= px + 2; xx++) if (Math.hypot(xx - px, yy - py) <= r) add(xx, yy);
    }
    return [...out];
  },
  draw(ctx, view) {
    if (!this.set || this.ver !== (Game.s.water || []).length) this.build();
    if (!this.set.size) return;
    const P = (x, y) => Render.tileToWorld(x, y);
    const t = Render.t;
    for (const i of this.set) {
      const x = i % MAP, y = Math.floor(i / MAP);
      const c = P(x + 0.5, y + 0.5);
      if (!Render.inView(c[0], c[1], view)) continue;
      const sh = 0.5 + 0.5 * Math.sin(t * 1.3 + x * 0.7 + y * 0.9);
      ctx.fillStyle = `rgb(${70 + sh * 14 | 0},${160 + sh * 14 | 0},${215 + sh * 10 | 0})`;
      ctx.beginPath(); ctx.moveTo(...P(x, y)); ctx.lineTo(...P(x + 1, y)); ctx.lineTo(...P(x + 1, y + 1)); ctx.lineTo(...P(x, y + 1)); ctx.closePath(); ctx.fill();
      // shore where the neighbour is land
      ctx.strokeStyle = 'rgba(240,220,160,.95)'; ctx.lineWidth = 2;
      const e = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(...P(x0, y0)); ctx.lineTo(...P(x1, y1)); ctx.stroke(); };
      if (!this.has(x, y - 1) && y > 0) e(x, y, x + 1, y);
      if (!this.has(x + 1, y) && x < MAP - 1) e(x + 1, y, x + 1, y + 1);
      if (!this.has(x, y + 1) && y < MAP - 1) e(x, y + 1, x + 1, y + 1);
      if (!this.has(x - 1, y) && x > 0) e(x, y, x, y + 1);
      // ripples
      if ((x * 7 + y * 3) % 5 === 0) { ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(c[0] + Math.sin(t + i) * 3, c[1], 5 + sh * 2, 1.6, 0, 0, 7); ctx.stroke(); }
    }
  },
  /* bridge rails on roads built over water */
  drawBridges(ctx, view) {
    if (!this.set || !this.set.size) return;
    const P = (x, y) => Render.tileToWorld(x, y);
    for (const b of Game.s.buildings) {
      if ((b.type !== 'road' && b.type !== 'path') || !this.has(b.gx, b.gy)) continue;
      const c = P(b.gx + 0.5, b.gy + 0.5);
      if (!Render.inView(c[0], c[1], view)) continue;
      const r = (x, y) => { const o = Game.at(x, y); return o && (o.type === 'road' || o.type === 'path'); };
      const along = r(b.gx - 1, b.gy) || r(b.gx + 1, b.gy) ? 'x' : 'y';
      ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = 2.2;
      for (const s of [0.06, 0.94]) {
        const a = along === 'x' ? P(b.gx, b.gy + s) : P(b.gx + s, b.gy), z = along === 'x' ? P(b.gx + 1, b.gy + s) : P(b.gx + s, b.gy + 1);
        ctx.beginPath(); ctx.moveTo(a[0], a[1] - 5); ctx.lineTo(z[0], z[1] - 5); ctx.stroke();
        for (let k = 0; k <= 2; k++) { const q = [a[0] + (z[0] - a[0]) * k / 2, a[1] + (z[1] - a[1]) * k / 2]; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], q[1] - 5); ctx.stroke(); }
      }
    }
  },
};
window.Water = Water;
const WATER_OBJ = new Map();
function waterObj(x, y) { const i = y * MAP + x; let o = WATER_OBJ.get(i); if (!o) WATER_OBJ.set(i, o = { type: 'water', water: true, gx: x, gy: y }); return o; }

(function wireWorld() {
  /* ---------- bigger map: move older towns to the middle ---------- */
  const baseMigrate = Game.migrate;
  Game.migrate = function () {
    const s = this.s;
    // a town laid out on the old 48×48 map (a saved town, or a brand-new one built from the classic layout)
    const fromSize = s.chunks ? (!s.mapSize ? OLD_MAP : s.mapSize) : MAP;
    if (s.chunks && fromSize < MAP) {
      const oc = Math.round(Math.sqrt(s.chunks.length)), om = oc === CHUNKS ? MAP : oc * CHUNK;
      const shiftC = Math.floor((CHUNKS - fromSize / CHUNK) / 2), sh = shiftC * CHUNK;
      const idx = i => (Math.floor(i / om) + sh) * MAP + (i % om) + sh;
      const chunks = new Array(CHUNKS * CHUNKS).fill(false);
      s.chunks.forEach((v, i) => { if (v) chunks[(Math.floor(i / oc) + shiftC) * CHUNKS + (i % oc) + shiftC] = true; });
      s.chunks = chunks;
      for (const b of s.buildings) { b.gx += sh; b.gy += sh; }
      for (const o of s.obstacles) { o.gx += sh; o.gy += sh; }
      const remapObj = o => { const n = {}; for (const k in o || {}) n[idx(+k)] = o[k]; return n; };
      if (s.zones) s.zones = remapObj(s.zones);
      if (s.landSale) s.landSale = remapObj(s.landSale);
      if (s.lease) s.lease = remapObj(s.lease);
      if (s.land && s.land.length === om * om) { const a = new Array(MAP * MAP).fill(0); s.land.forEach((v, i) => { if (v) a[idx(i)] = v; }); s.land = a; }
      if (s.landOwners) { const n = {}; for (const k in s.landOwners) n[(Math.floor(+k / oc) + shiftC) * CHUNKS + (+k % oc) + shiftC] = s.landOwners[k]; s.landOwners = n; }
      for (const e of s.landEv || []) { e.x += sh; e.y += sh; }
      for (const a of (s.life && s.life.permits) || []) {
        if (a.gx != null) { a.gx += sh; a.gy += sh; }
        if (a.tiles) a.tiles = a.tiles.map(([x, y]) => [x + sh, y + sh]);
        if (a.cx != null) { a.cx += shiftC; a.cy += shiftC; }
      }
      // water already on the map moves too; the new forest around it gets its own rivers and ponds
      if (s.water) {
        const old = new Set(s.water.map(i => idx(i)));
        const inOld = i => { const x = i % MAP, y = Math.floor(i / MAP); return x >= sh && y >= sh && x < sh + fromSize && y < sh + fromSize; };
        for (const i of Water.generate(s)) if (!inOld(i)) old.add(i);
        s.water = [...old];
      }
      s._shiftPeople = sh;
      this.dirtyGrid = true;
    }
    s.mapSize = MAP;
    baseMigrate.call(this);
    if (!s.water) { s.water = Water.generate(s); s.waterV = 1; }
    Water.build();
  };
  // people's own plans and stalls move with the map
  const baseIndex = Life.buildIndex;
  Life.buildIndex = function () {
    const sh = Game.s && Game.s._shiftPeople;
    if (sh && this.people.size) {
      for (const p of this.people.values()) { p.stall = null; if (p.plan) { p.plan.gx += sh; p.plan.gy += sh; } }
      delete Game.s._shiftPeople;
    }
    return baseIndex.call(this);
  };
  /* ---------- water in the grid: nothing can be built there ---------- */
  const baseGrid = Game.rebuildGrid;
  Game.rebuildGrid = function () {
    const dirty = this.dirtyGrid || !this.grid;
    baseGrid.call(this);
    if (dirty && this.s.water) for (const i of this.s.water) if (!this.grid[i]) this.grid[i] = waterObj(i % MAP, Math.floor(i / MAP));
  };
  const baseCan = Game.canPlace;
  Game.canPlace = function (type, gx, gy, ignore) {
    if ((type === 'road' || type === 'path') && Water.has(gx, gy)) {   // a bridge
      const o = this.at(gx, gy);
      return this.isUnlocked(gx, gy) && (!o || o.water || o === ignore);
    }
    return baseCan.call(this, type, gx, gy, ignore);
  };
  // taps on water are taps on land information, not on a building
  const basePick = Render.pick;
  Render.pick = function (sx, sy) {
    const r = basePick.call(this, sx, sy);
    if (r && r.obj && r.obj.water) return Object.assign({}, r, { obj: null, water: true });
    return r;
  };
  // drawing: water under roads (bridges), forest trees not in rivers
  const baseFlat = Render.drawFlat;
  Render.drawFlat = function (ctx, view) { Water.draw(ctx, view); baseFlat.call(this, ctx, view); Water.drawBridges(ctx, view); };
  const baseAdd = World.addDrawables;
  World.addDrawables = function (list, view) {
    if (Water.set && Water.set.size) for (let i = list.length - 1; i >= 0; i--) { const it = list[i]; if (it.f !== undefined && !it.b && !it.o && !it.c && !it.fn && Water.has(it.gx, it.gy)) list.splice(i, 1); }
    baseAdd.call(this, list, view);
  };
  // the state's land actions know about water
  const baseAcq = Gov.acquire;
  Gov.acquire = function (x, y) { if (Water.has(x, y) && !Game.s.buildings.some(b => b.gx === x && b.gy === y)) return 'water'; return baseAcq.call(this, x, y); };
  // a forest bought by the state still has old trees and rocks to clear
  const baseForest = Gov.buyForest;
  Gov.buyForest = function (cx, cy) {
    const r = baseForest.call(this, cx, cy);
    if (!r) Game.spawnObstacles(cx * CHUNK, cy * CHUNK, cx * CHUNK + CHUNK - 1, cy * CHUNK + CHUNK - 1, 8 + Math.floor(Math.random() * 5));
    return r;
  };
  /* ---------- buildings can be turned: four views ----------
     0 front · 1 turned a quarter (the other side faces you) · 2 from behind ·
     3 from behind, other side. The art is drawn again for each view with the
     ground axes swapped and the sun kept on the same side; from behind you see
     the back walls: no front door, no shop sign, no awning. */
  const baseForB = Sprites.forB;
  Sprites.view = 0;
  Sprites.forB = function (b) {
    const v = (b.rot | 0) % 4;
    const d = BUILDINGS[b.type];
    if (!v || !d || d.w !== d.h) return baseForB.call(this, b);
    const lv = b.type === 'townhall' ? ((Game.s && Game.s.th) ? Game.s.th.lv : 1) : 0;
    const fn = this.art[b.type] || this.art._generic;
    return this.make('b:' + b.type + (lv ? ':' + lv : '') + ':v' + v, d.w, d.h, 240, ctx => {
      this.view = v;
      try { fn.call(this, ctx, d.w, d.h, b.type, lv || undefined); } finally { this.view = 0; }
    });
  };
  const baseP = Sprites.P;
  Sprites.P = function (x, y, z = 0) { return this.view & 1 ? baseP.call(this, y, x, z) : baseP.call(this, x, y, z); };
  // keep the light on the left: with the axes swapped the two wall faces trade shades
  const baseBox = Sprites.box;
  Sprites.box = function (ctx, x0, y0, x1, y1, z0, z1, col, opts = {}) {
    if (!(this.view & 1) || opts.left || opts.right) return baseBox.call(this, ctx, x0, y0, x1, y1, z0, z1, col, opts);
    const P = this.P.bind(this);
    const vg = (xa, ya, top, bottom) => { const a = P(xa, ya, z1), b = P(xa, ya, z0); const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, top); g.addColorStop(1, bottom); return g; };
    return baseBox.call(this, ctx, x0, y0, x1, y1, z0, z1, col, Object.assign({}, opts, {
      left: vg((x0 + x1) / 2, y1, this.shade(col, -0.06), this.shade(col, -0.28)),
      right: vg(x1, (y0 + y1) / 2, this.shade(col, 0.18), this.shade(col, -0.05)),
    }));
  };
  const swapShade = (fnName, pairs) => {
    const base = Sprites[fnName];
    Sprites[fnName] = function (...args) {
      if (!(this.view & 1)) return base.apply(this, args);
      const sh = this.shade;
      this.shade = (c, v) => sh.call(this, c, pairs.has(v) ? pairs.get(v) : v);
      try { return base.apply(this, args); } finally { this.shade = sh; }
    };
  };
  swapShade('gable', new Map([[-0.22, 0.12], [0.12, -0.22]]));
  swapShade('hip', new Map([[-0.1, 0.12], [0.12, -0.1]]));
  swapShade('pyramid', new Map([[0.1, -0.15], [-0.15, 0.1]]));
  // from behind: the entrance, signs and awnings are on the other side
  const baseDoor = Sprites.doorY;
  Sprites.doorY = function (ctx, y, xc, w, h, col) {
    if (this.view < 2) return baseDoor.call(this, ctx, y, xc, w, h, col);
    this.windowY(ctx, y, xc, Math.max(10, (h || 18) * 0.7), 0.3, 10);
  };
  for (const k of ['sign', 'awningY']) { const base = Sprites[k]; Sprites[k] = function (...a) { if (this.view < 2) return base.apply(this, a); }; }
})();

/* ---------- clearing land & turning buildings: UI ---------- */
Object.assign(UI, {
  clearCost(o) { return OBSTACLES[o.type] ? OBSTACLES[o.type].cost : 0; },
  rotateButton(b) {
    const d = BUILDINGS[b.type];
    if (!d || d.w !== d.h || d.cat === 'road' || b.type === 'field') return '';
    const v = (b.rot | 0) % 4;
    return `<button class="btn btn-sm btn-grey" data-act="rotateB" data-id="${b.id}">🔄 Turn ${['front', 'side', 'back', 'back side'][v]} → ${['side', 'back', 'back side', 'front'][v]}</button>`;
  },
});
Object.assign(UI.acts, {
  clearObs(d) {
    const o = Game.s.obstacles.find(x => x.id === +d.id);
    if (!o) return;
    const cost = UI.clearCost(o);
    if (Gov.spend('construction', cost, false, 'Clearing land') < cost) { UI.toast('Not enough money in the treasury', '🏛️', true); Audio2.play('error'); return; }
    Game.s.obstacles = Game.s.obstacles.filter(x => x !== o); Game.dirtyGrid = true;
    Market.construction(cost);
    Gov.log('🪓', `Cleared ${OBSTACLES[o.type].name.toLowerCase()} at (${o.gx}, ${o.gy})`, cost, 'out');
    UI.closePopover(); Audio2.play('pop'); Render.burst(o.gx + 0.5, o.gy + 0.5, 'dust', 10); UI.updateHUD();
  },
  rotateB(d) {
    const b = UI.byId(d.id);
    if (!b) return;
    b.rot = ((b.rot | 0) + 1) % 4;
    Audio2.play('click');
    Render.burst(b.gx + BUILDINGS[b.type].w / 2, b.gy + BUILDINGS[b.type].h / 2, 'spark', 6);
    if (UI.panel) UI.renderPanel(false);
  },
});
(function patchWorldUI() {
  // land popover: water, and clearing old trees & rocks
  const baseLand = UI.landPopover;
  UI.landPopover = function (gx, gy, sx, sy) {
    if (Water.has(gx, gy) && !Game.s.buildings.some(b => b.gx === gx && b.gy === gy)) {
      const lake = [[0, 1], [1, 0], [0, -1], [-1, 0]].filter(([a, c]) => Water.has(gx + a, gy + c)).length >= 3;
      this.popover(sx, sy, `<h4>💧 ${lake ? 'Lake or river' : 'Water'}</h4><div class="muted">Nothing can be built on water. The government can build a road across it (a bridge) from Public works › Build › Roads.</div>`);
      return;
    }
    baseLand.call(this, gx, gy, sx, sy);
    const o = Game.at(gx, gy);
    if (o && Land.isObstacle(o)) {
      const pop = document.getElementById('popover');
      const row = pop.querySelector('.row.wrap:last-of-type') || pop;
      const cost = this.clearCost(o);
      row.insertAdjacentHTML('afterbegin', `<button class="btn btn-sm btn-gold ${Game.s.coins < cost ? 'disabled' : ''}" data-act="clearObs" data-id="${o.id}">🪓 Remove ${OBSTACLES[o.type].name.toLowerCase()} ${tk(cost)}</button>`);
    }
  };
  // "turn around" in every building panel
  const addRot = (fnName, getB) => {
    const base = UI[fnName];
    UI[fnName] = function (...args) {
      base.apply(this, args);
      const b = getB(...args);
      if (!b || !this.panel) return;
      const render = this.panel.render;
      this.panel.render = t => { const btn = this.rotateButton(b); return btn ? `<div class="row" style="justify-content:flex-end;margin-bottom:6px">${btn}</div>` + render(t) : render(t); };
      this.renderPanel(false);
    };
  };
  addRot('openBuilding', b => (b && !(b.priv && b.ent) && BUILDINGS[b.type].cat !== 'house' && b.type !== 'townhall') ? b : null);
  addRot('openEnterprise', b => b);
  addRot('openHousehold', id => Game.s.buildings.find(x => x.id === +id));
  const baseDecor = UI.decorPopover;
  UI.decorPopover = function (b, sx, sy) {
    baseDecor.call(this, b, sx, sy);
    const btn = this.rotateButton(b);
    if (btn) { const pop = document.getElementById('popover'); const row = pop.querySelector('.row'); if (row) row.insertAdjacentHTML('afterbegin', btn); }
  };
})();
