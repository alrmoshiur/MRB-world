/* MRB World — more homes, apartments, farms, factories and shops, for citizens
   and the state; and every state building now finishes by itself. */
'use strict';

/* ---------- new buildings ---------- */
Object.assign(BUILDINGS, {
  // homes (citizens build these on their own land; the state may build them as rentals)
  tinhouse: { name: 'Tin House', cat: 'house', w: 2, h: 2, cost: 50, level: 1, pop: 5, xp: 2, build: 8, desc: 'A simple tin-roof home for 5. The cheapest way to own a house.' },
  duplex: { name: 'Duplex', cat: 'house', w: 2, h: 2, cost: 900, level: 5, pop: 20, xp: 12, build: 30, desc: 'Two floors, two families: home for 20.' },
  apartment: { name: 'Apartment Block', cat: 'house', w: 2, h: 2, cost: 2200, level: 6, pop: 36, xp: 20, build: 60, desc: 'Four floors of flats for 36 people. Landlords rent them out.' },
  highrise: { name: 'High-rise Apartments', cat: 'house', w: 2, h: 2, cost: 6000, level: 10, pop: 70, xp: 40, build: 120, desc: 'Eight floors with a lift: homes for 70.' },
  // farms
  fishery: { name: 'Fish Farm', cat: 'farm', w: 3, h: 3, cost: 260, level: 2, xp: 10, build: 20, desc: 'Ponds full of fish: meat & fish for the town.' },
  goatfarm: { name: 'Goat Farm', cat: 'farm', w: 3, h: 3, cost: 350, level: 3, xp: 12, build: 25, desc: 'Goats give milk and meat. Better with animal feed.' },
  // factories
  oilmill: { name: 'Oil Mill', cat: 'factory', w: 3, h: 3, cost: 500, level: 3, xp: 14, build: 30, desc: 'Presses mustard oil and packs spices (uses grain).' },
  brickfield: { name: 'Brick Kiln', cat: 'factory', w: 3, h: 3, cost: 420, level: 3, xp: 12, build: 30, desc: 'Bricks for every new house and business.' },
  garments: { name: 'Garment Factory', cat: 'factory', w: 3, h: 3, cost: 1800, level: 5, xp: 24, build: 60, desc: 'Sews clothes from cloth. Many jobs.' },
  furniture: { name: 'Furniture Workshop', cat: 'factory', w: 3, h: 3, cost: 1100, level: 5, xp: 18, build: 45, desc: 'Tables, beds and chairs for every home.' },
  // shops & services
  pharmacy: { name: 'Pharmacy', cat: 'business', w: 2, h: 2, cost: 900, level: 4, xp: 14, build: 30, desc: 'Medicines and a doctor’s chamber.' },
  supermarket: { name: 'Supermarket', cat: 'business', w: 2, h: 2, cost: 2400, level: 7, xp: 26, build: 60, desc: 'Oil, spices, soap and toys under one roof.' },
  electronics: { name: 'Electronics Shop', cat: 'business', w: 2, h: 2, cost: 2800, level: 8, xp: 28, build: 60, desc: 'Phones, fans and TVs.' },
  bazaar: { name: 'Bazaar', cat: 'business', w: 3, h: 3, cost: 700, level: 2, xp: 12, build: 30, desc: 'A covered market full of traders.' },
  // community
  clinic: { name: 'Community Clinic', cat: 'community', w: 2, h: 2, cost: 800, level: 3, xp: 14, build: 30, desc: 'Free doctor visits for the neighbourhood.' },
  mosque: { name: 'Mosque', cat: 'community', w: 2, h: 2, cost: 600, level: 2, xp: 12, build: 30, happy: 6, desc: 'A place of prayer. Makes people happier.' },
});
Object.assign(JOBS, {
  fishery: [3, 'Fish Farmer', 620, 0], goatfarm: [2, 'Goat Herder', 600, 0], oilmill: [4, 'Oil Miller', 700, 0], brickfield: [6, 'Brick Maker', 600, 0],
  garments: [8, 'Garment Worker', 680, 0], furniture: [4, 'Carpenter', 820, 0], pharmacy: [2, 'Pharmacist', 1000, 1], supermarket: [5, 'Cashier', 700, 0],
  electronics: [3, 'Electronics Seller', 900, 1], bazaar: [6, 'Trader', 640, 0], clinic: [3, 'Nurse', 1100, 1], mosque: [1, 'Imam', 700, 0],
});
CITIZEN_HOUSES.unshift('tinhouse');
CITIZEN_HOUSES.splice(CITIZEN_HOUSES.indexOf('townhouse') + 1, 0, 'duplex');
for (const t of ['fishery', 'goatfarm', 'oilmill', 'brickfield', 'garments', 'furniture', 'pharmacy', 'supermarket', 'electronics', 'bazaar']) ENT_TYPES.push(t);
Object.assign(PRIVATE_NAMES, { fishery: 'Fish Farm', goatfarm: 'Goat Farm', oilmill: 'Oil Mill', brickfield: 'Brick Kiln', garments: 'Garments', furniture: 'Furniture', pharmacy: 'Pharmacy', supermarket: 'Supermarket', electronics: 'Electronics', bazaar: 'Bazaar' });

/* ---------- the economy: new goods and recipes ---------- */
Object.assign(GOODS, {
  furniture: { n: 'Furniture', i: '🪑', p: 20, perish: 0.01 },
  gadgets: { n: 'Phones & electronics', i: '📱', p: 30, perish: 0.01 },
});
BASKET.push(['furniture', 0.02, 0, 3], ['gadgets', 0.02, 0.01, 3]);
Object.assign(RECIPE, {
  fishery: { out: { meat: 1 } },
  goatfarm: { out: { milk: 0.45, meat: 0.55 }, in: { feed: 0.15 }, feedOpt: true },
  oilmill: { out: { spice: 1 }, in: { grain: 0.4 } },
  brickfield: { out: { bricks: 1 } },
  garments: { out: { clothes: 1 }, in: { cloth: 1.1 } },
  furniture: { out: { furniture: 1 } },
  pharmacy: { out: { health: 1 } },
  supermarket: { out: { spice: 0.4, soap: 0.35, toys: 0.25 } },
  electronics: { out: { gadgets: 1 } },
  bazaar: { out: { street: 1 } },
});
CHAIN.splice(CHAIN.indexOf('feedmill'), 0, 'fishery', 'brickfield', 'furniture', 'pharmacy', 'supermarket', 'electronics', 'bazaar');
CHAIN.splice(CHAIN.indexOf('coop'), 0, 'goatfarm');
CHAIN.splice(CHAIN.indexOf('bakery'), 0, 'oilmill');
CHAIN.splice(CHAIN.indexOf('boutique'), 0, 'garments');
Object.assign(STAGE, { fishery: 'Livestock', goatfarm: 'Livestock', oilmill: 'Processing', brickfield: 'Mining', garments: 'Textiles', furniture: 'Manufacturing', pharmacy: 'Health & education', supermarket: 'Trade', electronics: 'Trade', bazaar: 'Trade' });
DOWNSTREAM.cloth.push('clothes');

/* ---------- art ---------- */
Object.assign(Sprites.art, {
  _apartments(ctx, w, h, o) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#b9c0c7');
    const H = o.floors * o.fh + 10;
    this.box(ctx, 0.25, 0.25, 1.75, 1.75, 0, H, o.wall);
    for (let f = 0; f < o.floors; f++) {
      const z = 12 + f * o.fh;
      for (const c of [0.55, 1.0, 1.45]) { this.windowY(ctx, 1.75, c, z, 0.28, o.fh * 0.5); this.windowX(ctx, 1.75, c, z, 0.28, o.fh * 0.5); }
      if (o.balcony) this.rectY(ctx, 1.75, 0.35, 1.65, z - o.fh * 0.35, z - o.fh * 0.3, 'rgba(255,255,255,.7)');
    }
    this.doorY(ctx, 1.75, 1.0, 0.4, 10);
    this.box(ctx, 0.2, 0.2, 1.8, 1.8, H, H + 5, o.roof);
    if (o.tank) { this.box(ctx, 0.5, 0.5, 0.9, 0.9, H + 5, H + 16, '#3f7fd0'); }
    if (o.lift) this.box(ctx, 1.2, 0.4, 1.6, 0.8, H + 5, H + 14, '#7f8c96');
  },
  tinhouse(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#a9d98a');
    this.box(ctx, 0.45, 0.45, 1.6, 1.6, 0, 20, '#c9a77a');
    this.doorY(ctx, 1.6, 0.85, 0.3, 14, '#3f6fa0');
    this.windowX(ctx, 1.6, 1.0, 11, 0.28, 9);
    this.gable(ctx, 0.45, 0.45, 1.6, 1.6, 20, 12, '#9aa3ab', '#c9a77a', 'x');
    // corrugated lines on the tin roof
    const P = this.P.bind(this);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.7;
    for (let i = 0; i < 6; i++) { const a = P(0.5 + i * 0.2, 0.4, 26), b = P(0.5 + i * 0.2, 1.65, 26); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  },
  duplex(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#9bd77a');
    const wall = '#f3d9c0';
    this.box(ctx, 0.3, 0.3, 1.75, 1.7, 0, 46, wall);
    this.doorY(ctx, 1.7, 0.65, 0.3, 16); this.doorY(ctx, 1.7, 1.35, 0.3, 16);
    for (const z of [12, 34]) { this.windowX(ctx, 1.75, 0.7, z, 0.3, 11); this.windowX(ctx, 1.75, 1.3, z, 0.3, 11); }
    this.windowY(ctx, 1.7, 0.65, 34, 0.3, 11); this.windowY(ctx, 1.7, 1.35, 34, 0.3, 11);
    this.rectY(ctx, 1.7, 0.35, 1.7, 24, 25.5, '#ffffff');
    this.gable(ctx, 0.3, 0.3, 1.75, 1.7, 46, 20, '#5d6d7e', wall, 'x');
  },
  apartment(ctx, w, h) { this.art._apartments.call(this, ctx, w, h, { floors: 4, fh: 20, wall: '#f0e0c8', roof: '#8a6b4f', balcony: true, tank: true }); },
  highrise(ctx, w, h) { this.art._apartments.call(this, ctx, w, h, { floors: 8, fh: 17, wall: '#cfe0ef', roof: '#5d6d7e', balcony: true, lift: true }); },
  fishery(ctx, w, h) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(0.05, 0.05), P(w - 0.05, 0.05), P(w - 0.05, h - 0.05), P(0.05, h - 0.05)], '#a6d47e', 'rgba(0,0,0,.12)');
    for (const [x0, y0, x1, y1] of [[0.25, 0.25, 1.4, 2.75], [1.6, 0.25, 2.75, 1.4], [1.6, 1.6, 2.75, 2.75]]) {
      this.poly(ctx, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], '#7a5a3a');
      this.poly(ctx, [P(x0 + 0.08, y0 + 0.08), P(x1 - 0.08, y0 + 0.08), P(x1 - 0.08, y1 - 0.08), P(x0 + 0.08, y1 - 0.08)], '#4aa3d8');
      ctx.fillStyle = 'rgba(255,255,255,.35)'; const c = P((x0 + x1) / 2, (y0 + y1) / 2); ctx.beginPath(); ctx.ellipse(c[0] - 4, c[1] - 2, 6, 2, 0, 0, 7); ctx.fill();
    }
    this.box(ctx, 1.65, 1.65, 2.1, 2.1, 0, 14, '#e8d2a6');
    this.gable(ctx, 1.65, 1.65, 2.1, 2.1, 14, 8, '#2e86de', '#e8d2a6', 'x');
    this.sign(ctx, 0.8, 2.75, 18, '🐟', 11);
  },
  goatfarm(ctx, w, h) {
    this.art._pen.call(this, ctx, w, h, { ground: '#b7d77e', shed: '#d9b58c', roof: '#6b4630', troughFill: '#c9e3a0' });
    this.art._fence.call(this, ctx, w, h, true);
    this.sign(ctx, 1.5, 2.8, 20, '🐐', 11);
  },
  oilmill(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#f6e08a', roofCol: '#8a6d1f', chimney: '#7a6a5a', awning: ['#ffffff', '#c9a227'], emoji: '🫙', sx: 1.5, sy: 2.65, sz: 44 }); },
  brickfield(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#c9a27a');
    const P = this.P.bind(this);
    for (let i = 0; i < 4; i++) this.box(ctx, 0.3 + i * 0.35, 1.9, 0.6 + i * 0.35, 2.6, 0, 8 + (i % 2) * 4, '#b5523b', { noAO: true });
    this.box(ctx, 1.7, 0.5, 2.6, 1.4, 0, 22, '#8e3b2f');
    this.cylinder(ctx, ...P(2.15, 0.95, 22), 9, 40, '#7a3a2a');
    this.sign(ctx, 1.0, 2.7, 22, '🧱', 11);
  },
  garments(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#e4ecf5', roofCol: '#3f5f8a', roof: 'flat', height: 40, emoji: '👔', door: '#3f5f8a', sx: 1.5, sy: 2.65, sz: 50 }); },
  furniture(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#d9b48a', roofCol: '#6b4630', chimney: '#5a4a3a', emoji: '🪑', sx: 1.5, sy: 2.65, sz: 44 }); },
  pharmacy(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#ffffff', roofCol: '#27ae60', awning: ['#ffffff', '#27ae60'], emoji: '💊', board: '#eafaf0' }); },
  supermarket(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#fdf2d0', roofCol: '#e67e22', awning: ['#ffffff', '#e67e22'], emoji: '🏪', height: 36, board: '#fff6e0' }); },
  electronics(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#dfe6ee', roofCol: '#2c3e50', awning: ['#ffffff', '#3498db'], emoji: '📱', board: '#eef5fb', door: '#2c3e50' }); },
  bazaar(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#e2cfa6');
    const cols = [['#e74c3c', '#ffffff'], ['#2e86de', '#ffffff'], ['#27ae60', '#ffffff'], ['#f39c12', '#ffffff']];
    let k = 0;
    for (const y of [0.7, 1.9]) for (const x of [0.6, 1.9]) {
      const [c1, c2] = cols[k++ % 4];
      this.box(ctx, x - 0.4, y - 0.35, x + 0.4, y + 0.35, 0, 8, '#b07a43', { noAO: true });
      this.box(ctx, x - 0.45, y - 0.4, x + 0.45, y + 0.4, 20, 22, c1, { noAO: true, top: c2 });
      for (const [dx, dy] of [[-0.4, -0.35], [0.4, -0.35], [-0.4, 0.35], [0.4, 0.35]]) this.box(ctx, x + dx - 0.03, y + dy - 0.03, x + dx + 0.03, y + dy + 0.03, 0, 20, '#6b4630', { noAO: true, noTop: true });
    }
    this.sign(ctx, 1.5, 2.8, 26, '🛍️', 12);
  },
  clinic(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#ffffff', roofCol: '#c0392b', roof: 'hip', emoji: '🏥', height: 30 }); },
  mosque(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#d9e6d0');
    const P = this.P.bind(this);
    this.box(ctx, 0.3, 0.35, 1.5, 1.65, 0, 26, '#f4f1e8');
    this.doorY(ctx, 1.65, 0.9, 0.35, 18, '#2e7d32');
    this.windowX(ctx, 1.5, 1.0, 14, 0.3, 11);
    const c = P(0.9, 1.0, 26);
    this.dome(ctx, c[0], c[1], 17, '#2e9d5a', false);
    const m = P(1.75, 0.55, 0);
    this.cylinder(ctx, m[0], m[1], 4.5, 58, '#f4f1e8');
    const t = P(1.75, 0.55, 58); ctx.fillStyle = '#2e9d5a'; ctx.beginPath(); ctx.moveTo(t[0] - 5, t[1]); ctx.lineTo(t[0], t[1] - 12); ctx.lineTo(t[0] + 5, t[1]); ctx.fill();
  },
});
// gardens around the new family homes, like the others
(function yards() {
  const S = Sprites;
  for (const [type, seed] of [['tinhouse', 8], ['duplex', 9]]) {
    const orig = S.art[type];
    S.art[type] = function (ctx, w, h, ...rest) {
      const keepPad = this.pad;
      this.pad = (c, ww, hh) => this.yard(c, ww, hh);
      try { orig.call(this, ctx, w, h, ...rest); } finally { this.pad = keepPad; }
      if (this.yardFront) this.yardFront(ctx, w, h, seed);
    };
  }
})();

/* ---------- state buildings finish by themselves ---------- */
const Builds = {
  finish() {
    if (!Life.ready) return;
    const m = Life.month(), now = Date.now();
    for (const b of Game.s.buildings) {
      if (b.cons === undefined || b.owner) continue;          // citizens' buildings are finished by their owners
      const done = b.consM != null ? m >= b.consM : now >= b.cons;
      if (!done) continue;
      delete b.cons; delete b.consM;
      const d = BUILDINGS[b.type];
      if (d.cat === 'house') b.rentAt = now;
      Life.buildIndex();
      if (!Life.quiet) {
        Life.addNews('opened', `The state ${d.name.toLowerCase()} is finished and open. 🏛️`, []);
        Events.emit('toast', { text: `${d.name} is open`, icon: '🏛️' });
        Render.burst(b.gx + d.w / 2, b.gy + d.h / 2, 'confetti', 16);
      }
      Events.emit('built', b);
    }
  },
};
(function wireBuilds() {
  const baseGU = Game.update;
  Game.update = function () { baseGU.call(this); Builds.finish(); };
  const baseStep = Life.step;
  Life.step = function () { baseStep.call(this); Builds.finish(); };
})();
