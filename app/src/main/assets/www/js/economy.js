/* MRB World — a real economic cycle.
   Farms grow crops and raise animals; mills, bakeries, dairies, sweet shops,
   juice bars and textile mills process them; tailors and shops sell clothes and
   goods; restaurants cook; mines dig bricks for construction. Every household
   buys what it needs on the market — food first, then clothes, soap and health,
   then comforts if money allows. Prices follow supply and demand. What the town
   cannot make is imported (expensive, with import duty); surplus is exported.
   Shortages and high prices tell citizens what to produce next. Money goes round:
   wages → shopping → sales → owners' profits & wages → taxes → state salaries. */
'use strict';

const GOODS = {
  grain: { n: 'Grain & rice', i: '🌾', p: 1.5, perish: 0.15 },
  veg: { n: 'Vegetables', i: '🥕', p: 2, perish: 0.4 },
  fruit: { n: 'Fruit', i: '🍎', p: 2.5, perish: 0.4 },
  sugar: { n: 'Sugarcane', i: '🎋', p: 1.2, perish: 0.1, mid: 1 },
  cotton: { n: 'Cotton', i: '☁️', p: 2, perish: 0.02, mid: 1 },
  milk: { n: 'Milk', i: '🥛', p: 2.5, perish: 0.6 },
  eggs: { n: 'Eggs', i: '🥚', p: 2, perish: 0.3 },
  meat: { n: 'Meat & fish', i: '🍖', p: 5, perish: 0.4 },
  wool: { n: 'Wool', i: '🧶', p: 3, perish: 0.02, mid: 1 },
  honey: { n: 'Honey', i: '🍯', p: 5, perish: 0.02 },
  feed: { n: 'Animal feed', i: '🌽', p: 1.6, perish: 0.05, mid: 1 },
  bread: { n: 'Bread', i: '🍞', p: 3, perish: 0.7 },
  dairy: { n: 'Cheese & yogurt', i: '🧀', p: 4, perish: 0.3 },
  sweets: { n: 'Sweets', i: '🍬', p: 4, perish: 0.2 },
  juice: { n: 'Juice', i: '🧃', p: 3, perish: 0.3 },
  spice: { n: 'Oil, salt & spices', i: '🧂', p: 3, perish: 0.05 },
  cloth: { n: 'Cloth', i: '🧵', p: 6, perish: 0.02, mid: 1 },
  clothes: { n: 'Clothes', i: '👕', p: 14, perish: 0.02 },
  soap: { n: 'Soap & household', i: '🧼', p: 2, perish: 0.02 },
  toys: { n: 'Toys', i: '🧸', p: 9, perish: 0.02 },
  bricks: { n: 'Bricks & cement', i: '🧱', p: 3, perish: 0, mid: 1 },
  meals: { n: 'Meals out', i: '🍛', p: 6, perish: 1, svc: 1 },
  leisure: { n: 'Leisure', i: '🎬', p: 8, perish: 1, svc: 1 },
  health: { n: 'Doctor visits', i: '🩺', p: 6, perish: 1, svc: 1, imp: 1 },
  schooling: { n: 'Private school', i: '🎒', p: 5, perish: 1, svc: 1 },
  street: { n: 'Tea, rickshaw & street trade', i: '🛺', p: 1.5, perish: 1, svc: 1 },
};
// what a household needs each month: [adult, child, tier]; tier 0 food staples … 3 comforts
const BASKET = [
  ['grain', 1.6, 1.0, 0], ['veg', 0.7, 0.4, 0], ['spice', 0.2, 0.1, 0],
  ['milk', 0.4, 0.6, 1], ['eggs', 0.5, 0.3, 1], ['meat', 0.25, 0.1, 1],
  ['bread', 0.3, 0.2, 2], ['soap', 0.3, 0.15, 2], ['clothes', 0.08, 0.08, 2], ['health', 0.15, 0.1, 2], ['street', 3, 0.3, 2],
  ['fruit', 0.3, 0.3, 3], ['dairy', 0.15, 0.1, 3], ['sweets', 0.1, 0.15, 3], ['juice', 0.1, 0.12, 3], ['honey', 0.05, 0.03, 3],
  ['meals', 0.3, 0.1, 3], ['toys', 0, 0.08, 3], ['leisure', 0.2, 0.05, 3], ['schooling', 0, 0.6, 3],
];
const FOOD = new Set(['grain', 'veg', 'spice', 'milk', 'eggs', 'meat', 'bread']);
const TIER_NAMES = ['Food staples', 'Milk, eggs & meat', 'Clothes, soap, health & transport', 'Comforts'];
const CROP_GOODS = { grain: 1, veg: 1, fruit: 3, sugar: 4, cotton: 5 };   // crop → town level needed
// production recipes: out = value shares of what is made, in = units used per unit of the main output
const RECIPE = {
  crops: { crops: true },
  coop: { out: { eggs: 0.75, meat: 0.25 }, in: { feed: 0.15 }, feedOpt: true },
  cowshed: { out: { milk: 0.75, meat: 0.25 }, in: { feed: 0.2 }, feedOpt: true },
  sheepfold: { out: { wool: 0.7, meat: 0.3 }, in: { feed: 0.2 }, feedOpt: true },
  pigsty: { out: { meat: 1 }, in: { feed: 0.5 }, feedOpt: true },
  apiary: { out: { honey: 1 } },
  feedmill: { out: { feed: 1 }, in: { grain: 0.6 } },
  bakery: { out: { bread: 1 }, in: { grain: 0.8, eggs: 0.05 } },
  dairy: { out: { dairy: 1 }, in: { milk: 1.0 } },
  sweets: { out: { sweets: 1 }, in: { sugar: 0.8, milk: 0.3 } },
  juicebar: { out: { juice: 1 }, in: { fruit: 0.7 } },
  textile: { out: { cloth: 1 }, in: { cotton: 1.2 }, alt: { wool: 0.6 } },
  boutique: { out: { clothes: 1 }, in: { cloth: 1.2 } },
  tailor: { out: { clothes: 1 }, in: { cloth: 1.2 } },
  toyfactory: { out: { toys: 1 }, in: { cloth: 0.4 } },
  toystore: { out: { toys: 1 } },
  soapworks: { out: { soap: 1 } },
  grocery: { out: { spice: 1 } },
  mine: { out: { bricks: 1 } },
  cafe: { out: { meals: 1 }, in: { bread: 0.25, meat: 0.2, veg: 0.3 } },
  fastfood: { out: { meals: 1 }, in: { bread: 0.25, meat: 0.2, veg: 0.3 } },
  grill: { out: { meals: 1 }, in: { bread: 0.2, meat: 0.3, veg: 0.2 } },
  restaurant: { out: { meals: 1 }, in: { bread: 0.2, meat: 0.25, veg: 0.3 } },
  hotel: { out: { leisure: 1 } }, spa: { out: { leisure: 1 } }, cinema: { out: { leisure: 1 } }, library: { out: { leisure: 1 } },
  hospital: { out: { health: 1 } }, school: { out: { schooling: 1 } },
  street: { out: { street: 1 } },
};
// the order in which producers work: raw materials first, then the goods made from them
const CHAIN = ['crops', 'apiary', 'mine', 'soapworks', 'grocery', 'toystore', 'hotel', 'spa', 'cinema', 'library', 'hospital', 'school', 'street',
  'feedmill', 'coop', 'cowshed', 'sheepfold', 'pigsty', 'bakery', 'dairy', 'sweets', 'juicebar', 'textile', 'boutique', 'tailor', 'toyfactory',
  'cafe', 'fastfood', 'grill', 'restaurant'];
const STAGE = { crops: 'Farming', coop: 'Livestock', cowshed: 'Livestock', sheepfold: 'Livestock', pigsty: 'Livestock', apiary: 'Livestock', feedmill: 'Processing', bakery: 'Processing', dairy: 'Processing', sweets: 'Processing', juicebar: 'Processing', textile: 'Textiles', boutique: 'Textiles', tailor: 'Textiles', toyfactory: 'Manufacturing', soapworks: 'Manufacturing', mine: 'Mining', grocery: 'Trade', toystore: 'Trade', street: 'Trade', cafe: 'Food service', fastfood: 'Food service', grill: 'Food service', restaurant: 'Food service', hotel: 'Leisure', spa: 'Leisure', cinema: 'Leisure', library: 'Leisure', hospital: 'Health & education', school: 'Health & education' };
const LUX = [0.2, 0.6, 1, 1.6, 2.5];
const VAT_CAT = ['Food', 'Food', 'Clothes, soap, health & transport', 'Comforts & leisure'];
// intermediate goods are needed when what is made from them is short
const DOWNSTREAM = { cloth: ['clothes', 'toys'], feed: ['milk', 'eggs', 'meat', 'wool'], sugar: ['sweets'], cotton: ['cloth', 'clothes'], wool: ['cloth', 'clothes'], fruit: ['juice'], milk: ['dairy', 'sweets'] };
const PRODUCTIVITY = 2.0;   // value a worker creates per month, in multiples of the wage

const Market = {
  get m() {
    const s = Game.s;
    if (!s.market) s.market = { p: {}, stock: {}, last: {}, hist: [], cons: 0, consHist: 0 };
    const m = s.market;
    for (const g in GOODS) { if (m.p[g] == null) m.p[g] = GOODS[g].p; if (m.stock[g] == null) m.stock[g] = 0; }
    return m;
  },
  price(g) { return this.m.p[g]; },
  importPrice(g) { return GOODS[g].p * (this.trade() ? 1.3 : 1.45); },
  exportPrice(g) { return GOODS[g].p * (this.trade() ? 0.95 : 0.85); },
  canImport(g) { return !GOODS[g].svc || GOODS[g].imp; },
  trade() { return this._trade; },
  wageM(type) {
    if (type === 'crops') return JOBS.field[2] / 12;
    if (type === 'tailor') return INFORMAL.tailor.wage / 12;
    if (type === 'street') return 460 / 12;
    return (JOBS[type] ? JOBS[type][2] : 700) / 12;
  },
  /* money spent on building something: bricks for the mine, wages for building workers */
  construction(amount) { if (amount > 0) this.m.cons = (this.m.cons || 0) + amount; },

  /* ---------- who produces what ---------- */
  producers() {
    const out = [];
    const fieldsN = Game.s.buildings.filter(b => b.type === 'field' && b.cons === undefined).length;
    const farm = (Life.workers.get('farm') || []).length;
    if (farm && fieldsN) out.push({ key: 'farm', type: 'crops', n: Math.min(farm, Math.ceil(fieldsN / 2)), eff: 0.95, pay: 'state' });
    for (const b of Game.s.buildings) {
      if (b.cons !== undefined) continue;
      const type = b.type === 'farmplot' ? 'crops' : b.type;
      if (!RECIPE[type]) continue;
      if ((type === 'hospital' || type === 'school' || type === 'library' || type === 'cinema') && !b.priv) continue;   // public services are free
      const n = (Life.workers.get(b.id) || []).length;
      if (!n) continue;
      const o = Life.get(b.owner);
      const eff = b.priv ? (o && o.tr ? 0.75 + (o.tr[2] + o.tr[0]) / 400 : 1) : 0.9;
      out.push({ key: 'b' + b.id, b, type, n, eff, pay: b.priv ? 'owner' : 'state', wage: b.type === 'farmplot' ? 50 : null });
    }
    const famLand = new Map();
    for (const p of Life.living) {
      if (p.job !== 'self') continue;
      if (p.self === 'farmer') {
        let tiles = 0;
        for (const id of Land.famIds(p)) { const h = Land.counts().get(id); if (h) tiles += h.vacant; }
        const key = [...Land.famIds(p)].sort().join(',');
        const used = famLand.get(key) || 0; famLand.set(key, used + 1);
        const own = Math.max(0, tiles - used * 2);
        const leased = own >= 2 ? 0 : Lease.get(p);
        out.push({ key: 'p' + p.id, p, type: 'crops', n: R.clamp((own + leased) / 2, 0.2, 1), lease: own + leased > 0 ? leased / (own + leased) : 0, eff: 0.85 + p.edu * 0.05, pay: 'self' });
      } else if (p.self === 'tailor') out.push({ key: 'p' + p.id, p, type: 'tailor', n: 1, eff: 0.85, pay: 'self' });
      else if (p.self !== 'builder') out.push({ key: 'p' + p.id, p, type: 'street', n: 1, eff: 0.9, pay: 'self' });
    }
    return out;
  },
  cropShares() {
    const m = this.m, lv = Game.s.level;
    const w = {};
    let tot = 0;
    for (const c in CROP_GOODS) {
      if (CROP_GOODS[c] > lv) continue;
      const short = (m.last[c] && m.last[c].short) || 0;
      w[c] = Math.pow(m.p[c] / GOODS[c].p, 3) * (1 + 3 * short) * (c === 'grain' ? 1.6 : c === 'veg' ? 1.1 : 0.7);
      tot += w[c];
    }
    for (const c in w) w[c] /= tot;
    return w;
  },

  /* ---------- the monthly market ---------- */
  step() {
    const m = this.m;
    const st = {};                         // per good: made, sold (local), imp, exp, unmet, dem, rev
    for (const g in GOODS) st[g] = { made: 0, sold: 0, imp: 0, exp: 0, unmet: 0, nosup: 0, dem: 0, rev: 0, by: new Map() };
    const stock = m.stock;
    const duty = Gov.rate('duty'), vat = Gov.rate('vat');
    this._trade = Game.s.buildings.some(b => b.type === 'orders' && (Life.workers.get(b.id) || []).length);
    const happy = 0.7 + Game.happiness() / 250;
    // carried stock decays (storage in a staffed barn halves the losses)
    const barn = Game.s.buildings.some(b => b.type === 'barn' && (Life.workers.get(b.id) || []).length);
    for (const g in GOODS) stock[g] = GOODS[g].svc ? 0 : stock[g] * (1 - GOODS[g].perish * (barn ? 0.5 : 1));
    // buying: from the town's own stock first, then imports
    const buy = (g, q, payer, localOnly) => {
      // returns [units got, money paid]; payer.can(amount) / payer.pay(amount, kind)
      if (q <= 0) return [0, 0];
      let got = 0, paid = 0;
      const p = m.p[g];
      if (localOnly || !this.canImport(g)) st[g].nosup += Math.max(0, q - stock[g]);
      const local = Math.min(q, stock[g]);
      if (local > 0) {
        const afford = Math.min(local, payer.can() / p);
        if (afford > 0) { stock[g] -= afford; st[g].sold += afford; st[g].rev += afford * p; got += afford; paid += afford * p; payer.pay(afford * p); }
      }
      const rest = q - got;
      if (rest > 1e-6 && this.canImport(g) && !localOnly) {
        const ip = this.importPrice(g) * (1 + duty);
        const afford = Math.min(rest, payer.can() / ip);
        if (afford > 0) { st[g].imp += afford; got += afford; paid += afford * ip; payer.pay(afford * ip); Gov.collect('duty', afford * this.importPrice(g) * duty); MoneyBook.flow('import', -afford * this.importPrice(g)); }
      }
      st[g].dem += q;
      st[g].unmet += q - got;
      return [got, paid];
    };
    /* 1) production along the chain */
    const prods = this.producers();
    prods.sort((a, b) => CHAIN.indexOf(a.type) - CHAIN.indexOf(b.type));
    const shares = this.cropShares();
    const nProd = {};
    for (const pr of prods) { const R0 = RECIPE[pr.type]; if (R0.out) { const g = Object.keys(R0.out)[0]; nProd[g] = (nProd[g] || 0) + 1; } }
    for (const pr of prods) {
      const R0 = RECIPE[pr.type];
      const V = PRODUCTIVITY * (pr.wage || this.wageM(pr.type)) * pr.n * pr.eff * happy * (0.92 + R.rnd() * 0.16);
      const payer = this.payerOf(pr);
      let made = {};
      if (R0.crops) {
        for (const c in shares) made[c] = V * shares[c] / GOODS[c].p;
      } else {
        const main = Object.keys(R0.out)[0];
        const outVal = GOODS[main].p / R0.out[main];
        let inCost = 0;
        for (const g in R0.in || {}) inCost += R0.in[g] * GOODS[g].p;
        let q = V / Math.max(0.3 * outVal, outVal - inCost);
        // make what can be sold: the local market, plus exports only while exporting pays
        if (R0.in) {
          let localIn = 0; for (const g in R0.in) localIn += R0.in[g] * m.p[g];
          const exportPays = this.exportPrice(main) / R0.out[main] > localIn * 1.15 + (V / Math.max(1, q)) * 0.5;
          const last = m.last[main];
          const want = (last ? last.dem : 5) * 1.3 / Math.max(1, nProd[main] || 1) + 2;
          if (!exportPays) q = Math.min(q, want);
          pr.importCap = want;                  // never import raw materials just to export
        }
        // buy inputs (local first, then imports); short inputs mean less output
        let frac = 1;
        const ins = Object.assign({}, R0.in || {});
        if (R0.alt && stock.cotton < q * ins.cotton && stock.wool > 0) { delete ins.cotton; Object.assign(ins, R0.alt); }
        // raw materials are imported only while that still pays
        let impCost = 0; for (const g in ins) impCost += ins[g] * this.importPrice(g) * (1 + duty);
        const importOk = impCost < 0.8 * outVal * (m.p[main] / GOODS[main].p);
        for (const g in ins) {
          const need = q * ins[g] * frac;
          const localPart = Math.min(need, stock[g]);
          let [got] = buy(g, localPart, payer, true);
          const more = Math.min(need - got, Math.max(0, (pr.importCap ?? q) * ins[g] * frac - got));
          if (more > 0 && importOk) got += buy(g, more, payer, false)[0];
          if (need - got > 1e-6) st[g].dem += 0;
          const f = need > 0 ? got / need : 1;
          if (R0.feedOpt) frac = Math.min(frac, 0.6 + 0.4 * f);
          else frac = Math.min(frac, f);
        }
        q *= frac;
        for (const g in R0.out) made[g] = q * outVal * R0.out[g] / GOODS[g].p;
      }
      for (const g in made) {
        if (!(made[g] > 0)) continue;
        stock[g] += made[g]; st[g].made += made[g];
        st[g].by.set(pr, (st[g].by.get(pr) || 0) + made[g]);
      }
      pr.made = made;
    }
    // public services are free for everyone up to their capacity
    let freeHealth = 0, freeSchool = 0;
    for (const b of Game.s.buildings) {
      if (b.priv || b.cons !== undefined) continue;
      const n = (Life.workers.get(b.id) || []).length;
      if (b.type === 'hospital') freeHealth += n * 45;
      if (b.type === 'clinic') freeHealth += n * 30;
      if (b.type === 'school') freeSchool += n * 25;
    }
    /* 2) construction: bricks for the mine, wages for building workers */
    const cons = m.cons || 0; m.cons = 0;
    m.consHist = (m.consHist || 0) * 0.7 + cons * 0.3;
    if (cons > 0) {
      const pool = { left: cons * 0.3, can() { return this.left; }, pay(x) { this.left -= x; } };
      buy('bricks', cons * 0.3 / m.p.bricks, pool);
      const builders = Life.living.filter(p => p.job === 'self' && p.self === 'builder');
      const labour = cons * 0.45;
      for (const p of builders) { const x = labour / builders.length; p.bal += x; p.incY += x; p.earned += x; p.selfInc = x; }
      m.labourPer = builders.length ? labour / builders.length : labour;
      // the rest pays for materials, tools and machines bought from outside the town
      MoneyBook.flow('materials', -(cons - (cons * 0.3 - pool.left) - (builders.length ? labour : 0)));
    } else m.labourPer = 0;
    /* 3) households buy what they need: food first */
    const L = Life;
    const kidsOf = new Map();
    const people = L.living.slice().sort(() => R.rnd() - 0.5);
    const covered = new Set();
    for (const p of people) {
      if (L.ageM(p) >= 216) continue;
      const par = [L.get(p.father), L.get(p.mother)].filter(x => L.alive(x) && L.ageM(x) >= 216).sort((a, b) => b.bal - a.bal)[0];
      if (par) { let a = kidsOf.get(par.id); if (!a) kidsOf.set(par.id, a = []); a.push(p); covered.add(p.id); }
    }
    const schoolKids = L.living.filter(p => L.ageM(p) >= 72 && L.ageM(p) < 216).length;
    const freeSchoolShare = schoolKids ? Math.min(1, freeSchool / schoolKids) : 1;
    let fedSum = 0, fedN = 0, curTier = 0;
    const savers = new Set((Game.s.life.permits || []).filter(a => a.st === 'pending').map(a => a.by));
    for (const p of people) {
      const a = L.ageM(p);
      if (covered.has(p.id)) continue;   // a parent buys for them
      const kids = kidsOf.get(p.id) || [];
      const senior = a >= LIFE.RETIRE * 12;
      const cls = p.cls ?? 1;
      const thrift = p.tr ? p.tr[1] / 100 : 0.5;
      const payer = { can: () => Math.max(0, p.bal) / (1 + vat), pay: x => { p.bal -= x * (1 + vat); Gov.collect('vat', x * vat, VAT_CAT[curTier]); } };
      const spent = [0, 0, 0, 0];
      let want = 0, gotFood = 0;
      // the basic need cost decides how much the family keeps as savings before comforts
      let basicCost = 0;
      for (const [g, ad, ch, tier] of BASKET) if (tier < 3) basicCost += (ad + ch * kids.length) * m.p[g];
      for (const [g, ad, ch, tier] of BASKET) {
        curTier = tier;
        let q = (a >= 216 ? ad * (senior && g === 'health' ? 3 : 1) : ch) + ch * kids.length;
        if (g === 'schooling') q = ch * kids.filter(k => L.ageM(k) >= 72).length * (1 - freeSchoolShare);
        if (g === 'health' && freeHealth > 0) { const f = Math.min(q, freeHealth); freeHealth -= f; q -= f; }
        if (tier === 3) {
          if (p.bal < basicCost * 3 || savers.has(p.id)) continue;   // people saving for their project skip comforts
          q *= LUX[cls] * (1.15 - thrift);
        }
        if (q <= 0) continue;
        const [got, paid] = buy(g, q, payer);
        spent[tier] += paid;
        if (FOOD.has(g)) { want += q * GOODS[g].p; gotFood += got * GOODS[g].p; }
      }
      const fed = want ? gotFood / want : 1;
      for (const x of [p, ...kids]) { x.fed = fed; }
      p.spentM = spent.map(v => Math.round(v * 100) / 100);
      p.spent = (p.spent || 0) + spent.reduce((s, v) => s + v, 0);
      fedSum += fed * (1 + kids.length); fedN += 1 + kids.length;
    }
    /* 4) surplus is exported; then everyone who produced is paid for what was sold */
    for (const g in GOODS) {
      const s = st[g];
      const keep = GOODS[g].perish >= 1 ? 0 : (s.dem - s.imp) * 1.0 + 0;
      const surplus = Math.max(0, stock[g] - Math.max(keep, s.dem * 0.6));
      if (surplus > 0 && !GOODS[g].svc) { s.exp = surplus; s.rev += surplus * this.exportPrice(g); stock[g] -= surplus; MoneyBook.flow('export', surplus * this.exportPrice(g)); }
      if (GOODS[g].svc) { s.unsold = stock[g]; stock[g] = 0; }
      // goods sold from last month's stock when nobody made any this month: the town's warehouses get the money
      if (s.rev > 0 && !s.by.size) Gov.collect('enterprise', s.rev);
      if (s.rev > 0 && s.by.size) {
        // rivals compete: better businesses (quality, name) win more of the customers' money for the same goods
        let tot = 0; for (const [pr, v] of s.by) tot += v * (pr.appeal = this.appeal(pr));
        for (const [pr, units] of s.by) { const x = s.rev * units * pr.appeal / tot; this.credit(pr, x); if (pr.b) this.marketShare(pr.b, g, x, s.rev); }
      }
      // prices: shortages push them up towards the import price, gluts down towards the export price
      const D = Math.max(s.dem, 1e-6), S = s.made + (s.sold > s.made ? s.sold - s.made : 0);
      const gap = (s.imp + s.nosup - s.exp - (s.unsold || 0)) / Math.max(D, S, 1);
      m.p[g] = R.clamp(m.p[g] * (1 + 0.12 * R.clamp(gap, -1, 1)), this.exportPrice(g), GOODS[g].svc && !GOODS[g].imp ? GOODS[g].p * 2.2 : this.importPrice(g));
      m.last[g] = { made: +s.made.toFixed(1), sold: +s.sold.toFixed(1), imp: +s.imp.toFixed(1), exp: +s.exp.toFixed(1), unmet: +s.unmet.toFixed(1), dem: +s.dem.toFixed(1),
        short: s.dem > 0 ? Math.min(1, (s.imp + s.nosup) / s.dem) : 0, p: +m.p[g].toFixed(2) };
    }
    // the trade depot earns a small fee on everything that crosses the border
    if (this._trade) { let v = 0; for (const g in GOODS) v += (st[g].exp + st[g].imp) * GOODS[g].p * 0.04; const b = Game.s.buildings.find(x => x.type === 'orders'); if (b) { this.creditB(b, v); MoneyBook.flow('fees', v); } }
    if (barn) { let v = 0; for (const g in GOODS) v += stock[g] * GOODS[g].p * 0.02; const b = Game.s.buildings.find(x => x.type === 'barn'); if (b) { this.creditB(b, v); MoneyBook.flow('fees', v); } }
    m.fed = fedN ? fedSum / fedN : 1;
    m.prods = prods.length;
    const imp = Object.keys(GOODS).reduce((a, g) => a + st[g].imp * this.importPrice(g), 0), exp = Object.keys(GOODS).reduce((a, g) => a + st[g].exp * this.exportPrice(g), 0);
    m.trade = { imp: Math.round(imp), exp: Math.round(exp) };
    const foodDem = [...FOOD].reduce((a, g) => a + st[g].dem * GOODS[g].p, 0), foodLocal = [...FOOD].reduce((a, g) => a + Math.min(st[g].dem, st[g].sold) * GOODS[g].p, 0);
    m.foodSelf = foodDem ? foodLocal / foodDem : 1;
    if (Life.month() % 12 === 0) { m.hist.push({ y: Life.year() - 1, fed: +m.fed.toFixed(2), self: +m.foodSelf.toFixed(2), imp: m.trade.imp, exp: m.trade.exp, p: Object.fromEntries(Object.keys(GOODS).map(g => [g, +m.p[g].toFixed(2)])) }); if (m.hist.length > 60) m.hist.shift(); }
    this.news(st);
  },
  payerOf(pr) {
    if (pr.pay === 'state') return { can: () => Math.max(0, Game.s.coins), pay: x => Gov.spend('inputs', x) };
    if (pr.pay === 'owner') {
      const o = Life.get(pr.b.owner);
      return { can: () => Math.max(0, (o ? o.bal : 0) - (pr.b.mcost || 0)), pay: x => { pr.b.mcost = (pr.b.mcost || 0) + x; } };
    }
    return { can: () => Math.max(0, pr.p.bal), pay: x => { pr.p.bal -= x; pr.p.selfCost = (pr.p.selfCost || 0) + x; } };
  },
  creditB(b, v) { if (!b || !(v > 0)) return; if (b.priv) b.mrev = (b.mrev || 0) + v; else { Gov.collect('enterprise', v); b.grevY = (b.grevY || 0) + v; } },
  credit(pr, v) {
    if (!(v > 0)) return;
    if (pr.key === 'farm') { Gov.collect('enterprise', v); const f = Gov.g.farm = Gov.g.farm || {}; f.revY = (f.revY || 0) + v; return; }
    if (pr.b) { this.creditB(pr.b, v); return; }
    const p = pr.p;
    if (pr.lease) { const rent = v * pr.lease * 0.15; Gov.collect('rent', rent); v -= rent; }
    p.bal += v; p.incY += v; p.earned += v; p.selfInc = (p.selfInc || 0) + v;
  },
  news(st) {
    if (Life.quiet) return;
    const m = this.m, mo = Life.month();
    if (mo - (m.newsM || -99) < 24) return;
    const food = [...FOOD].map(g => [g, m.last[g]]).filter(([, x]) => x && x.dem > 5 && x.short > 0.4).sort((a, b) => b[1].short - a[1].short)[0];
    if (food) { m.newsM = mo; Life.addNews('market', `${GOODS[food[0]].n} is short: ${Math.round(food[1].short * 100)}% has to be imported or goes missing. The price is now ${tk(m.p[food[0]])}. Farmers are needed! 🌾`, []); }
  },

  /* ---------- what a citizen expects to earn by producing something ---------- */
  opportunity(type) {
    const m = this.m;
    const t = type === 'farmplot' ? 'crops' : type;
    const R0 = RECIPE[t];
    if (!R0) return -1;
    const V = PRODUCTIVITY * this.wageM(t);
    let rev = 0, cost = 0, short = 0;
    if (R0.crops) {
      const sh = this.cropShares();
      for (const c in sh) { rev += V * sh[c] / GOODS[c].p * m.p[c]; short = Math.max(short, (m.last[c] && m.last[c].short) || 0); }
    } else {
      const main = Object.keys(R0.out)[0];
      const outVal = GOODS[main].p / R0.out[main];
      let inCost = 0; for (const g in R0.in || {}) inCost += R0.in[g] * GOODS[g].p;
      const q = V / Math.max(0.3 * outVal, outVal - inCost);
      for (const g in R0.out) {
        rev += q * outVal * R0.out[g] / GOODS[g].p * m.p[g];
        short = Math.max(short, (m.last[g] && m.last[g].short) || 0);
        for (const d of DOWNSTREAM[g] || []) short = Math.max(short, ((m.last[d] && m.last[d].short) || 0) * 0.8);
      }
      for (const g in R0.in || {}) cost += q * R0.in[g] * m.p[g];
      // services with no customers yet are a risk
      for (const g in R0.out) if (GOODS[g].svc && m.last[g] && m.last[g].dem < 3) rev *= 0.5;
    }
    const wage = this.wageM(t);
    const opp = (rev - cost - wage) / wage + short * 1.5;   // >0: profitable; shortages make it attractive
    // food first, then the basics; comforts come last
    const outs = R0.crops ? ['grain'] : Object.keys(R0.out);
    const w = Math.max(...outs.map(g => FOOD.has(g) || ['feed', 'milk', 'eggs', 'meat', 'fruit'].includes(g) ? 1.5 : ['clothes', 'cloth', 'cotton', 'wool', 'soap', 'health', 'bricks', 'spice', 'street', 'schooling'].includes(g) ? 1.1 : 0.6));
    return opp > 0 ? opp * w : opp;
  },
  /* how many workers a workplace can keep busy: enough to supply its customers */
  /** how many workplaces make a good (counted once a month for all of them, not per workplace) */
  sellerCount(type, main) {
    const key = `${Life.month()}|${Game.s.buildings.length}`;
    if (this._sk !== key) {
      this._sk = key; const byType = new Map(), byGood = new Map();
      for (const x of Game.s.buildings) {
        byType.set(x.type, (byType.get(x.type) || 0) + 1);
        const R1 = RECIPE[x.type];
        if (R1 && R1.out) for (const g in R1.out) byGood.set(g, (byGood.get(g) || 0) + 1);
      }
      this._sT = byType; this._sG = byGood;
    }
    // same count as before: this type, or any workplace whose recipe makes the good
    const t = this._sT.get(type) || 0, g = this._sG.get(main) || 0;
    return RECIPE[type] && RECIPE[type].out && RECIPE[type].out[main] ? g : t + g;
  },
  laborDemand(slot) {
    const type = slot.type, m = this.m;
    if (type === 'field' || type === 'farmplot') return slot.n;            // food can always be sold
    if (type === 'barn') { let v = 0; for (const g in GOODS) v += (m.stock[g] || 0) * GOODS[g].p; return Math.min(slot.n, v > 60 ? 1 + Math.floor(v / 600) : 0); }
    if (type === 'orders') { const t = (m.trade ? m.trade.imp + m.trade.exp : 0); return Math.min(slot.n, t > 80 ? 1 + Math.floor(t / 500) : 0); }
    const R0 = RECIPE[type];
    if (!R0 || !R0.out) return slot.n;                                      // public services keep their staff
    const b = slot.key !== 'farm' ? Life.bmap.get(slot.key) : null;
    if (b && !b.priv && ['hospital', 'school', 'library', 'cinema'].includes(type)) return slot.n;
    const main = Object.keys(R0.out)[0];
    const outVal = GOODS[main].p / R0.out[main];
    let inCost = 0; for (const g in R0.in || {}) inCost += R0.in[g] * GOODS[g].p;
    const perWorker = PRODUCTIVITY * this.wageM(type) / Math.max(0.3 * outVal, outVal - inCost);
    const last = m.last[main];
    const sellers = Math.max(1, this.sellerCount(type, main));
    const dem = (last ? last.dem : 6) * 1.25 / sellers;
    let units = dem;
    let localIn = 0; for (const g in R0.in || {}) localIn += R0.in[g] * m.p[g];
    if (!GOODS[main].svc && this.exportPrice(main) / R0.out[main] > localIn * 1.15 + (outVal - inCost) * 0.5) {
      // exporting pays: process the raw materials the town has left over (or everything if no inputs are needed)
      if (!R0.in) units = Infinity;
      else { let extra = Infinity; for (const g in R0.in) { const x = m.last[g]; extra = Math.min(extra, (x ? x.exp : 0) / R0.in[g]); } units += extra / sellers; }
    }
    let n = Math.round(units / perWorker);
    return Math.max(b && b.priv ? 1 : 0, Math.min(slot.n, n));
  },
  /* how badly the town needs what a workplace makes (0 = plenty … 1 = nothing local) */
  needFor(type) {
    const t = type === 'field' || type === 'farmplot' ? 'crops' : type;
    const R0 = RECIPE[t];
    if (!R0) return 0;
    const m = this.m;
    const goods = R0.crops ? Object.keys(CROP_GOODS).filter(c => CROP_GOODS[c] <= Game.s.level) : Object.keys(R0.out);
    let n = 0;
    for (const g of goods) {
      const x = m.last[g];
      // a shortage matters as much as the money people want to spend on it
      const sh = x ? (x.dem > 0.5 ? x.short * Math.min(1, x.dem * m.p[g] / 25) : 0) : (FOOD.has(g) ? 1 : 0.3);
      n = Math.max(n, sh * (FOOD.has(g) ? 1.5 : 1));
    }
    return n;
  },
  shortages(n = 6) {
    const m = this.m;
    return Object.keys(GOODS).map(g => [g, m.last[g]]).filter(([, x]) => x && x.dem > 2 && x.short > 0.15).sort((a, b) => b[1].short * b[1].dem * GOODS[b[0]].p - a[1].short * a[1].dem * GOODS[a[0]].p).slice(0, n);
  },
  producersOf(g) {
    const out = [];
    for (const t in RECIPE) { const R0 = RECIPE[t]; if ((R0.crops && CROP_GOODS[g]) || (R0.out && R0.out[g])) out.push(t); }
    return out;
  },
};

/* ================= the state bank: loans for people who start something ================= */
Object.assign(Life, {
  loanRoom(p) {
    if (!Gov.g.r.bank || p.defaulted || (p.loan || 0) > 1 || this.ageM(p) < 21 * 12 || this.age(p) > 60) return 0;
    const income = p.job ? this.wageFor(p) / 12 : 0;
    // the bank lends the treasury's money and keeps half of it in reserve
    return Math.max(0, Math.min(4000, 200 + Math.max(0, p.bal) * 1.5 + income * 24, Game.s.coins * 0.5));
  },
  borrow(p, amount, what) {
    amount = Math.ceil(amount);
    if (!(amount > 0)) return 0;
    amount = Math.min(amount, this.loanRoom(p));
    if (amount <= 0) return 0;
    if (Gov.spend('loans', amount, false, 'Business loans') < amount) return 0;
    p.bal += amount;
    p.loan = (p.loan || 0) + amount;
    p.loanPay = Math.max(p.loanPay || 0, Math.ceil(amount / 48 + amount * 0.008));   // about 4 years
    const g = Gov.g;
    g.loansOut = (g.loansOut || 0) + amount;
    this.addEv(p, `Took a loan of ${tk(amount)} from the state bank for ${what}`);
    this.addLedger('loan', 'bank', p.id, amount, `Loan: ${what}`);
    return amount;
  },
  repayLoans() {
    const g = Gov.g;
    for (const p of this.living) {
      if (!(p.loan > 0)) continue;
      const interest = p.loan * 0.008;
      p.loan += interest;
      const pay = Math.min(p.loan, p.loanPay || p.loan);
      const paid = Math.min(Math.max(0, p.bal), pay);
      p.bal -= paid; p.loan -= paid;
      // interest goes to the state (it owns the bank); the principal returns to the bank
      const toInt = Math.min(paid, interest);
      Gov.collect('loanInt', toInt);
      g.loansOut = Math.max(0, (g.loansOut || 0) - (paid - toInt));
      Gov.collect('repaid', paid - toInt);
      if (paid < pay * 0.5) { p.missed = (p.missed || 0) + 1; if (p.missed >= 12) { this.addEv(p, `Could not repay the loan: ${tk(p.loan)} was written off`); g.loansOut = Math.max(0, g.loansOut - p.loan); p.loan = 0; p.defaulted = true; } }
      else p.missed = 0;
      if (p.loan < 0.5) { if (p.loanPay) this.addEv(p, 'Paid back the bank loan in full 🎉'); p.loan = 0; p.loanPay = 0; }
    }
  },
});

/* ================= state land lease (khas land): the landless may farm unused state land ================= */
const Lease = {
  map() { return Game.s.lease || (Game.s.lease = {}); },
  /** who farms which tiles: worked out once (per month, or after a change), not once per person */
  idx() {
    const key = `${Life.month()}|${this.ver || 0}`;
    if (this._ik !== key) {
      this._ik = key; const m = new Map(), l = this.map();
      for (const k in l) { const id = l[k]; let t = m.get(id); if (!t) m.set(id, t = []); t.push(+k); }
      this._idx = m;
    }
    return this._idx;
  },
  tilesOf(pid) { return (this.idx().get(pid) || []).slice(); },
  release(pid) { const l = this.map(); for (const k of this.tilesOf(pid)) delete l[k]; if (this._idx) this._idx.delete(pid); },
  clean() {
    const l = this.map();
    for (const k in l) {
      const p = Life.get(l[k]), x = k % MAP, y = Math.floor(k / MAP);
      if (!Life.alive(p) || p.job !== 'self' || p.self !== 'farmer' || Land.owner(x, y) || Game.at(x, y)) delete l[k];
    }
    this.ver = (this.ver || 0) + 1;
  },
  /** give a farmer two tiles of empty state land near home (returns how many tiles they farm) */
  get(p) {
    let have = this.tilesOf(p.id);
    if (have.length >= 2) return have.length;
    const home = p.home ? Life.bmap.get(p.home) : null;
    const cx = home ? home.gx : 24, cy = home ? home.gy : 24;
    const l = this.map();
    // the free tiles are listed once a month (and when land changes)
    const key = `${Life.month()}|${Game.s.buildings.length}|${Land.ver}|${Game.s.expansions}`;
    if (this._fk !== key) {
      this._fk = key; this._free = [];
      Game.rebuildGrid();
      const LB = Game.landBox();
      for (let y = LB.y0; y < LB.y1; y++) for (let x = LB.x0; x < LB.x1; x++) {
        const i = y * MAP + x;
        if (!Game.isUnlocked(x, y) || Game.grid[i] || Land.owner(x, y)) continue;
        this._free.push(i);
      }
    }
    if (!this._free.length) return have.length;
    // the nearest free tiles (one pass, no sorting of the whole list)
    const want = 2 - have.length, best = [];
    for (const i of this._free) {
      if (l[i]) continue;
      const dx = i % MAP - cx, dy = ((i / MAP) | 0) - cy, d = dx * dx + dy * dy;
      if (best.length < want) { best.push([i, d]); best.sort((a, b) => a[1] - b[1]); }
      else if (d < best[best.length - 1][1]) { best[best.length - 1] = [i, d]; best.sort((a, b) => a[1] - b[1]); }
    }
    for (const [i] of best) l[i] = p.id;
    if (best.length) { const ix = this.idx(); const t = ix.get(p.id) || []; for (const [i] of best) t.push(i); ix.set(p.id, t); }
    return have.length + best.length;
  },
};
window.Lease = Lease;

/* ================= wiring into the life simulation ================= */
Object.assign(Life, {
  /* cars, and the monthly market (households no longer "lose" money: they buy goods) */
  lifestyle() {
    const m = this.month();
    const roads = Game.s.buildings.filter(b => b.type === 'road').length;
    const vat = Gov.rate('vat');
    const saving = new Set((Game.s.life.permits || []).filter(a => a.st === 'pending').map(a => a.by));
    for (const p of this.living) {
      this.ensureTraits(p);
      if (this.ageM(p) < 216) continue;
      if (p.car) { const b0 = p.bal; p.bal = Math.max(0, p.bal - VEHICLES[p.car.m].upkeep); MoneyBook.flow('cars', p.bal - b0); }     // fuel and repairs
      if (roads >= 8 && !saving.has(p.id) && this.ageM(p) >= 240 && (p.job || this.ownsBusiness(p)) && (p.fed ?? 1) > 0.9 && R.rnd() < 0.04) {
        const thrift = p.tr[1] / 100;
        const budget = p.bal * (0.25 + (1 - thrift) * 0.25);
        const cur = p.car ? VEHICLES[p.car.m].price : 0;
        const pick = Object.keys(VEHICLES).filter(k => VEHICLES[k].price <= budget && VEHICLES[k].price > cur * 1.8).pop();
        if (pick && (!p.car || m - p.car.y > 120)) {
          const v = VEHICLES[pick];
          p.bal -= v.price * (1 + vat + Gov.rate('duty'));
          Gov.collect('vat', v.price * vat, 'Cars'); Gov.collect('duty', v.price * Gov.rate('duty'), 'Cars');
          MoneyBook.flow('cars', -v.price);              // cars are made in other towns
          const first = !p.car;
          p.car = { m: pick, y: m, c: R.pick(CAR_COLORS) };
          this.addEv(p, `Bought a ${v.name} for ${tk(v.price)} 🚗`);
          this.addLedger('vehicle', p.id, 'dealer', v.price, v.name);
          if (first || pick === 'luxury') this.addNews('car', `${this.name(p)} bought a ${first ? 'first' : 'new'} ${v.name}! 🚗`, [p.id]);
        }
      }
    }
    for (const p of this.living) if (p.job === 'self') p.selfInc = 0, p.selfCost = 0;
    this.repayLoans();
    Lease.clean();
    Market.step();
    // hunger: hungry people are unhappy, have fewer children and live shorter lives
    for (const p of this.living) {
      const f = p.fed ?? 1;
      if (f < 0.6) { p.hungry = (p.hungry || 0) + 1; if (f < 0.4) p.life -= 1; if (p.g === 'f') p.lastBirth = Math.max(p.lastBirth, m - 6); }
      else p.hungry = 0;
      if (p.hungry === 3) this.addEv(p, 'Going hungry: the family cannot afford enough food');
    }
  },

  /* private enterprises: profit = sales − wages − raw materials − upkeep */
  enterprises() {
    const L = this.L, m = this.month();
    for (const b of Game.s.buildings) {
      if (!b.priv || !b.ent) continue;
      if (b.cons !== undefined) {
        if (b.consM && m >= b.consM) {
          delete b.cons; delete b.consM;
          const o = this.get(b.owner);
          this.addNews('opened', `${b.ent.name} is now open! Owner: ${this.name(o)}. 🎉`, o ? [o.id] : []);
          Events.emit('entOpened', b);
        }
        continue;
      }
      const owner = this.get(b.owner);
      // wages were paid from the company's account on payday (see Life.economy)
      const wages = b.mwage || 0; b.mwage = 0;
      const upkeep = BUILDINGS[b.type].cost * 0.004;
      const rev = b.mrev || 0, inputs = b.mcost || 0;
      const profit = rev - wages - inputs - upkeep;
      const tax = Math.max(0, profit) * Gov.rate('business');
      Gov.collect('business', tax);
      Market.construction(upkeep * 0.5);
      MoneyBook.flow('materials', -upkeep * 0.5);          // spare parts from outside
      const e = b.ent;
      e.lastRev = Math.round(rev * 100) / 100;
      e.revY = (e.revY || 0) + rev; e.profY = (e.profY || 0) + profit - tax; e.costY = (e.costY || 0) + inputs + wages;
      b.mrev = 0; b.mcost = 0;
      if (this.alive(owner)) {
        owner.tax += tax;
        // the company's own account takes the profit (or the loss); the owner and shareholders are paid from it
        Company.settle(b, owner, profit - tax, wages);
      }
      e.lastProf = Math.round((profit - tax) * 100) / 100;
      if (m % 12 === 0) { e.rev = Math.round(e.revY); e.prof = Math.round(e.profY); e.cost = Math.round(e.costY); e.revY = 0; e.profY = 0; e.costY = 0; e.value = Math.round(Math.max(BUILDINGS[b.type].cost * 3, e.invest * 0.6 + Math.max(0, e.prof) * 4)); }
      if ((e.loss || 0) >= 6 || !this.alive(owner)) {
        if (this.alive(owner)) this.addEv(owner, `${e.name} went bankrupt`);
        this.addNews('bankrupt', `${e.name} went bankrupt: sales did not cover wages and costs. The building now stands empty. 🏚️`, owner ? [owner.id] : []);
        Company.dissolve(b, this.alive(owner) ? owner : null, 'estate');
        b.priv = false; b.owner = null; delete b.ent; b.closed = true;
        for (const w of this.workers.get(b.id) || []) { w.job = null; this.addEv(w, 'Lost the job: the business closed'); }
        Land.transfer(b, 0);
      }
    }
    this.applications();
  },

  /* the self-employed choose the work that pays best right now */
  informal() {
    const m = this.month();
    const mk = Market.m;
    const adults = this.living.filter(p => (p.job === 'self' || !p.job) && this.ageM(p) >= 216 && this.ageM(p) < this.retireAgeM(p) && !this.isStudent(p));
    if (!adults.length) return;
    // what each kind of self-employment earned last month
    const inc = {}, cnt = {};
    for (const p of this.living) if (p.job === 'self' && p.selfInc != null) { inc[p.self] = (inc[p.self] || 0) + p.selfInc - (p.selfCost || 0); cnt[p.self] = (cnt[p.self] || 0) + 1; }
    const avg = k => cnt[k] ? inc[k] / cnt[k] : { builder: 40, farmer: 45, tailor: 30, vendor: 32, rickshaw: 32, tea: 32 }[k];
    const lc = Land.counts();
    const famLand = p => { let t = 0; for (const id of [p.id, p.spouse, p.father, p.mother]) { if (!id) continue; const h = lc.get(id); if (h) t += h.vacant; } return t; };
    const sites = Game.s.buildings.filter(b => b.cons !== undefined && b.type !== 'road' && b.type !== 'path');
    let builderSlots = Math.ceil((mk.consHist || 0) * 0.45 / 40);
    for (const p of adults) {
      if (!p.job) { p.idle = (p.idle || 0) + 1; if (p.idle < 3) continue; }
      const opts = [];
      if (builderSlots > 0 && sites.length && (p.g === 'm' || R.rnd() < 0.3)) opts.push(['builder', avg('builder')]);
      if (famLand(p) >= 2 || Lease.tilesOf(p.id).length || Land.stateTiles() > 20) opts.push(['farmer', avg('farmer') * 1.1]);
      opts.push(['tailor', avg('tailor') * (mk.last.clothes && mk.last.clothes.short > 0.3 ? 1.3 : 1)]);
      opts.push([p.g === 'm' ? 'rickshaw' : 'vendor', avg(p.g === 'm' ? 'rickshaw' : 'vendor')], ['tea', avg('tea')]);
      // stick with the current work unless something else pays clearly more
      const cur = p.job === 'self' ? opts.find(o => o[0] === p.self) : null;
      let best = opts.sort((a, b) => b[1] - a[1])[0];
      if (cur && cur[1] > best[1] * 0.8 && R.rnd() < 0.85) best = cur;
      else if (R.rnd() < 0.25) best = opts[Math.floor(R.rnd() * opts.length)];
      const k = best[0];
      if (k === 'builder') builderSlots--;
      const changed = p.job !== 'self' || p.self !== k;
      p.job = 'self'; p.self = k; p.idle = 0;
      p.site = k === 'builder' ? (sites[Math.floor(R.rnd() * sites.length)] || {}).id : null;
      if (changed) this.addEv(p, `Started working as ${INFORMAL[k].t.toLowerCase()}`);
    }
  },
});

(function wireEconomy() {
  // a new town: the old bakery is run by one of the founders as a family business
  const baseInit = Life.init;
  Life.init = function () {
    const fresh = baseInit.call(this);
    if (fresh && false) {
      const b = Game.s.buildings.find(x => x.type === 'bakery' && !x.owner);
      const p = [...this.people.values()].sort((a, c) => (c.tr ? c.tr[0] : 0) - (a.tr ? a.tr[0] : 0))[0];
      if (b && p) {
        b.owner = p.id; b.priv = true;
        b.ent = { name: `${p.ln} Bakery`, invest: this.bizCost('bakery'), founded: 0, value: this.bizCost('bakery'), wm: 1, crop: 'wheat' };
        p.job = b.id;
        Land.transfer(b, p.id);
        this.addEv(p, `Runs the family bakery, ${b.ent.name}`);
        this.buildIndex();
      }
    }
    return fresh;
  };
  // layoffs: workplaces with too few customers let workers go (owners stay)
  const baseJobs = Life.jobs;
  Life.jobs = function () {
    if (this.month() % 3 === 0) {
      for (const s of this.jobSlots()) {
        const ws = (this.workers.get(s.key) || []).filter(w => { const b = this.bmap.get(w.job); return !(b && b.owner === w.id); });
        const extra = ws.length - s.n;
        if (extra <= 0) continue;
        for (const w of ws.slice(-extra)) {
          w.job = null; w.idle = 0;
          this.addEv(w, `Lost the job as ${JOBS[s.type][1]}: not enough customers`);
        }
      }
      this.buildIndex();
    }
    baseJobs.call(this);
  };
  // people take the jobs the town needs most: workplaces making scarce goods (food first) attract workers
  const baseSlots = Life.jobSlots;
  Life.jobSlots = function () {
    const slots = baseSlots.call(this);
    const hungry = (Market.m.fed ?? 1) < 0.9;
    for (const s of slots) { const b = Life.bmap.get(s.key); s.n = b && b.closed ? 0 : Math.min(s.n, Market.laborDemand(s)); }
    for (const s of slots) {
      const need = Market.needFor(s.type);
      s.prio = JOBS[s.type][2] * (1 + 1.5 * need) * (hungry && (s.type === 'field' || s.type === 'farmplot' || BUILDINGS[s.type].cat === 'farm') ? 1.6 : 1);
    }
    return slots;
  };
  // income of the self-employed now comes from their own sales
  const baseWage = Life.wageFor;
  Life.wageFor = function (p) {
    if (p.job === 'self') return Math.max(0, ((p.selfInc || 0) - (p.selfCost || 0))) * 12;
    return baseWage.call(this, p);
  };
  // construction money flows into the economy (bricks + building workers)
  const baseHouse = Life.startHouse;
  Life.startHouse = function (h, type, gx, gy, rental) {
    const b = baseHouse.call(this, h, type, gx, gy, rental);
    // the builders get the price without the VAT (the VAT already went to the treasury)
    const cost = this.buildCost(type), vat = cost * Gov.rate('vat') / (1 + Gov.rate('vat'));
    Market.construction(cost - vat);
    return b;
  };
  const baseApprove = Life.approve;
  Life.approve = function (app) {
    const err = baseApprove.call(this, app);
    if (!err && app.st === 'approved') {
      if (app.kind === 'public') Market.construction(Gov.publicCost(app.type));
      else if (app.kind === 'road') Market.construction((app.tiles || []).length * ROAD_TILE_COST);
      else if (app.kind === 'expand') Market.construction(CHUNK * ROAD_TILE_COST);
      else Market.construction(app.inv || 0);
    }
    return err;
  };
  const basePlace = Game.placeNew;
  Game.placeNew = function (type, gx, gy) { const before = this.s.coins; const b = basePlace.call(this, type, gx, gy); if (b) Market.construction(before - this.s.coins); return b; };
  // state enterprises: their sales already went to the treasury (Market.credit); keep yearly figures
  Gov.publicEnterprises = function () {
    const m = Life.month();
    for (const b of Game.s.buildings) {
      if (b.priv || b.owner || b.cons !== undefined) continue;
      const d = BUILDINGS[b.type];
      if (d.cat === 'house' || d.cat === 'road' || d.cat === 'decor') continue;
      const upkeep = (d.cost || 100) * 0.002;
      this.spend('upkeep', upkeep);
      if (m % 12 === 0) { b.grev = Math.round(b.grevY || 0); b.gwage = Math.round(b.wy || 0); b.grevY = 0; b.wy = 0; }
    }
    const f = this.g.farm = this.g.farm || {};
    if (m % 12 === 0) { f.rev = Math.round(f.revY || 0); f.revY = 0; }
  };
  // happiness & mood: food on the table matters most
  const baseParts = Game.happinessParts;
  Game.happinessParts = function () {
    const parts = baseParts.call(this);
    if (this.s && this.s.market && Life.ready) {
      const f = this.s.market.fed ?? 1;
      parts.push({ icon: '🍚', name: f >= 0.95 ? 'Everyone has enough food' : `Food: ${Math.round(f * 100)}% of needs met`, v: Math.round(f >= 0.95 ? 6 : -(1 - f) * 40) });
    }
    return parts;
  };
  const baseMood = Life.mood;
  Life.mood = function (p) { let v = baseMood.call(this, p); const f = p.fed ?? 1; if (f < 0.95) v -= Math.round((1 - f) * 45); return Math.max(0, Math.min(100, v)); };
  const baseWish = Life.wish;
  Life.wish = function (p) {
    if (p.dead == null && this.age(p) >= 16 && (p.fed ?? 1) < 0.7) return { i: '🍚', t: 'Worried about feeding the family' };
    if (p.dead == null && this.age(p) >= 22 && p.tr && p.tr[0] >= 55 && !p.plan && !this.ownsBusiness(p)) {
      const sh = Market.shortages(1)[0];
      if (sh && R.rnd() < 0.5) return { i: GOODS[sh[0]].i, t: `Thinks the town needs more ${GOODS[sh[0]].n.toLowerCase()}` };
    }
    return baseWish.call(this, p);
  };
})();
