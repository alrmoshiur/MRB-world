/* MRB World — ten more businesses for citizens to open (and the state to build):
   a tea factory, a shoe factory, a hardware store, a kindergarten, a beauty
   salon & barber, a mobile phone shop, a filling station, a courier &
   delivery company, a dental clinic and a travel agency. New goods join the
   market: tea, shoes, salon care, deliveries and fuel. */
'use strict';

Object.assign(BUILDINGS, {
  teafactory: { name: 'Tea Factory', cat: 'factory', w: 3, h: 3, cost: 1200, level: 4, xp: 16, build: 40, desc: 'Withers, rolls and packs tea leaves. Tea for every home.' },
  shoefactory: { name: 'Shoe Factory', cat: 'factory', w: 3, h: 3, cost: 2400, level: 6, xp: 22, build: 55, desc: 'Leather and canvas shoes, from local hides.' },
  salon: { name: 'Beauty Salon & Barber', cat: 'business', w: 2, h: 2, cost: 300, level: 2, xp: 8, build: 15, desc: 'Haircuts, shaves and beauty care.' },
  hardware: { name: 'Hardware Store', cat: 'business', w: 2, h: 2, cost: 550, level: 3, xp: 10, build: 20, desc: 'Cement, pipes, paint and tools for builders.' },
  kindergarten: { name: 'Kindergarten', cat: 'business', w: 2, h: 2, cost: 600, level: 3, xp: 10, build: 20, desc: 'A playful first school for little children.' },
  phoneshop: { name: 'Mobile Phone Shop', cat: 'business', w: 2, h: 2, cost: 1100, level: 5, xp: 14, build: 25, desc: 'Phones, SIM cards, mobile money and repairs.' },
  petrolpump: { name: 'Filling Station', cat: 'business', w: 2, h: 2, cost: 2600, level: 6, xp: 22, build: 45, desc: 'Petrol, diesel and gas for cars and motorbikes.' },
  courier: { name: 'Courier & Delivery', cat: 'business', w: 2, h: 2, cost: 1800, level: 7, xp: 20, build: 40, desc: 'Parcels and home delivery across the town.' },
  dental: { name: 'Dental Clinic', cat: 'business', w: 2, h: 2, cost: 2200, level: 8, xp: 22, build: 45, desc: 'Check-ups, fillings and braces.' },
  travelagency: { name: 'Travel Agency', cat: 'business', w: 2, h: 2, cost: 1600, level: 9, xp: 20, build: 35, desc: 'Bus and air tickets, holidays and Hajj packages.' },
});
Object.assign(JOBS, {
  teafactory: [8, 'Tea Worker', 620, 0], shoefactory: [9, 'Shoe Maker', 700, 0], salon: [2, 'Barber & Beautician', 600, 0], hardware: [3, 'Hardware Seller', 680, 0],
  kindergarten: [3, 'Kindergarten Teacher', 820, 1], phoneshop: [2, 'Phone Seller & Technician', 760, 1], petrolpump: [4, 'Pump Attendant', 640, 0],
  courier: [6, 'Delivery Rider', 680, 0], dental: [3, 'Dentist & Assistant', 1400, 2], travelagency: [3, 'Travel Agent', 900, 1],
});
const NEW_ENTS4 = ['teafactory', 'shoefactory', 'salon', 'hardware', 'kindergarten', 'phoneshop', 'petrolpump', 'courier', 'dental', 'travelagency'];
for (const t of NEW_ENTS4) ENT_TYPES.push(t);
Object.assign(PRIVATE_NAMES, {
  teafactory: 'Tea Estate', shoefactory: 'Footwear', salon: 'Salon', hardware: 'Hardware', kindergarten: 'Kindergarten', phoneshop: 'Telecom',
  petrolpump: 'Filling Station', courier: 'Courier', dental: 'Dental Care', travelagency: 'Tours & Travels',
});

/* ---------- goods ---------- */
Object.assign(GOODS, {
  tea: { n: 'Tea', i: '🍵', p: 3, perish: 0.05 },
  shoes: { n: 'Shoes', i: '👞', p: 12, perish: 0.02 },
  care: { n: 'Salon & beauty care', i: '💇', p: 2, perish: 1, svc: 1 },
  delivery: { n: 'Courier & delivery', i: '📦', p: 3, perish: 1, svc: 1 },
  fuel: { n: 'Fuel', i: '⛽', p: 5, perish: 0.02 },
});
BASKET.push(['tea', 0.25, 0.02, 1], ['shoes', 0.06, 0.08, 2], ['care', 0.3, 0.1, 3], ['delivery', 0.15, 0, 3], ['fuel', 0.12, 0, 3]);
Object.assign(RECIPE, {
  teafactory: { out: { tea: 1 } },
  shoefactory: { out: { shoes: 1 }, in: { meat: 0.12 } },
  salon: { out: { care: 1 } },
  hardware: { out: { bricks: 1 } },
  kindergarten: { out: { schooling: 1 } },
  phoneshop: { out: { gadgets: 0.5, digital: 0.5 } },
  petrolpump: { out: { fuel: 1 } },
  courier: { out: { delivery: 1 } },
  dental: { out: { health: 1 } },
  travelagency: { out: { leisure: 1 } },
});
CHAIN.splice(CHAIN.indexOf('feedmill'), 0, 'teafactory', 'salon', 'hardware', 'kindergarten', 'phoneshop', 'petrolpump', 'courier', 'dental', 'travelagency');
CHAIN.splice(CHAIN.indexOf('cafe'), 0, 'shoefactory');
Object.assign(STAGE, {
  teafactory: 'Processing', shoefactory: 'Manufacturing', salon: 'Services', hardware: 'Trade', kindergarten: 'Health & education', phoneshop: 'Trade',
  petrolpump: 'Trade', courier: 'Services', dental: 'Health & education', travelagency: 'Leisure',
});
(DOWNSTREAM.meat = DOWNSTREAM.meat || []).push('shoes');
if (typeof CHAIN_VIEW !== 'undefined') {
  CHAIN_VIEW[2][1].push('tea');
  CHAIN_VIEW[3][1].push('shoes', 'fuel');
  CHAIN_VIEW[4][1].push('care', 'delivery');
}
if (typeof PRODUCER_NAME !== 'undefined') Object.assign(PRODUCER_NAME, {
  teafactory: 'Tea Factory', shoefactory: 'Shoe Factory', salon: 'Beauty Salon & Barber', hardware: 'Hardware Store', kindergarten: 'Kindergarten',
  phoneshop: 'Mobile Phone Shop', petrolpump: 'Filling Station', courier: 'Courier & Delivery', dental: 'Dental Clinic', travelagency: 'Travel Agency',
});

/* ---------- art ---------- */
Object.assign(Sprites.art, {
  teafactory(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#eef3e2', roofCol: '#2e7d32', chimney: '#6d6d6d', emoji: '🍵', sx: 1.5, sy: 2.65, sz: 46,
      extra(c) {
        // rows of tea bushes along the front
        const P = this.P.bind(this);
        for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const p = P(2.78 + r * 0.1, 0.35 + i * 0.4, 0); c.fillStyle = r ? '#2e8b3e' : '#3fae4f'; c.beginPath(); c.ellipse(p[0], p[1] - 3, 5, 3.2, 0, 0, 7); c.fill(); }
      } });
  },
  shoefactory(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#e9d6c0', roofCol: '#5d4037', chimney: '#6d4c41', awning: ['#ffffff', '#8d6e63'], emoji: '👞', sx: 1.5, sy: 2.65, sz: 44 }); },
  salon(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#fde2ef', roofCol: '#d63384', awning: ['#ffffff', '#e75fa3'], emoji: '💇', board: '#fff0f7',
      extra(c, x1, y1) {
        // barber pole
        const p = this.P(x1 - 0.1, y1 + 0.05, 0);
        c.fillStyle = '#ffffff'; c.fillRect(p[0] - 1.6, p[1] - 18, 3.2, 14);
        c.fillStyle = '#e53935'; for (let k = 0; k < 4; k++) c.fillRect(p[0] - 1.6, p[1] - 17 + k * 3.5, 3.2, 1.4);
        c.fillStyle = '#1e88e5'; c.beginPath(); c.arc(p[0], p[1] - 19, 2, 0, 7); c.fill();
      } });
  },
  hardware(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#e3e3e3', roofCol: '#7f8c8d', awning: ['#ffffff', '#f39c12'], emoji: '🔨', board: '#fff3d6',
      extra(c, x1, y1) {
        for (let i = 0; i < 3; i++) this.box(c, 0.4 + i * 0.28, y1 + 0.05, 0.62 + i * 0.28, y1 + 0.22, 0, 4 + i * 2, '#b0b0b0', { noAO: true });
        const P = this.P.bind(this); c.strokeStyle = '#2e86de'; c.lineWidth = 2; for (let k = 0; k < 3; k++) { const a = P(1.3, y1 + 0.08 + k * 0.05, 2 + k * 2), b = P(1.65, y1 + 0.08 + k * 0.05, 2 + k * 2); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
      } });
  },
  kindergarten(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#fff6c2', roofCol: '#ff7043', roof: 'gable', emoji: '🧸', height: 26,
      extra(c, x1, y1) {
        const P = this.P.bind(this);
        // a little slide and a swing in the yard
        this.box(c, x1 + 0.02, 0.35, x1 + 0.18, 0.55, 0, 12, '#29b6f6', { noAO: true });
        c.fillStyle = '#ffca28'; c.beginPath(); c.moveTo(...P(x1 + 0.1, 0.55, 12)); c.lineTo(...P(x1 + 0.1, 1.0, 0)); c.lineTo(...P(x1 + 0.18, 1.0, 0)); c.lineTo(...P(x1 + 0.18, 0.55, 12)); c.fill();
        c.strokeStyle = '#8d6e63'; c.lineWidth = 1.4; const a = P(x1 + 0.12, 1.25, 16), b = P(x1 + 0.12, 1.65, 16); c.beginPath(); c.moveTo(...P(x1 + 0.12, 1.25, 0)); c.lineTo(...a); c.lineTo(...b); c.lineTo(...P(x1 + 0.12, 1.65, 0)); c.stroke();
      } });
  },
  phoneshop(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#eaf2ff', roofCol: '#1f6feb', awning: ['#ffffff', '#1f6feb'], emoji: '📲', board: '#eef5ff', door: '#1f3a5a' }); },
  petrolpump(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#c9ccd1');
    const P = this.P.bind(this);
    // kiosk at the back
    this.box(ctx, 0.25, 0.25, 0.95, 0.95, 0, 20, '#ffffff');
    this.rectY(ctx, 0.95, 0.35, 0.85, 4, 16, '#8fd3f5');
    this.box(ctx, 0.22, 0.22, 0.98, 0.98, 20, 23, '#e53935');
    // pumps
    for (const [x, y] of [[1.25, 1.0], [1.25, 1.55]]) { this.box(ctx, x - 0.1, y - 0.12, x + 0.1, y + 0.12, 0, 14, '#e53935', { noAO: true }); this.rectY(ctx, y + 0.12, x - 0.07, x + 0.07, 8, 12, '#222'); }
    // canopy on four pillars
    for (const [x, y] of [[1.0, 0.75], [1.75, 0.75], [1.0, 1.85], [1.75, 1.85]]) this.box(ctx, x - 0.04, y - 0.04, x + 0.04, y + 0.04, 0, 30, '#bdc3c7', { noAO: true, noTop: true });
    this.box(ctx, 0.9, 0.65, 1.85, 1.95, 30, 35, '#ffffff', { noAO: true });
    this.rectY(ctx, 1.95, 0.9, 1.85, 30, 35, '#e53935');
    this.sign(ctx, 1.4, 1.95, 44, '⛽', 11);
  },
  courier(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#fff3d6', roofCol: '#e67e22', emoji: '📦', board: '#fff8e8', door: '#8e5a1f',
      extra(c, x1, y1) {
        // a delivery van
        this.box(c, x1 + 0.02, 0.35, x1 + 0.22, 1.05, 0, 10, '#f39c12', { noAO: true });
        this.box(c, x1 + 0.02, 1.05, x1 + 0.22, 1.3, 0, 7, '#2c3e50', { noAO: true });
        // parcels
        for (let i = 0; i < 3; i++) this.box(c, 0.45 + i * 0.2, y1 + 0.05, 0.6 + i * 0.2, y1 + 0.2, 0, 5 + (i % 2) * 3, '#c8a165', { noAO: true });
      } });
  },
  dental(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#ffffff', roofCol: '#00a8b5', emoji: '🦷', board: '#e6fbfc', height: 36, door: '#00727b' }); },
  travelagency(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#e0f7fa', roofCol: '#0097a7', awning: ['#ffffff', '#00bcd4'], emoji: '✈️', board: '#f0fdff' }); },
});

/* the old farm-game factory screen only knows its classic recipes: the newer factories
   (citizen-built, or run by the state) open the business / state panel instead */
(function guardFactories() {
  const base = UI.openFactory;
  UI.openFactory = function (b) {
    if (!b || !RECIPES[b.type] || !RECIPES[b.type].length) return this.openBuilding(b);
    return base.call(this, b);
  };
  const baseCollect = Game.collectFactory;
  Game.collectFactory = function (b) { if (!RECIPES[b.type]) return; return baseCollect.call(this, b); };
})();
