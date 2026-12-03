/* MRB World — game state & rules. */
'use strict';

const Events = {
  map: {},
  on(name, fn) { (this.map[name] = this.map[name] || []).push(fn); },
  emit(name, data) { (this.map[name] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); },
};

const now = () => Date.now();
const SAVE_KEY = 'mrbworld.save.v1';

function hash2(x, y, s = 0) { // deterministic 0..1
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const Game = {
  s: null,          // persistent state
  grid: null,       // tile -> object
  dirtyGrid: true,

  /* ---------------- setup / persistence ---------------- */
  newState() {
    const t = now();
    const s = {
      v: 1, town: '', created: t, coins: 300, gems: 10, xp: 0, level: 1,
      inv: { wheat: 4, corn: 2 },
      barnLv: 0, nextId: 1,
      buildings: [], obstacles: [],
      chunks: new Array(CHUNKS * CHUNKS).fill(false),
      expansions: 0,
      orders: [],
      quests: { script: 0, active: [] },
      daily: { last: '', streak: -1 },
      stats: { harvested: 0, produced: 0, orders: 0, cleared: 0 },
      settings: { sound: true, music: true },
      boughtCount: {}, seen5: true, seen6: true, seen7: true, seen8: true,
    };
    // starting land: central 2x2 chunks
    for (const [cx, cy] of [[2, 2], [3, 2], [2, 3], [3, 3]]) s.chunks[cy * CHUNKS + cx] = true;
    this.s = s;
    this.dirtyGrid = true;

    const add = (type, gx, gy, extra) => { const b = this.makeBuilding(type, gx, gy); Object.assign(b, extra || {}); s.buildings.push(b); return b; };
    add('barn', 17, 17);
    add('orders', 21, 17);
    add('townhall', 26, 17);
    add('bakery', 17, 26);
    // roads
    for (let x = 16; x <= 31; x++) add('road', x, 21);
    for (let y = 22; y <= 31; y++) add('road', 24, y);
    // fields (3 ready with wheat for the tutorial)
    let i = 0;
    for (let y = 23; y <= 24; y++) for (let x = 17; x <= 19; x++) {
      const b = add('field', x, y);
      if (i < 3) { b.crop = 'wheat'; b.end = t - 1000; }
      i++;
    }
    add('cottage', 26, 23, { rentAt: t + 20000 });
    add('cottage', 28, 23, { rentAt: t + 60000 });
    add('tree', 22, 23); add('pine', 22, 24); add('flowers', 25, 26); add('flowers', 25, 27); add('tree', 30, 19);
    this.rebuildGrid();
    // obstacles
    this.spawnObstacles(16, 16, 31, 31, 12);
    // orders
    for (let k = 0; k < this.orderSlots(); k++) s.orders.push(this.makeOrder());
    // quests
    this.migrate();
    this.fillQuests();
  },

  makeBuilding(type, gx, gy) {
    const d = BUILDINGS[type];
    const b = { id: this.s.nextId++, type, gx, gy };
    if (type === 'field') { b.crop = null; b.end = 0; }
    if (d.cat === 'factory') { b.queue = []; b.done = []; b.slots = 2; }
    if (d.animal) b.animals = [{ end: 0, fed: false }, { end: 0, fed: false }, { end: 0, fed: false }];
    if (d.cat === 'house') b.rentAt = now() + RENT_TIME * 1000;
    if (d.biz) { b.stock = []; b.reg = 0; b.last = now(); }
    return b;
  },

  spawnObstacles(x0, y0, x1, y1, count) {
    const types = ['oldtree', 'oldtree', 'rock', 'stump', 'shrub', 'oldtree'];
    let tries = 0;
    while (count > 0 && tries++ < 400) {
      const gx = x0 + Math.floor(Math.random() * (x1 - x0 + 1));
      const gy = y0 + Math.floor(Math.random() * (y1 - y0 + 1));
      if (this.tileFree(gx, gy) && this.isUnlocked(gx, gy)) {
        this.s.obstacles.push({ id: this.s.nextId++, type: types[Math.floor(Math.random() * types.length)], gx, gy });
        this.dirtyGrid = true; this.rebuildGrid();
        count--;
      }
    }
  },

  save() {
    if (!this.s) return;
    try {
      const data = JSON.stringify(this.s);
      try { localStorage.setItem(SAVE_KEY, data); } catch (e) { /* storage may be unavailable */ }
      if (window.AndroidBridge) window.AndroidBridge.save(data);
    } catch (e) { console.error('save failed', e); }
  },

  load() {
    let data = null;
    try { if (window.AndroidBridge) data = window.AndroidBridge.load(); } catch (e) { /* ignore */ }
    if (!data) { try { data = localStorage.getItem(SAVE_KEY); } catch (e) { /* ignore */ } }
    if (!data) return false;
    try {
      const s = JSON.parse(data);
      if (!s || s.v !== 1) return false;
      this.s = s;
      s.settings = s.settings || { sound: true, music: true };
      s.boughtCount = s.boughtCount || {};
      this.migrate();
      this.dirtyGrid = true;
      this.rebuildGrid();
      // the old order board and quests are no longer used: they must never stop a town from opening
      try { s.orders = s.orders || []; while (s.orders.length < this.orderSlots()) s.orders.push(this.makeOrder()); this.fillQuests(); } catch (e) { console.warn('orders/quests skipped', e); }
      return true;
    } catch (e) {
      console.error('load failed', e);
      // keep the town safe: never start over on top of it
      this.loadError = (e && e.message) || String(e);
      try { localStorage.setItem('mrbworld.save.backup', data); } catch (e2) { /* ignore */ }
      return false;
    }
  },

  reset() {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
    if (window.AndroidBridge) { try { window.AndroidBridge.clear(); } catch (e) { /* ignore */ } }
  },

  /* ---------------- grid ---------------- */
  isUnlocked(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= MAP || gy >= MAP) return false;
    return this.s.chunks[Math.floor(gy / CHUNK) * CHUNKS + Math.floor(gx / CHUNK)];
  },
  rebuildGrid() {
    if (!this.dirtyGrid && this.grid) return;
    const g = new Array(MAP * MAP).fill(null);
    for (const b of this.s.buildings) {
      const d = BUILDINGS[b.type];
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) g[(b.gy + y) * MAP + b.gx + x] = b;
    }
    for (const o of this.s.obstacles) g[o.gy * MAP + o.gx] = o;
    this.grid = g;
    this.dirtyGrid = false;
  },
  at(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= MAP || gy >= MAP) return null;
    this.rebuildGrid();
    return this.grid[gy * MAP + gx];
  },
  tileFree(gx, gy, ignore) {
    const o = this.at(gx, gy);
    return !o || o === ignore;
  },
  canPlace(type, gx, gy, ignore) {
    const d = BUILDINGS[type];
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
      if (!this.isUnlocked(gx + x, gy + y)) return false;
      if (!this.tileFree(gx + x, gy + y, ignore)) return false;
    }
    return true;
  },
  /** the tiles of all bought land (a box): searches for plots only look there */
  landBox() {
    let x0 = MAP, y0 = MAP, x1 = 0, y1 = 0;
    const c = this.s.chunks || [];
    for (let cy = 0; cy < CHUNKS; cy++) for (let cx = 0; cx < CHUNKS; cx++) if (c[cy * CHUNKS + cx]) {
      x0 = Math.min(x0, cx * CHUNK); y0 = Math.min(y0, cy * CHUNK); x1 = Math.max(x1, (cx + 1) * CHUNK); y1 = Math.max(y1, (cy + 1) * CHUNK);
    }
    return x1 ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: MAP, y1: MAP };
  },
  findSpot(type, cx, cy) {
    const d = BUILDINGS[type];
    for (let r = 0; r < MAP; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const gx = Math.round(cx + dx - d.w / 2 + 0.5), gy = Math.round(cy + dy - d.h / 2 + 0.5);
        if (this.canPlace(type, gx, gy)) return { gx, gy };
      }
    }
    return null;
  },

  /* ---------------- economy ---------------- */
  count(item) { return this.s.inv[item] || 0; },
  barnCap() { return BARN_BASE + this.s.barnLv * BARN_STEP; },
  barnUsed() { let n = 0; for (const k in this.s.inv) n += this.s.inv[k]; return n; },
  barnFree() { return this.barnCap() - this.barnUsed(); },
  addItem(item, n) { this.s.inv[item] = (this.s.inv[item] || 0) + n; if (this.s.inv[item] <= 0) delete this.s.inv[item]; Events.emit('inv'); },
  hasItems(req) { for (const k in req) if (this.count(k) < req[k]) return false; return true; },
  takeItems(req) { for (const k in req) this.addItem(k, -req[k]); },

  addCoins(n) { this.s.coins += n; if (n > 0) this.s.stats.earned = (this.s.stats.earned || 0) + n; Events.emit('hud'); },
  addGems(n) { this.s.gems += n; Events.emit('hud'); },
  spendCoins(n) {
    if (this.s.coins < n) { Events.emit('toast', { text: 'Not enough coins!', icon: '💰', bad: true }); return false; }
    this.s.coins -= n; Events.emit('hud'); return true;
  },
  spendGems(n) {
    if (this.s.gems < n) { Events.emit('toast', { text: 'Not enough gems!', icon: '💎', bad: true }); return false; }
    this.s.gems -= n; Events.emit('hud'); return true;
  },
  addXP(n) {
    if (!n) return;
    const s = this.s;
    if (this.hasPolicy('festival') && n > 0) n = Math.round(n * 1.1);
    s.xp += n;
    while (s.level < MAX_LEVEL && s.xp >= xpForLevel(s.level)) {
      s.xp -= xpForLevel(s.level);
      s.level++;
      const r = levelReward(s.level);
      s.coins += r.coins; s.gems += r.gems;
      while (s.orders.length < this.orderSlots()) s.orders.push(this.makeOrder());
      this.progress('level');
      Events.emit('levelup', { level: s.level, reward: r });
    }
    Events.emit('hud');
  },
  grant(r, gx, gy) { // reward object {coins,xp,gems, item:n}
    if (!r) return;
    for (const k in r) {
      if (!r[k]) continue;
      if (k === 'coins') this.addCoins(r[k]);
      else if (k === 'gems') this.addGems(r[k]);
      else if (k === 'xp') this.addXP(r[k]);
      else this.addItem(k, r[k]);
    }
    Events.emit('reward', { r, gx, gy });
  },

  population() {
    let p = 0;
    for (const b of this.s.buildings) { const d = BUILDINGS[b.type]; if (d.pop && !b.cons) p += d.pop; }
    return p;
  },
  plannedPopulation() {
    let p = 0;
    for (const b of this.s.buildings) { const d = BUILDINGS[b.type]; if (d.pop) p += d.pop; }
    return p;
  },
  popCap() {
    let c = 0;
    for (const b of this.s.buildings) {
      const d = BUILDINGS[b.type];
      if (b.type === 'townhall') c += TOWNHALL[this.s.th.lv - 1].cap;
      else if (d.cap && !b.cons) c += d.cap;
    }
    return c;
  },
  ownedCount(type) { return this.s.buildings.filter(b => b.type === type).length; },
  priceOf(type) {
    const d = BUILDINGS[type];
    if (d.costGrow) {
      const n = type === 'field' ? Math.max(0, this.ownedCount(type) - 6) : this.ownedCount(type);
      return d.cost + d.costGrow * n;
    }
    return d.cost;
  },
  maxOwned(type) {
    const d = BUILDINGS[type];
    if (type === 'field') return 8 + this.s.level * 3;
    if (d.cat === 'factory' || d.cat === 'community' || d.cat === 'business') return 1;
    if (d.animal) return 1 + Math.floor(this.s.level / 6);
    return Infinity;
  },
  /** Returns null if purchasable, otherwise a short reason string. */
  buyBlock(type) {
    const d = BUILDINGS[type];
    if (d.level > this.s.level) return `Unlocks at level ${d.level}`;
    if (this.ownedCount(type) >= this.maxOwned(type)) return 'Limit reached';
    if (d.needPop && this.population() < d.needPop) return `Needs ${d.needPop} residents`;
    if (d.pop && this.plannedPopulation() + d.pop > this.popCap() + this.pendingCap()) return 'Population limit — build community buildings';
    return null;
  },
  pendingCap() {
    let c = 0;
    for (const b of this.s.buildings) { const d = BUILDINGS[b.type]; if (d.cap && b.cons) c += d.cap; }
    return c;
  },

  placeNew(type, gx, gy) {
    const d = BUILDINGS[type];
    const block = this.buyBlock(type);
    if (block) { Events.emit('toast', { text: block, icon: '🔒', bad: true }); return null; }
    if (!this.canPlace(type, gx, gy)) { Events.emit('toast', { text: "Can't build there", icon: '⛔', bad: true }); return null; }
    const price = this.priceOf(type);
    if (d.gems ? !this.spendGems(price) : !this.spendCoins(price)) return null;
    const b = this.makeBuilding(type, gx, gy);
    if (d.build) b.cons = now() + d.build * 1000;
    else this.addXP(d.xp || 0);
    this.s.buildings.push(b);
    this.s.boughtCount[type] = (this.s.boughtCount[type] || 0) + 1;
    if (d.cat !== 'road') this.s.stats.built = (this.s.stats.built || 0) + 1;
    this.dirtyGrid = true;
    this.progress('build', type, 1);
    Events.emit('placed', b);
    return b;
  },
  moveBuilding(b, gx, gy) {
    if (!this.canPlace(b.type, gx, gy, b)) return false;
    b.gx = gx; b.gy = gy; this.dirtyGrid = true; return true;
  },
  canSell(b) { const d = BUILDINGS[b.type]; return d.cat !== 'special'; },
  sellValue(b) { const d = BUILDINGS[b.type]; return d.gems ? 0 : Math.floor(this.priceOf(b.type) * (d.cat === 'decor' || d.cat === 'road' ? 0.5 : 0.25)); },
  sellBuilding(b) {
    if (!this.canSell(b)) return false;
    const d = BUILDINGS[b.type];
    if (d.cap && b.cons === undefined && this.plannedPopulation() > this.popCap() + this.pendingCap() - d.cap) {
      Events.emit('toast', { text: 'Too many residents to remove this building', icon: '👥', bad: true });
      return false;
    }
    const v = this.sellValue(b);
    this.s.buildings = this.s.buildings.filter(x => x !== b);
    this.dirtyGrid = true;
    if (v) this.addCoins(v);
    Events.emit('sold', b);
    return true;
  },

  /* construction */
  consState(b) {
    if (b.cons === undefined) return 'done';
    return now() >= b.cons ? 'ready' : 'building';
  },
  finishConstruction(b) {
    if (this.consState(b) !== 'ready') return false;
    delete b.cons;
    const d = BUILDINGS[b.type];
    if (d.cat === 'house') b.rentAt = now() + RENT_TIME * 1000;
    this.grant({ xp: d.xp || 0 }, b.gx + d.w / 2, b.gy + d.h / 2);
    Events.emit('built', b);
    return true;
  },
  speedCost(msLeft) { return Math.max(1, Math.ceil(msLeft / 120000)); },
  speedUpConstruction(b) {
    if (b.cons === undefined) return false;
    const c = this.speedCost(b.cons - now());
    if (!this.spendGems(c)) return false;
    b.cons = now() - 1;
    return this.finishConstruction(b);
  },

  /* ---------------- fields ---------------- */
  fieldState(b) {
    if (!b.crop) return 'empty';
    return now() >= b.end ? 'ready' : 'growing';
  },
  plant(b, crop) {
    if (this.fieldState(b) !== 'empty') return false;
    const c = CROPS[crop];
    if (c.level > this.s.level) return false;
    if (c.cost && !this.spendCoins(c.cost)) return false;
    b.crop = crop; b.end = now() + c.time * 1000 * this.cropMult(); b.planted = now();
    this.progress('plant', crop, 1);
    return true;
  },
  harvest(b) {
    if (this.fieldState(b) !== 'ready') return false;
    if (this.barnFree() < CROP_YIELD) { Events.emit('barnfull'); return false; }
    const item = b.crop;
    b.crop = null; b.end = 0;
    this.addItem(item, CROP_YIELD);
    this.s.stats.harvested += CROP_YIELD;
    const r = { xp: ITEMS[item].xp };
    if (Math.random() < 0.05) r[MATERIALS[Math.floor(Math.random() * 3)]] = 1;
    this.grant(r, b.gx + 0.5, b.gy + 0.5);
    this.progress('harvest', item, CROP_YIELD);
    Events.emit('harvested', { b, item, n: CROP_YIELD });
    return true;
  },
  speedUpField(b) {
    if (this.fieldState(b) !== 'growing') return false;
    const c = this.speedCost(b.end - now());
    if (!this.spendGems(c)) return false;
    b.end = now() - 1; return true;
  },

  /* ---------------- factories ---------------- */
  factoryTick(b, t) {
    const q = b.queue;
    while (q.length && q[0].end && q[0].end <= t) {
      const done = q.shift();
      b.done.push(done.r);
      if (q.length) { const r = RECIPES[b.type][q[0].r]; q[0].end = done.end + r.time * 1000 * this.factoryMult(); }
    }
  },
  queueRecipe(b, ri) {
    const r = RECIPES[b.type][ri];
    if (r.level > this.s.level) return 'locked';
    if (b.queue.length >= b.slots) return 'full';
    if (!this.hasItems(r.in)) return 'missing';
    if (r.coins && !this.spendCoins(r.coins)) return 'coins';
    this.takeItems(r.in);
    const item = { r: ri, end: 0 };
    if (!b.queue.length) item.end = now() + r.time * 1000 * this.factoryMult();
    b.queue.push(item);
    return 'ok';
  },
  collectFactory(b) {
    if (!b.done.length) return 0;
    let got = 0;
    const items = {};
    while (b.done.length) {
      const r = RECIPES[b.type][b.done[0]];
      if (r.out !== 'gem' && this.barnFree() < r.qty) { Events.emit('barnfull'); break; }
      b.done.shift();
      if (r.out === 'gem') this.addGems(r.qty); else this.addItem(r.out, r.qty);
      items[r.out] = (items[r.out] || 0) + r.qty;
      this.s.stats.produced += r.qty;
      this.addXP(ITEMS[r.out].xp * r.qty);
      this.progress('produce', r.out, r.qty);
      got += r.qty;
    }
    if (got) {
      const d = BUILDINGS[b.type];
      Events.emit('collected', { b, items, gx: b.gx + d.w / 2, gy: b.gy + d.h / 2 });
    }
    return got;
  },
  speedUpFactory(b) {
    const q = b.queue;
    if (!q.length) return false;
    const c = this.speedCost(q[0].end - now());
    if (!this.spendGems(c)) return false;
    const shift = q[0].end - now();
    q[0].end = now() - 1;
    void shift;
    this.factoryTick(b, now());
    return true;
  },
  slotCost(b) { return [4, 8, 14, 22][b.slots - 2] || 0; },
  buySlot(b) {
    if (b.slots >= 6) return false;
    if (!this.spendGems(this.slotCost(b))) return false;
    b.slots++; return true;
  },

  /* ---------------- animals ---------------- */
  animalState(a) {
    if (!a.fed) return 'hungry';
    return now() >= a.end ? 'ready' : 'producing';
  },
  feedPen(b) {
    const A = ANIMALS[BUILDINGS[b.type].animal];
    let fed = 0;
    for (const a of b.animals) {
      if (this.animalState(a) !== 'hungry') continue;
      if (this.count(A.feed) < 1) break;
      this.addItem(A.feed, -1);
      a.fed = true; a.end = now() + A.time * 1000;
      fed++;
    }
    return fed;
  },
  collectPen(b) {
    const A = ANIMALS[BUILDINGS[b.type].animal];
    let got = 0;
    for (const a of b.animals) {
      if (this.animalState(a) !== 'ready') continue;
      if (this.barnFree() < 1) { Events.emit('barnfull'); break; }
      a.fed = false; a.end = 0;
      this.addItem(A.product, 1);
      got++;
    }
    if (got) {
      const d = BUILDINGS[b.type];
      this.addXP(ITEMS[A.product].xp * got);
      this.progress('collect', A.product, got);
      this.progress('produce', A.product, got);
      Events.emit('collected', { b, items: { [A.product]: got }, gx: b.gx + d.w / 2, gy: b.gy + d.h / 2 });
    }
    return got;
  },
  speedUpPen(b) {
    let maxLeft = 0;
    for (const a of b.animals) if (this.animalState(a) === 'producing') maxLeft = Math.max(maxLeft, a.end - now());
    if (!maxLeft) return false;
    if (!this.spendGems(this.speedCost(maxLeft))) return false;
    for (const a of b.animals) if (this.animalState(a) === 'producing') a.end = now() - 1;
    return true;
  },

  /* ---------------- houses ---------------- */
  rentReady(b) { return b.cons === undefined && BUILDINGS[b.type].pop && now() >= b.rentAt; },
  rentAmount(b) { return Math.round(BUILDINGS[b.type].pop * 3 * this.happyMult() * (this.hasPolicy('housing') ? 1.3 : 1)); },
  collectRent(b) {
    if (!this.rentReady(b)) return false;
    const d = BUILDINGS[b.type];
    const c = this.rentAmount(b);
    b.rentAt = now() + RENT_TIME * 1000;
    this.grant({ coins: c, xp: 1 }, b.gx + d.w / 2, b.gy + d.h / 2);
    this.progress('rent');
    return true;
  },

  /* ---------------- obstacles ---------------- */
  clearObstacle(o) {
    const d = OBSTACLES[o.type];
    if (!this.spendCoins(d.cost)) return false;
    this.s.obstacles = this.s.obstacles.filter(x => x !== o);
    this.dirtyGrid = true;
    this.s.stats.cleared++;
    const r = { xp: d.xp };
    if (Math.random() < 0.5) r[MATERIALS[Math.floor(Math.random() * 3)]] = 1;
    this.grant(r, o.gx + 0.5, o.gy + 0.5);
    this.progress('clear');
    Events.emit('cleared', o);
    return true;
  },

  /* ---------------- expansion ---------------- */
  chunkUnlocked(cx, cy) { return cx >= 0 && cy >= 0 && cx < CHUNKS && cy < CHUNKS && this.s.chunks[cy * CHUNKS + cx]; },
  chunkBuyable(cx, cy) {
    if (this.chunkUnlocked(cx, cy)) return false;
    return this.chunkUnlocked(cx - 1, cy) || this.chunkUnlocked(cx + 1, cy) || this.chunkUnlocked(cx, cy - 1) || this.chunkUnlocked(cx, cy + 1);
  },
  expandCost() {
    const n = this.s.expansions;
    // forest land costs about a third of town land per tile (it has no roads and must be cleared);
    // it gets a little dearer the further the town has spread
    const lp = (typeof Life !== 'undefined' && Life.ready && Life.landPrice) ? Life.landPrice() : 110;
    const coins = Math.max(300, Math.round(CHUNK * CHUNK * lp * 0.35 * (1 + n * 0.03) / 10) * 10);
    return { coins, level: Math.min(MAX_LEVEL, 2 + Math.floor(n * 0.4)) };
  },
  expand(cx, cy) {
    if (!this.chunkBuyable(cx, cy)) return false;
    const c = this.expandCost();
    if (this.s.level < c.level) { Events.emit('toast', { text: `Reach level ${c.level} to expand`, icon: '🔒', bad: true }); return false; }
    if (!this.spendCoins(c.coins)) return false;
    this.s.chunks[cy * CHUNKS + cx] = true;
    this.s.expansions++;
    this.dirtyGrid = true;
    this.spawnObstacles(cx * CHUNK, cy * CHUNK, cx * CHUNK + CHUNK - 1, cy * CHUNK + CHUNK - 1, 7 + Math.floor(Math.random() * 4));
    this.grant({ xp: 20 + this.s.expansions * 5 }, cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2);
    this.progress('expand');
    Events.emit('expanded', { cx, cy });
    return true;
  },

  /* ---------------- barn ---------------- */
  barnUpgradeCost() {
    const n = this.s.barnLv + 1;
    return { coins: 150 * n, mats: { brick: n, bolt: n, paint: n } };
  },
  upgradeBarn() {
    const c = this.barnUpgradeCost();
    if (!this.hasItems(c.mats)) { Events.emit('toast', { text: 'Need more materials', icon: '🧱', bad: true }); return false; }
    if (!this.spendCoins(c.coins)) return false;
    this.takeItems(c.mats);
    this.s.barnLv++;
    this.addXP(10 * this.s.barnLv);
    return true;
  },
  sell(item, n) {
    n = Math.min(n, this.count(item));
    if (n <= 0) return false;
    this.addItem(item, -n);
    this.addCoins(ITEMS[item].price * n);
    this.progress('sell', item, n);
    return true;
  },
  buyMaterialWithGems(item) {
    if (!this.spendGems(4)) return false;
    this.addItem(item, 1); return true;
  },

  /* ---------------- orders ---------------- */
  orderSlots() { return Math.min(9, 3 + Math.floor(this.s.level / 2)); },
  availableItems() {
    const lv = this.s.level;
    const set = new Set();
    for (const c in CROPS) if (CROPS[c].level <= lv) set.add(c);
    for (const b of this.s.buildings) {
      const d = BUILDINGS[b.type];
      if (d.cat === 'factory') for (const r of (RECIPES[b.type] || [])) if (r.level <= lv && ['good', 'animal', 'crop'].includes(ITEMS[r.out].kind)) set.add(r.out);
      if (d.animal) set.add(ANIMALS[d.animal].product);
    }
    return [...set];
  },
  makeOrder() {
    const items = this.availableItems();
    const lv = this.s.level;
    const nItems = Math.min(items.length, 1 + Math.floor(Math.random() * Math.min(3, 1 + lv / 3)));
    const pick = {};
    // weighted towards newer, higher-value items occasionally
    let guard = 0;
    while (Object.keys(pick).length < nItems && guard++ < 50) {
      const it = items[Math.floor(Math.random() * items.length)];
      if (pick[it]) continue;
      const k = ITEMS[it].kind;
      const base = k === 'crop' ? 2 + Math.floor(Math.random() * (3 + lv / 2)) : 1 + Math.floor(Math.random() * Math.min(3, 1 + lv / 4));
      pick[it] = base;
    }
    let val = 0, xp = 0;
    for (const k in pick) { val += ITEMS[k].price * pick[k]; xp += ITEMS[k].xp * pick[k]; }
    const people = ['👩', '👨', '👵', '👴', '👧', '👦', '👩‍🍳', '👨‍🌾', '🧑‍🔧', '👮', '🧑‍🎨', '👷'];
    return {
      id: this.s.nextId++, items: pick,
      coins: Math.round(val * 1.6 + 6), xp: Math.round(xp * 1.5 + 2),
      who: people[Math.floor(Math.random() * people.length)], wait: 0,
    };
  },
  deliverOrder(o) {
    if (o.wait > now()) return false;
    if (!this.hasItems(o.items)) return false;
    this.takeItems(o.items);
    const r = { coins: Math.round(o.coins * (this.hasPolicy('export') ? 1.2 : 1)), xp: o.xp };
    if (Math.random() < 0.3) r[MATERIALS[Math.floor(Math.random() * 3)]] = 1;
    if (Math.random() < 0.06) r.gems = 1;
    const ob = this.s.buildings.find(b => b.type === 'orders');
    this.grant(r, ob ? ob.gx + 1.5 : 22, ob ? ob.gy + 1 : 18);
    this.s.stats.orders++;
    this.progress('orders');
    const i = this.s.orders.indexOf(o);
    const n = this.makeOrder(); n.wait = now() + 12000;
    this.s.orders[i] = n;
    Events.emit('delivered', { order: o, reward: r });
    return true;
  },
  discardOrder(o) {
    const i = this.s.orders.indexOf(o);
    const n = this.makeOrder(); n.wait = now() + 45000;
    this.s.orders[i] = n;
    return true;
  },
  readyOrders() { return this.s.orders.filter(o => o.wait <= now() && this.hasItems(o.items)).length; },

  /* ---------------- quests ---------------- */
  fillQuests() {
    const q = this.s.quests;
    let guard = 0;
    while (q.active.length < 3 && guard++ < 10) {
      let def;
      if (q.script < QUEST_SCRIPT.length) def = Object.assign({}, QUEST_SCRIPT[q.script++]);
      else def = makeRandomQuest(this.s.level, Math.random);
      def.p = 0;
      if (def.t === 'level') def.p = this.s.level;
      if (def.t === 'build' && def.item === 'field') def.p = 0;
      q.active.push(def);
    }
  },
  progress(t, item, n = 1) {
    let changed = false;
    for (const q of this.s.quests.active) {
      if (q.t !== t) continue;
      if (q.item && q.item !== item) continue;
      if (t === 'level') q.p = this.s.level;
      else q.p = Math.min(q.n, q.p + n);
      changed = true;
    }
    if (changed) Events.emit('quests');
  },
  claimQuest(q) {
    if (q.p < q.n) return false;
    this.s.quests.active = this.s.quests.active.filter(x => x !== q);
    this.grant(q.r);
    this.fillQuests();
    Events.emit('quests');
    return true;
  },
  questsReady() { return this.s.quests.active.filter(q => q.p >= q.n).length; },

  /* ---------------- daily ---------------- */
  dayKey(t = now()) { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
  dailyAvailable() { return this.s.daily.last !== this.dayKey(); },
  dailyIndex() {
    const d = this.s.daily;
    const y = this.dayKey(now() - 86400000);
    return d.last === y ? (d.streak + 1) % 7 : 0;
  },
  claimDaily() {
    if (!this.dailyAvailable()) return null;
    const i = this.dailyIndex();
    this.s.daily = { last: this.dayKey(), streak: i };
    const r = DAILY_REWARDS[i];
    this.grant(r);
    return r;
  },

  /* ---------------- tick ---------------- */
  update() {
    const t = now();
    for (const b of this.s.buildings) {
      const d = BUILDINGS[b.type];
      if (b.queue) { if (RECIPES[b.type]) this.factoryTick(b, t); }
      else if (b.stock && d && d.biz) this.bizTick(b, t);   // a modernised shop may have become another kind
    }
    this.treasuryTick(t);
  },
};
