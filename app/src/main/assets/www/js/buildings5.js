/* MRB World — thirteen more businesses and factories for citizens to open
   (and the state to build): a laundry, a bank & microfinance office, a biryani
   house, a cyber café, a car garage, an optician, a wedding & community hall,
   a plastic goods factory, a paper mill, a soft drinks bottling plant, a steel
   re-rolling mill, a cosmetics factory and a solar panel factory.
   New goods join the market: laundry, banking, repairs, plastic goods, paper,
   soft drinks and steel. */
'use strict';

Object.assign(BUILDINGS, {
  laundry: { name: 'Laundry & Dry Cleaners', cat: 'business', w: 2, h: 2, cost: 380, level: 3, xp: 8, build: 15, desc: 'Washing, ironing and dry cleaning for busy families.' },
  biryani: { name: 'Biryani House', cat: 'business', w: 2, h: 2, cost: 850, level: 4, xp: 12, build: 20, desc: 'Kacchi biryani, tehari and kebabs. Uses rice and meat.' },
  microfinance: { name: 'Bank & Microfinance', cat: 'business', w: 2, h: 2, cost: 1500, level: 5, xp: 16, build: 30, desc: 'Savings, small loans and money transfers.' },
  cybercafe: { name: 'Cyber Café & Gaming', cat: 'business', w: 2, h: 2, cost: 900, level: 6, xp: 12, build: 20, desc: 'Internet, printing, online forms and games.' },
  garage: { name: 'Car Garage & Workshop', cat: 'business', w: 2, h: 2, cost: 1200, level: 6, xp: 14, build: 25, desc: 'Repairs cars, motorbikes and rickshaws.' },
  optician: { name: 'Optician', cat: 'business', w: 2, h: 2, cost: 1300, level: 7, xp: 14, build: 25, desc: 'Eye tests and glasses.' },
  hall: { name: 'Wedding & Community Hall', cat: 'business', w: 3, h: 3, cost: 4200, level: 8, xp: 24, build: 45, desc: 'Weddings, holud, receptions and meetings.' },
  plasticworks: { name: 'Plastic Goods Factory', cat: 'factory', w: 3, h: 3, cost: 2000, level: 6, xp: 18, build: 40, desc: 'Buckets, chairs, pipes and household goods.' },
  papermill: { name: 'Paper Mill', cat: 'factory', w: 3, h: 3, cost: 2800, level: 7, xp: 20, build: 45, desc: 'Paper for exercise books, printers and packaging (uses jute & cotton).' },
  bottling: { name: 'Soft Drinks Bottling Plant', cat: 'factory', w: 3, h: 3, cost: 3800, level: 8, xp: 22, build: 50, desc: 'Fizzy drinks and bottled water (uses sugar).' },
  steelmill: { name: 'Steel Re-rolling Mill', cat: 'factory', w: 3, h: 3, cost: 5400, level: 10, xp: 26, build: 60, desc: 'Steel rods for every new building. Many jobs.' },
  cosmetics: { name: 'Cosmetics Factory', cat: 'factory', w: 3, h: 3, cost: 6200, level: 11, xp: 26, build: 55, desc: 'Creams, shampoo and soap.' },
  solarworks: { name: 'Solar Panel Factory', cat: 'factory', w: 3, h: 3, cost: 9000, level: 14, xp: 32, build: 70, desc: 'Solar panels, batteries and lamps.' },
});
Object.assign(JOBS, {
  laundry: [2, 'Laundry Worker', 560, 0], biryani: [4, 'Cook & Waiter', 640, 0], microfinance: [4, 'Bank Officer', 1100, 2], cybercafe: [2, 'Cyber Café Operator', 700, 1],
  garage: [3, 'Mechanic', 760, 0], optician: [2, 'Optician', 1050, 2], hall: [6, 'Event Staff', 620, 0],
  plasticworks: [8, 'Plastic Moulder', 650, 0], papermill: [9, 'Paper Mill Worker', 680, 0], bottling: [10, 'Bottling Worker', 700, 0],
  steelmill: [14, 'Steel Worker', 820, 0], cosmetics: [10, 'Cosmetics Worker', 760, 1], solarworks: [12, 'Solar Technician', 980, 1],
});
const NEW_ENTS5 = ['laundry', 'biryani', 'microfinance', 'cybercafe', 'garage', 'optician', 'hall', 'plasticworks', 'papermill', 'bottling', 'steelmill', 'cosmetics', 'solarworks'];
for (const t of NEW_ENTS5) ENT_TYPES.push(t);
Object.assign(PRIVATE_NAMES, {
  laundry: 'Laundry', biryani: 'Biryani House', microfinance: 'Bank', cybercafe: 'Cyber Café', garage: 'Motors', optician: 'Opticals', hall: 'Convention Hall',
  plasticworks: 'Plastics', papermill: 'Paper Mills', bottling: 'Beverages', steelmill: 'Steel', cosmetics: 'Cosmetics', solarworks: 'Solar',
});

/* ---------- goods ---------- */
Object.assign(GOODS, {
  laundry: { n: 'Laundry', i: '🧺', p: 1.5, perish: 1, svc: 1 },
  finance: { n: 'Banking & loans', i: '🏦', p: 4, perish: 1, svc: 1 },
  repair: { n: 'Vehicle repairs', i: '🔧', p: 4, perish: 1, svc: 1 },
  plastics: { n: 'Plastic goods', i: '🪣', p: 4, perish: 0.02 },
  paper: { n: 'Paper', i: '📄', p: 3, perish: 0.03 },
  drinks: { n: 'Soft drinks', i: '🥤', p: 2, perish: 0.05 },
  steel: { n: 'Steel', i: '🔩', p: 14, perish: 0.01 },
});
BASKET.push(['laundry', 0.15, 0.05, 2], ['finance', 0.08, 0, 2], ['plastics', 0.08, 0.04, 2], ['paper', 0.04, 0.15, 2],
  ['drinks', 0.25, 0.25, 3], ['repair', 0.05, 0, 3], ['steel', 0.015, 0, 3]);
Object.assign(RECIPE, {
  laundry: { out: { laundry: 1 } },
  biryani: { out: { meals: 1 }, in: { meat: 0.08, grain: 0.15 } },
  microfinance: { out: { finance: 1 } },
  cybercafe: { out: { digital: 0.6, leisure: 0.4 } },
  garage: { out: { repair: 1 } },
  optician: { out: { health: 1 } },
  hall: { out: { leisure: 0.6, meals: 0.4 } },
  plasticworks: { out: { plastics: 1 } },
  papermill: { out: { paper: 1 }, in: { cotton: 0.1 } },
  bottling: { out: { drinks: 1 }, in: { sugar: 0.12 } },
  steelmill: { out: { steel: 1 } },
  cosmetics: { out: { care: 0.5, soap: 0.5 } },
  solarworks: { out: { gadgets: 1 } },
});
CHAIN.splice(CHAIN.indexOf('feedmill'), 0, 'laundry', 'biryani', 'microfinance', 'cybercafe', 'garage', 'optician', 'hall', 'papermill', 'bottling');
CHAIN.splice(CHAIN.indexOf('cafe'), 0, 'plasticworks', 'steelmill', 'cosmetics', 'solarworks');
Object.assign(STAGE, {
  laundry: 'Services', biryani: 'Food service', microfinance: 'Services', cybercafe: 'Leisure', garage: 'Services', optician: 'Health & education', hall: 'Leisure',
  plasticworks: 'Manufacturing', papermill: 'Processing', bottling: 'Processing', steelmill: 'Manufacturing', cosmetics: 'Manufacturing', solarworks: 'Manufacturing',
});
(DOWNSTREAM.sugar = DOWNSTREAM.sugar || []).push('drinks');
(DOWNSTREAM.cotton = DOWNSTREAM.cotton || []).push('paper');
if (typeof CHAIN_VIEW !== 'undefined') {
  CHAIN_VIEW[2][1].push('paper', 'drinks');
  CHAIN_VIEW[3][1].push('plastics', 'steel');
  CHAIN_VIEW[4][1].push('laundry', 'finance', 'repair');
}
if (typeof PRODUCER_NAME !== 'undefined') for (const t of NEW_ENTS5) PRODUCER_NAME[t] = BUILDINGS[t].name;

/* ---------- art ---------- */
Object.assign(Sprites.art, {
  laundry(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#e8f4fd', roofCol: '#5dade2', awning: ['#ffffff', '#5dade2'], emoji: '🧺', board: '#f2faff',
      extra(c, x1) {
        // a washing line with clothes
        const P = this.P.bind(this), a = P(x1 + 0.05, 0.4, 14), b = P(x1 + 0.05, 1.5, 14);
        c.strokeStyle = '#7f8c8d'; c.lineWidth = 1; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
        const cols = ['#e74c3c', '#f1c40f', '#2ecc71', '#9b59b6'];
        for (let i = 0; i < 4; i++) { const p = P(x1 + 0.05, 0.55 + i * 0.25, 14); c.fillStyle = cols[i]; c.fillRect(p[0] - 2.5, p[1], 5, 6); }
      } });
  },
  biryani(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#fff0d4', roofCol: '#b03a2e', awning: ['#ffe082', '#b03a2e'], emoji: '🍛', board: '#fff7e6', door: '#6e2c00',
      extra(c, x1, y1) {
        // a big biryani pot on the fire out front
        const p = this.P(x1 - 0.1, y1 + 0.12, 0);
        c.fillStyle = '#e67e22'; c.beginPath(); c.ellipse(p[0], p[1], 6, 3, 0, 0, 7); c.fill();
        c.fillStyle = '#7f8c8d'; c.beginPath(); c.ellipse(p[0], p[1] - 6, 7, 3.5, 0, 0, 7); c.fill(); c.fillRect(p[0] - 7, p[1] - 6, 14, 5);
        c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(p[0] + 2, p[1] - 13, 3, 0, 7); c.arc(p[0] - 1, p[1] - 17, 2.4, 0, 7); c.fill();
      } });
  },
  microfinance(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#f4f6f7', roofCol: '#1e8449', emoji: '🏦', board: '#e9f7ef', height: 38, door: '#145a32',
      extra(c, x1, y1) { for (const x of [0.4, 0.75]) this.box(c, x, y1 - 0.02, x + 0.07, y1 + 0.05, 0, 30, '#ffffff', { noAO: true, noTop: true }); } });
  },
  cybercafe(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#2c3e50', roofCol: '#8e44ad', awning: ['#9b59b6', '#2c3e50'], emoji: '💻', board: '#f4ecf7', door: '#111' }); },
  garage(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#b9bcc0');
    this.box(ctx, 0.2, 0.25, 1.8, 1.4, 0, 28, '#d5d8dc');
    for (const x of [0.35, 1.05]) { this.rectY(ctx, 1.4, x, x + 0.6, 0, 22, '#f2f2f2'); this.rectY(ctx, 1.4, x + 0.04, x + 0.56, 0, 20, '#566573'); for (let z = 4; z < 20; z += 4) this.rectY(ctx, 1.4, x + 0.04, x + 0.56, z, z + 0.6, 'rgba(0,0,0,.25)', 'transparent'); }
    this.box(ctx, 0.15, 0.2, 1.85, 1.45, 28, 32, '#e67e22');
    // a car waiting for repair
    this.box(ctx, 0.5, 1.55, 1.2, 1.85, 2, 9, '#2980b9', { noAO: true });
    this.box(ctx, 0.65, 1.58, 1.05, 1.82, 9, 14, '#aed6f1', { noAO: true });
    this.sign(ctx, 1.0, 1.4, 42, '🔧', 11);
  },
  optician(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#fdfefe', roofCol: '#2471a3', awning: ['#ffffff', '#2471a3'], emoji: '👓', board: '#ebf5fb' }); },
  hall(ctx, w, h) {
    this.art._civic.call(this, ctx, w, h, { wall: '#fdebd0', roofCol: '#c0392b', roof: 'flat', emoji: '💐', height: 44, door: '#7b241c',
      extra(c, hgt) {
        // strings of fairy lights for a wedding
        const P = this.P.bind(this); const cols = ['#f1c40f', '#e74c3c', '#2ecc71', '#3498db'];
        for (let i = 0; i < 14; i++) { const p = P(0.35 + i * 0.17, 2.72, hgt - 4 - Math.sin(i / 13 * Math.PI) * 6); c.fillStyle = cols[i % 4]; c.beginPath(); c.arc(p[0], p[1], 1.6, 0, 7); c.fill(); }
      } });
  },
  plasticworks(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#d6eaf8', roofCol: '#2e86c1', roof: 'flat', chimney: '#85929e', awning: ['#ffffff', '#2e86c1'], emoji: '🪣', sx: 1.5, sy: 2.65, sz: 46 }); },
  papermill(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#f9f3e3', roofCol: '#7e5109', chimney: '#717d7e', emoji: '📄', sx: 1.5, sy: 2.65, sz: 46,
      extra(c) { for (let i = 0; i < 3; i++) this.box(c, 2.75, 0.5 + i * 0.35, 2.95, 0.78 + i * 0.35, 0, 6 + i * 2, '#fdfefe', { noAO: true }); } });
  },
  bottling(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#fadbd8', roofCol: '#c0392b', roof: 'flat', awning: ['#ffffff', '#e74c3c'], emoji: '🥤', sx: 1.5, sy: 2.65, sz: 48,
      extra(c) {
        // two tall tanks
        const P = this.P.bind(this);
        for (const [x, y] of [[0.7, 0.7], [1.3, 0.6]]) { const b = P(x, y, 0); c.fillStyle = '#d5dbdb'; c.fillRect(b[0] - 9, b[1] - 60, 18, 60); c.beginPath(); c.ellipse(b[0], b[1] - 60, 9, 4.5, 0, 0, 7); c.fillStyle = '#ecf0f1'; c.fill(); }
      } });
  },
  steelmill(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#7f8c8d', roofCol: '#34495e', roof: 'flat', chimney: '#4d5656', emoji: '🔩', door: '#2c3e50', height: 40, sx: 1.5, sy: 2.65, sz: 52,
      extra(c) { const P = this.P.bind(this); c.strokeStyle = '#a04000'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { const a = P(2.78, 0.5 + k * 0.08, 2 + k * 1.5), b = P(2.78, 1.6 + k * 0.08, 2 + k * 1.5); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } } });
  },
  cosmetics(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#fdedf5', roofCol: '#af7ac5', roof: 'flat', awning: ['#ffffff', '#d2b4de'], emoji: '🧴', sx: 1.5, sy: 2.65, sz: 46 }); },
  solarworks(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#eaf2f8', roofCol: '#1b2631', roof: 'flat', emoji: '☀️', sx: 1.5, sy: 2.65, sz: 50,
      extra(c) {
        // solar panels on the roof
        const P = this.P.bind(this);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
          const x0 = 0.45 + i * 0.55, y0 = 0.55 + j * 1.0;
          this.poly(c, [P(x0, y0, 40), P(x0 + 0.45, y0, 40), P(x0 + 0.45, y0 + 0.8, 46), P(x0, y0 + 0.8, 46)], '#1f618d', 'rgba(255,255,255,.35)');
        }
      } });
  },
});
