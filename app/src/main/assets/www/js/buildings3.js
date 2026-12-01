/* MRB World — better homes, modern factories and new kinds of business.
   Citizens build them on their own land (or buy them from other citizens);
   the government can build any of them too. New goods join the market:
   biscuits & snacks, medicines, bicycles & motorbikes, books & stationery,
   and internet & mobile services. */
'use strict';

/* ---------- buildings ---------- */
Object.assign(BUILDINGS, {
  // homes
  rowhouse: { name: 'Brick Row House', cat: 'house', w: 2, h: 2, cost: 420, costGrow: 80, level: 3, pop: 12, xp: 8, build: 18, desc: 'Three brick homes in a row, with a roof terrace: home for 12.' },
  familyhome: { name: 'Two-storey Family Home', cat: 'house', w: 2, h: 2, cost: 1500, costGrow: 200, level: 7, pop: 16, xp: 14, build: 40, desc: 'A spacious home with a garden, balcony and car porch.' },
  smarthome: { name: 'Smart Eco Home', cat: 'house', w: 2, h: 2, cost: 3800, costGrow: 400, level: 12, pop: 18, xp: 26, build: 70, desc: 'Solar roof, rain-water tank and a green wall. Low bills, high comfort.' },
  luxuryvilla: { name: 'Luxury Villa', cat: 'house', w: 2, h: 2, cost: 9000, costGrow: 900, level: 15, pop: 14, xp: 40, build: 110, desc: 'Marble, a swimming pool and palm trees: the home of the town’s richest.' },
  condo: { name: 'Condominium Tower', cat: 'house', w: 2, h: 2, cost: 18000, costGrow: 1800, level: 18, pop: 140, xp: 70, build: 200, desc: 'Fourteen floors of flats with a rooftop garden. Landlords rent them out.' },
  // factories
  jutemill: { name: 'Jute Mill', cat: 'factory', w: 3, h: 3, cost: 1300, level: 4, xp: 18, build: 45, desc: 'Spins jute and cotton into sacks and cloth. Many jobs.' },
  foodfactory: { name: 'Food Processing Plant', cat: 'factory', w: 3, h: 3, cost: 2200, level: 5, xp: 22, build: 55, desc: 'Biscuits, noodles and snacks from local grain and sugar.' },
  printing: { name: 'Printing Press', cat: 'factory', w: 3, h: 3, cost: 1600, level: 6, xp: 20, build: 45, desc: 'Prints books, exercise books and newspapers.' },
  cementplant: { name: 'Cement Factory', cat: 'factory', w: 3, h: 3, cost: 3600, level: 8, xp: 30, build: 70, desc: 'Cement and concrete for every new building. Big silos, many jobs.' },
  pharmafactory: { name: 'Pharmaceutical Factory', cat: 'factory', w: 3, h: 3, cost: 4800, level: 9, xp: 34, build: 80, desc: 'Medicines made at home instead of imported. Skilled, well-paid jobs.' },
  bikeworks: { name: 'Bicycle & Motorbike Factory', cat: 'factory', w: 3, h: 3, cost: 5600, level: 11, xp: 38, build: 90, desc: 'Assembles bicycles and motorbikes for the town and for export.' },
  electronicsplant: { name: 'Electronics Assembly Plant', cat: 'factory', w: 3, h: 3, cost: 7800, level: 13, xp: 44, build: 100, desc: 'Phones, fans and TVs assembled here. High-skill jobs.' },
  // businesses
  coaching: { name: 'Coaching Centre', cat: 'business', w: 2, h: 2, cost: 700, level: 4, xp: 12, build: 25, desc: 'Extra classes after school for exams.' },
  bookshop: { name: 'Book & Stationery Shop', cat: 'business', w: 2, h: 2, cost: 650, level: 5, xp: 12, build: 25, desc: 'Books, pens and exercise books.' },
  gym: { name: 'Fitness Gym', cat: 'business', w: 2, h: 2, cost: 1400, level: 6, xp: 16, build: 35, desc: 'Weights, treadmills and yoga classes.' },
  diagnostic: { name: 'Diagnostic Centre', cat: 'business', w: 2, h: 2, cost: 3200, level: 9, xp: 28, build: 60, desc: 'X-ray, blood tests and specialist doctors.' },
  showroom: { name: 'Motorbike Showroom', cat: 'business', w: 2, h: 2, cost: 3000, level: 10, xp: 26, build: 50, desc: 'Sells bicycles and motorbikes, with a repair workshop.' },
  itfirm: { name: 'IT & Software Firm', cat: 'business', w: 2, h: 2, cost: 4200, level: 12, xp: 34, build: 70, desc: 'Internet, mobile services and software. The best-paid office jobs.' },
  mall: { name: 'Shopping Mall', cat: 'business', w: 3, h: 3, cost: 12000, level: 15, xp: 60, build: 140, desc: 'Shops, a food court and a cinema under one roof.' },
});
Object.assign(JOBS, {
  jutemill: [10, 'Jute Mill Worker', 640, 0], foodfactory: [8, 'Food Plant Worker', 700, 0], printing: [5, 'Printer', 780, 1],
  cementplant: [9, 'Cement Worker', 760, 0], pharmafactory: [7, 'Pharmacist Chemist', 1250, 2], bikeworks: [10, 'Assembly Technician', 900, 1],
  electronicsplant: [12, 'Electronics Technician', 1050, 1],
  coaching: [3, 'Tutor', 900, 2], bookshop: [2, 'Bookseller', 650, 1], gym: [3, 'Fitness Trainer', 760, 0], diagnostic: [5, 'Lab Technician', 1300, 2],
  showroom: [4, 'Sales & Mechanic', 820, 0], itfirm: [6, 'Software Engineer', 1600, 2], mall: [16, 'Shop Assistant', 720, 0],
});
CITIZEN_HOUSES.splice(CITIZEN_HOUSES.indexOf('bungalow') + 1, 0, 'rowhouse');
CITIZEN_HOUSES.push('familyhome', 'smarthome', 'luxuryvilla');
const NEW_ENTS = ['jutemill', 'foodfactory', 'printing', 'cementplant', 'pharmafactory', 'bikeworks', 'electronicsplant', 'coaching', 'bookshop', 'gym', 'diagnostic', 'showroom', 'itfirm', 'mall'];
for (const t of NEW_ENTS) ENT_TYPES.push(t);
Object.assign(PRIVATE_NAMES, {
  jutemill: 'Jute Mills', foodfactory: 'Foods Ltd', printing: 'Printers', cementplant: 'Cement Ltd', pharmafactory: 'Pharmaceuticals', bikeworks: 'Motors',
  electronicsplant: 'Electronics Ltd', coaching: 'Coaching Centre', bookshop: 'Book House', gym: 'Fitness Club', diagnostic: 'Diagnostics', showroom: 'Motor Showroom',
  itfirm: 'IT Solutions', mall: 'Shopping Mall',
});

/* ---------- the economy: new goods ---------- */
Object.assign(GOODS, {
  snacks: { n: 'Biscuits & snacks', i: '🍪', p: 3, perish: 0.1 },
  medicine: { n: 'Medicines', i: '💊', p: 9, perish: 0.02 },
  transport: { n: 'Bicycles & motorbikes', i: '🏍️', p: 40, perish: 0.01 },
  books: { n: 'Books & stationery', i: '📚', p: 4, perish: 0.02 },
  digital: { n: 'Internet & mobile services', i: '📶', p: 4, perish: 1, svc: 1 },
});
BASKET.push(['medicine', 0.08, 0.06, 2], ['books', 0.05, 0.25, 2], ['snacks', 0.15, 0.25, 3], ['transport', 0.01, 0.004, 3], ['digital', 0.35, 0.05, 3]);
Object.assign(RECIPE, {
  jutemill: { out: { cloth: 1 }, in: { cotton: 0.9 } },
  foodfactory: { out: { snacks: 1 }, in: { grain: 0.45, sugar: 0.2 } },
  printing: { out: { books: 1 } },
  cementplant: { out: { bricks: 1 } },
  pharmafactory: { out: { medicine: 1 } },
  bikeworks: { out: { transport: 1 } },
  electronicsplant: { out: { gadgets: 1 } },
  coaching: { out: { schooling: 1 } },
  bookshop: { out: { books: 1 } },
  gym: { out: { leisure: 1 } },
  diagnostic: { out: { health: 1 } },
  showroom: { out: { transport: 1 } },
  itfirm: { out: { digital: 1 } },
  mall: { out: { leisure: 0.5, meals: 0.3, clothes: 0.2 }, in: { veg: 0.1, meat: 0.08, cloth: 0.12 } },
});
// raw first, then what is made from it, then the shops
CHAIN.splice(CHAIN.indexOf('feedmill'), 0, 'printing', 'cementplant', 'pharmafactory', 'bikeworks', 'electronicsplant', 'coaching', 'bookshop', 'gym', 'diagnostic', 'showroom', 'itfirm');
CHAIN.splice(CHAIN.indexOf('textile'), 0, 'jutemill');
CHAIN.splice(CHAIN.indexOf('bakery'), 0, 'foodfactory');
CHAIN.push('mall');
Object.assign(STAGE, {
  jutemill: 'Textiles', foodfactory: 'Processing', printing: 'Manufacturing', cementplant: 'Mining', pharmafactory: 'Manufacturing', bikeworks: 'Manufacturing',
  electronicsplant: 'Manufacturing', coaching: 'Health & education', bookshop: 'Trade', gym: 'Leisure', diagnostic: 'Health & education', showroom: 'Trade',
  itfirm: 'Services', mall: 'Trade',
});
DOWNSTREAM.sugar.push('snacks');
(DOWNSTREAM.grain = DOWNSTREAM.grain || []).push('snacks');
if (typeof CHAIN_VIEW !== 'undefined') {
  CHAIN_VIEW[2][1].push('snacks');
  CHAIN_VIEW[3][1].push('medicine', 'transport', 'books');
  CHAIN_VIEW[4][1].push('digital');
}
if (typeof PRODUCER_NAME !== 'undefined') Object.assign(PRODUCER_NAME, {
  jutemill: 'Jute Mill', foodfactory: 'Food Processing Plant', printing: 'Printing Press', cementplant: 'Cement Factory', pharmafactory: 'Pharmaceutical Factory',
  bikeworks: 'Bicycle & Motorbike Factory', electronicsplant: 'Electronics Assembly Plant', coaching: 'Coaching Centre', bookshop: 'Book Shop', gym: 'Gym',
  diagnostic: 'Diagnostic Centre', showroom: 'Motorbike Showroom', itfirm: 'IT Firm', mall: 'Shopping Mall',
});

/* ---------- art ---------- */
Object.assign(Sprites.art, {
  rowhouse(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#a9d98a');
    const brick = '#b9573f';
    this.box(ctx, 0.25, 0.35, 1.8, 1.7, 0, 36, brick);
    const P = this.P.bind(this);
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 0.6;
    for (let z = 4; z < 36; z += 4) { const a = P(0.25, 1.7, z), b = P(1.8, 1.7, z); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
    for (const x of [0.5, 1.02, 1.55]) { this.doorY(ctx, 1.7, x, 0.24, 15, '#2f4f6f'); this.windowY(ctx, 1.7, x, 27, 0.26, 9); }
    for (const y of [0.7, 1.3]) { this.windowX(ctx, 1.8, y, 12, 0.26, 9); this.windowX(ctx, 1.8, y, 27, 0.26, 9); }
    this.box(ctx, 0.2, 0.3, 1.85, 1.75, 36, 39, '#d9cbb5');
    // roof terrace railing and water tank
    this.rectY(ctx, 1.75, 0.25, 1.8, 39, 44, 'rgba(255,255,255,.55)', 'rgba(0,0,0,.2)');
    this.box(ctx, 0.4, 0.5, 0.75, 0.85, 39, 50, '#2f6fbf');
    this.rectY(ctx, 1.7, 0.3, 1.75, 21, 22.2, '#efe6d6');
  },
  familyhome(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#9bd77a');
    const wall = '#f6efe2', P = this.P.bind(this);
    // car porch with a car
    this.box(ctx, 1.25, 1.2, 1.9, 1.9, 18, 20, '#7f6a58', { noAO: true });
    for (const [x, y] of [[1.28, 1.86], [1.86, 1.86]]) this.box(ctx, x - 0.03, y - 0.03, x + 0.03, y + 0.03, 0, 18, '#5d4a3a', { noAO: true, noTop: true });
    this.box(ctx, 1.4, 1.35, 1.8, 1.8, 0, 7, '#c0392b', { noAO: true });
    this.box(ctx, 1.45, 1.45, 1.75, 1.72, 7, 11, '#9fd3ef', { noAO: true });
    // house
    this.box(ctx, 0.2, 0.25, 1.2, 1.75, 0, 44, wall);
    this.doorY(ctx, 1.75, 0.45, 0.3, 17, '#6b4630');
    this.windowY(ctx, 1.75, 0.95, 11, 0.32, 11);
    this.windowY(ctx, 1.75, 0.45, 33, 0.3, 11); this.windowY(ctx, 1.75, 0.95, 33, 0.3, 11);
    this.windowX(ctx, 1.2, 0.65, 12, 0.3, 11); this.windowX(ctx, 1.2, 1.3, 12, 0.3, 11);
    this.windowX(ctx, 1.2, 0.65, 33, 0.3, 11); this.windowX(ctx, 1.2, 1.3, 33, 0.3, 11);
    // balcony
    this.box(ctx, 0.25, 1.75, 1.15, 1.95, 24, 25.5, '#ddd2c2', { noAO: true });
    this.rectY(ctx, 1.95, 0.25, 1.15, 25.5, 30, 'rgba(255,255,255,.7)', 'rgba(0,0,0,.25)');
    this.hip(ctx, 0.2, 0.25, 1.2, 1.75, 44, 14, '#a0522d');
    if (this.yardFront) this.yardFront(ctx, w, h, 11);
  },
  smarthome(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#c6e5b3');
    const P = this.P.bind(this);
    // rain-water tank
    this.cylinder(ctx, ...P(1.75, 0.45, 0), 7, 22, '#4f9fd8');
    this.box(ctx, 0.2, 0.25, 1.55, 1.75, 0, 30, '#fbfbf8');
    this.rectY(ctx, 1.75, 0.35, 1.0, 4, 26, '#7cc4ef'); this.glassGridY(ctx, 1.75, 0.35, 1.0, 4, 26, 8);
    this.doorY(ctx, 1.75, 1.25, 0.3, 17, '#3d5a40');
    // green wall
    this.rectX(ctx, 1.55, 0.35, 1.65, 3, 27, '#4e9a3f');
    for (let i = 0; i < 14; i++) { const p = P(1.55, 0.4 + (i * 0.37) % 1.2, 5 + (i * 7) % 21); ctx.fillStyle = i % 3 ? '#6fbf4f' : '#3d7f2f'; ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, 7); ctx.fill(); }
    // upper floor, set back
    this.box(ctx, 0.2, 0.25, 1.1, 1.25, 30, 52, '#e9e4da');
    this.rectY(ctx, 1.25, 0.3, 1.0, 34, 48, '#8fd0f0'); this.glassGridY(ctx, 1.25, 0.3, 1.0, 34, 48, 8);
    this.rectY(ctx, 1.75, 0.2, 1.55, 30, 34, 'rgba(255,255,255,.6)', 'rgba(0,0,0,.2)');
    // solar roof
    this.box(ctx, 0.15, 0.2, 1.15, 1.3, 52, 54, '#ededed');
    for (const [x, y] of [[0.22, 0.28], [0.65, 0.28], [0.22, 0.78], [0.65, 0.78]]) this.poly(ctx, [P(x, y, 55), P(x + 0.4, y, 55), P(x + 0.4, y + 0.42, 60), P(x, y + 0.42, 60)], '#21406d', 'rgba(255,255,255,.45)');
    for (const [x, y] of [[1.2, 1.3], [1.6, 1.3]]) this.poly(ctx, [P(x, y, 31), P(x + 0.32, y, 31), P(x + 0.32, y + 0.38, 35), P(x, y + 0.38, 35)], '#21406d', 'rgba(255,255,255,.45)');
  },
  luxuryvilla(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#efe7d6');
    const P = this.P.bind(this);
    // pool with deck
    this.poly(ctx, [P(1.2, 1.05), P(1.95, 1.05), P(1.95, 1.95), P(1.2, 1.95)], '#e8d9b8');
    this.poly(ctx, [P(1.3, 1.15), P(1.85, 1.15), P(1.85, 1.85), P(1.3, 1.85)], '#3fb6ea');
    ctx.fillStyle = 'rgba(255,255,255,.45)'; const pc = P(1.55, 1.5); ctx.beginPath(); ctx.ellipse(pc[0], pc[1], 9, 3, 0, 0, 7); ctx.fill();
    // palm trees behind the house
    for (const [x, y] of [[1.9, 0.3], [1.25, 0.25]]) {
      const b = P(x, y, 0); ctx.strokeStyle = '#8a6a43'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo(b[0] + 3, b[1] - 18, b[0] + 1, b[1] - 34); ctx.stroke();
      ctx.fillStyle = '#2e9d4a'; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.ellipse(b[0] + 1 + Math.cos(a) * 6, b[1] - 34 + Math.sin(a) * 2.5, 7, 2.2, a, 0, 7); ctx.fill(); }
    }
    // villa: marble walls, columns, terracotta roof
    const wall = '#fffaf0';
    this.box(ctx, 0.15, 0.15, 1.15, 1.8, 0, 46, wall);
    this.columnsY(ctx, 1.8, 0.2, 1.1, 4, 22, '#ffffff');
    this.box(ctx, 0.15, 1.8, 1.15, 1.95, 22, 24, '#efe3cc', { noAO: true });
    this.doorY(ctx, 1.8, 0.65, 0.34, 19, '#7b4a28');
    for (const z of [12, 34]) { this.windowX(ctx, 1.15, 0.5, z, 0.32, 12); this.windowX(ctx, 1.15, 1.25, z, 0.32, 12); }
    this.windowY(ctx, 1.8, 0.35, 34, 0.26, 12); this.windowY(ctx, 1.8, 0.95, 34, 0.26, 12);
    this.hip(ctx, 0.15, 0.15, 1.15, 1.8, 46, 16, '#c8643c');
    this.box(ctx, 1.25, 1.95, 1.65, 2.0, 0, 3, '#ffffff', { noAO: true });
  },
  condo(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#b9c0c7');
    const P = this.P.bind(this);
    const floors = 14, fh = 15, H = floors * fh + 8;
    this.box(ctx, 0.25, 0.25, 1.75, 1.75, 0, 10, '#7f8c96');
    this.rectY(ctx, 1.75, 0.4, 1.6, 1, 9, '#9fd3ef');
    this.box(ctx, 0.3, 0.3, 1.7, 1.7, 10, H, '#e9eef3');
    this.rectY(ctx, 1.7, 0.4, 1.0, 12, H - 4, '#6fa9d8'); this.glassGridY(ctx, 1.7, 0.4, 1.0, 12, H - 4, fh);
    this.rectX(ctx, 1.7, 1.0, 1.6, 12, H - 4, '#5d99c9'); this.glassGridX(ctx, 1.7, 1.0, 1.6, 12, H - 4, fh);
    for (let f = 1; f < floors; f++) { const z = 10 + f * fh; this.rectY(ctx, 1.7, 1.05, 1.6, z - 1, z + 3, 'rgba(255,255,255,.75)', 'rgba(0,0,0,.15)'); this.rectX(ctx, 1.7, 0.4, 0.95, z - 1, z + 3, 'rgba(255,255,255,.75)', 'rgba(0,0,0,.15)'); }
    this.box(ctx, 0.25, 0.25, 1.75, 1.75, H, H + 4, '#cfd6dc');
    // rooftop garden
    for (const [x, y] of [[0.55, 0.55], [1.05, 0.7], [0.7, 1.25], [1.35, 1.3]]) { const c = P(x, y, H + 4); ctx.fillStyle = '#3f9a4a'; ctx.beginPath(); ctx.arc(c[0], c[1] - 4, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#5fbf5a'; ctx.beginPath(); ctx.arc(c[0] - 1.5, c[1] - 6, 2.4, 0, 7); ctx.fill(); }
    this.doorY(ctx, 1.75, 1.0, 0.36, 9, '#34495e');
  },
  jutemill(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#d9c79b', roofCol: '#7a6a43', chimney: '#6b5a4a', emoji: '🧶', sx: 1.5, sy: 2.65, sz: 46,
      extra(c) { for (let i = 0; i < 3; i++) this.box(c, 2.75, 0.5 + i * 0.32, 2.98, 0.78 + i * 0.32, 0, 7 + (i % 2) * 3, '#c9a15a', { noAO: true }); } });
  },
  foodfactory(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#fff1d6', roofCol: '#d35400', roof: 'flat', height: 38, emoji: '🍪', door: '#a04000', sx: 1.5, sy: 2.65, sz: 50,
      extra(c) {
        const P = this.P.bind(this);
        for (const x of [0.7, 1.25]) this.cylinder(c, ...P(x, 0.7, 43), 7, 26, '#e8ecef');
        this.box(c, 1.9, 0.5, 2.5, 1.1, 43, 50, '#c0392b');
      } });
  },
  printing(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#e6e9ee', roofCol: '#34495e', axis: 'y', emoji: '📚', door: '#2c3e50', sx: 2.7, sy: 1.5, sz: 32,
      extra(c) { for (let i = 0; i < 4; i++) this.box(c, 0.35 + i * 0.12, 2.72, 0.45 + i * 0.12, 2.95, 0, 5 + i * 2, ['#c0392b', '#2980b9', '#27ae60', '#f39c12'][i], { noAO: true }); } });
  },
  cementplant(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#c8c3b8');
    const P = this.P.bind(this);
    this.box(ctx, 1.5, 1.3, 2.75, 2.7, 0, 30, '#a8a49c');
    this.doorY(ctx, 2.7, 2.1, 0.5, 18, '#6d6a64');
    this.windowX(ctx, 2.75, 1.7, 18, 0.35, 10); this.windowX(ctx, 2.75, 2.3, 18, 0.35, 10);
    this.box(ctx, 1.45, 1.25, 2.8, 2.75, 30, 34, '#8f8b84');
    for (const [x, y] of [[0.55, 0.6], [1.15, 0.6], [0.55, 1.35]]) this.cylinder(ctx, ...P(x, y, 0), 13, 70, '#d5d2cc');
    // conveyor
    const a = P(1.15, 0.85, 64), b = P(1.6, 1.4, 34);
    c_line(ctx, a, b, '#6d6a64', 3);
    this.box(ctx, 2.2, 0.35, 2.55, 0.7, 0, 22, '#7f7b74');
    this.box(ctx, 2.28, 0.43, 2.47, 0.62, 22, 66, '#8d5a44');
    this.sign(ctx, 2.1, 2.7, 40, '🏗️', 12);
  },
  pharmafactory(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#f4fbfb', roofCol: '#16a085', roof: 'flat', height: 42, emoji: '💊', door: '#117a65', sx: 1.5, sy: 2.65, sz: 54,
      extra(c) {
        const P = this.P.bind(this);
        this.rectY(c, 2.65, 0.4, 2.6, 30, 33, '#16a085');
        this.box(c, 0.5, 0.5, 1.2, 1.1, 47, 56, '#d0ece7');
        this.cylinder(c, ...P(2.2, 0.75, 47), 6, 16, '#bdc3c7');
      } });
  },
  bikeworks(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#eef1f4', roofCol: '#c0392b', roof: 'flat', height: 36, emoji: '🏍️', door: '#7b241c', sx: 1.5, sy: 2.65, sz: 48,
      extra(c) {
        const P = this.P.bind(this);
        // saw-tooth roof
        for (let i = 0; i < 4; i++) { const x = 0.4 + i * 0.58; c.fillStyle = '#9fd3ef'; const a = P(x, 0.4, 41), b2 = P(x + 0.5, 0.4, 41), d = P(x + 0.5, 2.6, 41), e = P(x, 2.6, 41), f = P(x, 2.6, 52), g = P(x, 0.4, 52);
          this.poly(c, [a, b2, d, e], '#d0d6dc', 'rgba(0,0,0,.2)'); this.poly(c, [a, g, f, e], '#9fd3ef', 'rgba(0,0,0,.25)'); }
        // bikes waiting outside
        for (let i = 0; i < 3; i++) { const p = P(2.85, 0.6 + i * 0.4, 0); c.strokeStyle = ['#e74c3c', '#2c3e50', '#2980b9'][i]; c.lineWidth = 1.2; for (const dx of [-3, 3]) { c.beginPath(); c.arc(p[0] + dx, p[1] - 3, 2.6, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(p[0] - 3, p[1] - 3); c.lineTo(p[0], p[1] - 7); c.lineTo(p[0] + 3, p[1] - 3); c.stroke(); }
      } });
  },
  electronicsplant(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, { wall: '#dfe8f1', roofCol: '#2c3e50', roof: 'flat', height: 44, emoji: '📱', door: '#1f2d3a', sx: 1.5, sy: 2.65, sz: 56,
      extra(c) {
        const P = this.P.bind(this);
        this.rectY(c, 2.65, 0.4, 2.6, 6, 40, '#7fb3e0'); this.glassGridY(c, 2.65, 0.4, 2.6, 6, 40, 11);
        for (const [x, y] of [[0.45, 0.5], [1.05, 0.5], [1.65, 0.5], [0.45, 1.3], [1.05, 1.3], [1.65, 1.3]]) this.poly(c, [P(x, y, 50), P(x + 0.5, y, 50), P(x + 0.5, y + 0.6, 55), P(x, y + 0.6, 55)], '#21406d', 'rgba(255,255,255,.4)');
      } });
  },
  coaching(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#fff4d6', roofCol: '#8e44ad', roof: 'gable', awning: ['#ffffff', '#8e44ad'], emoji: '✏️', height: 34 }); },
  bookshop(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#f3e2c7', roofCol: '#6e2c00', awning: ['#ffffff', '#a04000'], emoji: '📚', board: '#fff1e0',
      extra(c, x1, y1) { for (let i = 0; i < 5; i++) this.box(c, 0.45 + i * 0.13, y1 + 0.05, 0.55 + i * 0.13, y1 + 0.2, 0, 6 + (i % 3) * 2, ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad'][i], { noAO: true }); } });
  },
  gym(ctx, w, h) { this.art._shop.call(this, ctx, w, h, { wall: '#2d3436', roofCol: '#e17055', emoji: '🏋️', board: '#ffeaa7', door: '#e17055', height: 34 }); },
  diagnostic(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#ffffff', roofCol: '#2980b9', emoji: '🔬', board: '#eaf2fb', height: 46,
      extra(c, x1, y1, hgt) { for (const z of [26, 36]) { this.windowY(c, y1, 0.6, z, 0.3, 8); this.windowY(c, y1, 1.2, z, 0.3, 8); } this.rectY(c, y1, 0.3, x1 - 0.1, 22, 23.5, '#2980b9'); } });
  },
  showroom(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#ecf0f1', roofCol: '#c0392b', emoji: '🏍️', board: '#fdedec', height: 30,
      extra(c, x1, y1) {
        const P = this.P.bind(this);
        for (let i = 0; i < 2; i++) { const p = P(0.6 + i * 0.55, y1 + 0.15, 0); c.fillStyle = ['#e74c3c', '#2c3e50'][i]; c.beginPath(); c.ellipse(p[0], p[1] - 4, 6, 2.4, 0, 0, 7); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 1.2; for (const dx of [-4, 4]) { c.beginPath(); c.arc(p[0] + dx, p[1] - 2, 2.2, 0, 7); c.stroke(); } }
      } });
  },
  itfirm(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#d6dde3');
    const H = 96;
    this.box(ctx, 0.3, 0.3, 1.7, 1.7, 0, H, '#5d8fc4');
    this.rectY(ctx, 1.7, 0.35, 1.65, 4, H - 4, '#86b8e6'); this.glassGridY(ctx, 1.7, 0.35, 1.65, 4, H - 4, 12);
    this.rectX(ctx, 1.7, 0.35, 1.65, 4, H - 4, '#6ea3d6'); this.glassGridX(ctx, 1.7, 0.35, 1.65, 4, H - 4, 12);
    this.doorY(ctx, 1.7, 1.0, 0.36, 12, '#1f3a5a');
    this.box(ctx, 0.25, 0.25, 1.75, 1.75, H, H + 4, '#2c3e50');
    const P = this.P.bind(this), t = P(1.0, 1.0, H + 4);
    ctx.strokeStyle = '#95a5a6'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(t[0], t[1] - 22); ctx.stroke();
    ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(t[0], t[1] - 22, 2, 0, 7); ctx.fill();
    this.sign(ctx, 1.0, 1.7, H - 14, '💻', 11);
  },
  mall(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#d5d0c6');
    const P = this.P.bind(this), H = 52;
    this.box(ctx, 0.25, 0.25, 2.75, 2.75, 0, H, '#f2ede4');
    this.rectY(ctx, 2.75, 0.4, 2.6, 4, 24, '#86c5ea'); this.glassGridY(ctx, 2.75, 0.4, 2.6, 4, 24, 10);
    this.rectX(ctx, 2.75, 0.4, 2.6, 4, 24, '#74b5de'); this.glassGridX(ctx, 2.75, 0.4, 2.6, 4, 24, 10);
    for (const [c1, x0] of [['#e74c3c', 0.45], ['#27ae60', 1.2], ['#f39c12', 1.95]]) this.awningY(ctx, 2.75, x0, x0 + 0.6, 26, 0.2, '#ffffff', c1);
    this.rectY(ctx, 2.75, 0.35, 2.65, 32, 46, '#c0392b');
    this.doorY(ctx, 2.75, 1.5, 0.5, 18, '#34495e');
    this.box(ctx, 0.2, 0.2, 2.8, 2.8, H, H + 4, '#d0c8bb');
    // glass dome atrium
    const c = P(1.5, 1.5, H + 4);
    this.dome(ctx, c[0], c[1], 20, '#9fd3ef', false);
    this.flag(ctx, 0.4, 0.4, H + 4, 16, '#e74c3c');
    this.sign(ctx, 1.5, 2.75, 39, '🛍️', 13);
  },
});
function c_line(ctx, a, b, col, w) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
// gardens around the new family homes, like the others
(function yards() {
  const S = Sprites;
  for (const [type, seed] of [['rowhouse', 10], ['smarthome', 12], ['luxuryvilla', 13]]) {
    const orig = S.art[type];
    S.art[type] = function (ctx, w, h, ...rest) {
      const keepPad = this.pad;
      this.pad = (c, ww, hh) => (this.yard ? this.yard(c, ww, hh) : keepPad.call(this, c, ww, hh));
      try { orig.call(this, ctx, w, h, ...rest); } finally { this.pad = keepPad; }
      if (this.yardFront && type !== 'luxuryvilla') this.yardFront(ctx, w, h, seed);
    };
  }
})();
