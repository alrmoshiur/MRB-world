/* MRB World — society layer: personalities, wealth classes, lifestyles, cars,
   wishes, daily activity, and citizen-owned enterprises that need the Mayor's permit. */
'use strict';

const TRAITS = ['Ambition', 'Thrift', 'Intelligence', 'Sociability', 'Risk-taking'];
const VEHICLES = {
  scooter: { name: 'Scooter', price: 600, upkeep: 2 },
  city: { name: 'City Car', price: 2600, upkeep: 5 },
  sedan: { name: 'Family Sedan', price: 5200, upkeep: 8 },
  suv: { name: 'SUV', price: 9500, upkeep: 12 },
  luxury: { name: 'Luxury Car', price: 22000, upkeep: 20 },
};
const CAR_COLORS = ['#e74c3c', '#3f7fd0', '#f1c40f', '#ffffff', '#2ecc71', '#2b2b2b', '#9b59b6', '#ff8c42', '#c0c7cf'];
const WEALTH_CLASSES = [
  { id: 'poor', name: 'Poor', icon: '🪫' },
  { id: 'working', name: 'Working class', icon: '🧰' },
  { id: 'middle', name: 'Middle class', icon: '🏠' },
  { id: 'upper', name: 'Upper middle', icon: '💼' },
  { id: 'rich', name: 'Rich', icon: '💎' },
];

// private farm plot (only citizens build these)
BUILDINGS.farmplot = { name: 'Private Farm', cat: 'farm', w: 2, h: 2, cost: 150, level: 1, xp: 0, privateOnly: true, desc: 'A family farm run by a citizen.' };
JOBS.farmplot = [2, 'Farm Hand', 600, 0];
const AUTO_APPROVE_MONTHS = 20;  // 10 real minutes (1 month = 30 s)
const HELD_PATIENCE = 60;       // 30 real minutes: how long a citizen waits for a decision only the government can take
const ENT_TYPES = ['farmplot', 'coop', 'cowshed', 'sheepfold', 'pigsty', 'apiary', 'bakery', 'feedmill', 'dairy', 'sweets', 'textile', 'juicebar',
  'fastfood', 'grill', 'soapworks', 'toyfactory', 'cafe', 'grocery', 'boutique', 'restaurant', 'spa', 'toystore', 'hotel',
  'mine', 'school', 'hospital', 'library', 'cinema'];
const PRIVATE_NAMES = { school: 'Private School', hospital: 'Clinic', library: 'Book House', cinema: 'Cinema Hall', mine: 'Mining Co.', farmplot: 'Family Farm' };

Object.assign(Life, {
  /* ================= personality ================= */
  ensureTraits(p) {
    if (p.tr) return;
    const par = [this.get(p.father), this.get(p.mother)].filter(x => x && x.tr);
    p.tr = [0, 1, 2, 3, 4].map(i => {
      const base = par.length ? par.reduce((a, q) => a + q.tr[i], 0) / par.length : R.int(25, 85);
      return Math.round(R.clamp(base + R.gauss(0, 18), 3, 99));
    });
  },
  trait(p, i) { this.ensureTraits(p); return p.tr[i]; },

  /* ================= money & class ================= */
  netWorth(p) {
    let nw = p.bal;
    for (const b of Game.s.buildings) if (b.owner === p.id) nw += (b.ent ? b.ent.value : b.value) || 0;
    if (p.car) nw += VEHICLES[p.car.m].price * 0.5;
    return nw;
  },
  classify() {
    const adults = this.living.filter(p => this.ageM(p) >= 216);
    const nw = adults.map(p => [p, this.netWorth(p)]).sort((a, b) => a[1] - b[1]);
    const n = nw.length;
    nw.forEach(([p, v], i) => {
      const r = n > 1 ? i / (n - 1) : 0.5;
      let c = r < 0.2 ? 0 : r < 0.5 ? 1 : r < 0.8 ? 2 : r < 0.95 ? 3 : 4;
      if (v < 150) c = 0;
      if (v > 60000) c = Math.max(c, 4);
      p.cls = c; p.nw = Math.round(v);
    });
    for (const p of this.living) {
      if (this.ageM(p) >= 216) continue;
      const par = [this.get(p.father), this.get(p.mother)].filter(x => this.alive(x));
      p.cls = par.length ? Math.max(...par.map(q => q.cls || 0)) : 1;
      p.nw = Math.round(p.bal);
    }
  },
  wealthClass(p) { return WEALTH_CLASSES[p.cls ?? 1]; },

  /* ================= lifestyle: spending & cars ================= */
  lifestyle() {
    const m = this.month();
    const roads = Game.s.buildings.filter(b => b.type === 'road').length;
    let salesTax = 0;
    // citizens waiting for a permit keep their savings for the project
    const saving = new Set((Game.s.life.permits || []).filter(a => a.st === 'pending').map(a => a.by));
    for (const p of this.living) {
      this.ensureTraits(p);
      if (this.ageM(p) < 216) continue;
      const thrift = p.tr[1] / 100;
      // discretionary spending grows with income and wealth, shrinks with thrift
      const monthlyIncome = (p.incY || 0) / Math.max(1, (m % 12) + 1);
      const spend = Math.max(0, monthlyIncome * 0.35 + p.bal * 0.003) * (1.15 - thrift);
      const s = saving.has(p.id) ? 0 : Math.min(p.bal * 0.5, spend);
      if (s > 0) { p.bal -= s; salesTax += s * Gov.rate('vat') / (1 + Gov.rate('vat')); p.spent = (p.spent || 0) + s; }
      if (p.car) p.bal = Math.max(0, p.bal - VEHICLES[p.car.m].upkeep);
      // buying a car
      if (roads >= 8 && !saving.has(p.id) && this.ageM(p) >= 240 && (p.job || this.ownsBusiness(p)) && R.rnd() < 0.04) {
        const budget = p.bal * (0.25 + (1 - thrift) * 0.25);
        const cur = p.car ? VEHICLES[p.car.m].price : 0;
        const pick = Object.keys(VEHICLES).filter(k => VEHICLES[k].price <= budget && VEHICLES[k].price > cur * 1.8).pop();
        if (pick && (!p.car || m - p.car.y > 120)) {
          const v = VEHICLES[pick];
          p.bal -= v.price;
          salesTax += v.price * Gov.rate('vat') / (1 + Gov.rate('vat'));
          const first = !p.car;
          p.car = { m: pick, y: m, c: R.pick(CAR_COLORS) };
          this.addEv(p, `Bought a ${v.name} for ${tk(v.price)} 🚗`);
          this.addLedger('vehicle', p.id, 'dealer', v.price, v.name);
          if (first || pick === 'luxury') this.addNews('car', `${this.name(p)} bought a ${first ? 'first' : 'new'} ${v.name}! 🚗`, [p.id]);
        }
      }
    }
    Gov.collect('vat', salesTax);
  },

  /* ================= enterprises ================= */
  ownsBusiness(p) { return Game.s.buildings.some(b => b.priv && b.owner === p.id); },
  businessesOf(p) {
    // indexed once per change of buildings (asked for thousands of times a month)
    const key = Game.s.buildings.length + ':' + this.month() + ':' + (this._boV || 0);
    if (this._boK !== key) { this._boK = key; const m = this._bo = new Map(); for (const b of Game.s.buildings) if (b.priv && b.owner) { let l = m.get(b.owner); if (!l) m.set(b.owner, l = []); l.push(b); } }
    return (this._bo.get(p.id) || []).filter(b => b.priv && b.owner === p.id);
  },
  entName(b) { return b.ent ? b.ent.name : BUILDINGS[b.type].name; },
  investment(type) { return BUILDINGS[type].cost * 6 + this.landPrice() * BUILDINGS[type].w * BUILDINGS[type].h; },
  permitFee(type) { return Math.round(BUILDINGS[type].cost * 0.5 + 20); },
  enterprises() {
    const L = this.L;
    const m = this.month();
    const pop = this.livingCount;
    const counts = {};
    for (const b of Game.s.buildings) if (ENT_TYPES.includes(b.type)) counts[b.type] = (counts[b.type] || 0) + 1;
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
      const staff = (this.workers.get(b.id) || []).filter(w => w.id !== b.owner);
      const wages = staff.reduce((a, w) => a + this.wageFor(w) / 12, 0);
      const j = JOBS[b.type] || [2, '', 700];
      const demand = R.clamp(pop / (30 * (counts[b.type] || 1)), 0.35, 1.6);
      const skill = owner && owner.tr ? 0.75 + (owner.tr[2] + owner.tr[0]) / 400 : 1;
      const revenue = (j[2] / 12) * 1.5 * (staff.length + 1) * demand * skill * (0.9 + R.rnd() * 0.2) * (0.7 + Game.happiness() / 250);
      const upkeep = BUILDINGS[b.type].cost * 0.004;
      const profit = revenue - wages - upkeep;
      const tax = Math.max(0, profit) * Gov.rate('business');
      Gov.collect('business', tax);
      const e = b.ent;
      e.revY = (e.revY || 0) + revenue; e.profY = (e.profY || 0) + profit - tax;
      if (this.alive(owner)) {
        owner.bal += profit - tax;
        owner.incY = (owner.incY || 0) + Math.max(0, profit - tax);
        owner.earned += Math.max(0, profit - tax); owner.tax += tax;
        if (owner.bal < 0) { e.loss = (e.loss || 0) + 1; owner.bal = 0; } else e.loss = 0;
      }
      if (m % 12 === 0) { e.rev = Math.round(e.revY); e.prof = Math.round(e.profY); e.revY = 0; e.profY = 0; e.value = Math.round(Math.max(BUILDINGS[b.type].cost * 3, e.invest * 0.6 + Math.max(0, e.prof) * 4)); }
      if ((e.loss || 0) >= 6 || !this.alive(owner)) {
        // bankrupt (or no heir): the town takes it over
        if (this.alive(owner)) this.addEv(owner, `${e.name} went bankrupt`);
        this.addNews('bankrupt', `${e.name} went bankrupt. The town took it over. 🏛️`, owner ? [owner.id] : []);
        b.priv = false; b.owner = null; delete b.ent;
      }
    }
    this.applications();
  },
  wageFor(p) {
    const t = this.jobType(p);
    if (!t) return 0;
    const b = p.job !== 'farm' ? this.bmap.get(p.job) : null;
    if (b && b.priv && b.owner === p.id) return 0;
    return this.wageOf(t, p.edu) * (b && b.priv && b.ent ? b.ent.wm || 1 : 1);
  },

  /* citizens apply to the Mayor for permission to open a business */
  applications() {
    const L = this.L;
    L.permits = L.permits || [];
    const m = this.month();
    // a permit the Mayor leaves pending for 10 minutes (20 game months) is approved automatically
    for (const a of L.permits) {
      if (a.st === 'pending' && m - a.m >= AUTO_APPROVE_MONTHS) {
        const err = this.approve(a);
        a.auto = true;
        if (err && /land/i.test(err) && a.st === 'pending' && (a.retries || 0) < 6) {
          // approved, but waiting for land: try again in 6 minutes and tell developers land is needed
          a.retries = (a.retries || 0) + 1; a.m = m - AUTO_APPROVE_MONTHS + 12; L.noLand = m; a.waitLand = true;
          continue;
        }
        if (err) { a.st = 'expired'; a.why = err; }
        else this.addNews('approved', `${a.name} was approved automatically after 10 minutes. ✅`, [a.by]);
      }
    }
    if (this.devApplications) this.devApplications();
    const pending = L.permits.filter(a => a.st === 'pending').length;
    if (pending >= 5 || this.livingCount < 6) return;
    const sm = this._sumCache && Date.now() - this._sumT < 2000 ? this._sumCache : (this._sumCache = this.summary(), this._sumT = Date.now(), this._sumCache);
    const jobless = sm.adults ? sm.unemployed / sm.adults : 0;
    const types = ENT_TYPES.filter(t => BUILDINGS[t].level <= Game.s.level);
    for (const p of this.living) {
      const a = this.ageM(p);
      if (a < 22 * 12 || a > 60 * 12) continue;
      this.ensureTraits(p);
      if (p.tr[0] < 45 || p.tr[4] < 30) continue;
      if (this.businessesOf(p).length >= 2 || L.permits.some(x => x.by === p.id && x.st === 'pending')) continue;
      if (p.rej && m - p.rej < 36) continue;
      if (R.rnd() > (0.01 + (p.tr[0] - 45) / 3000) * (1 + jobless * 4)) continue;
      // choose a business: their own trade first, else what the town lacks
      const own = this.jobType(p);
      const counts = {};
      for (const b of Game.s.buildings) counts[b.type] = (counts[b.type] || 0) + 1;
      const civic = ['school', 'hospital', 'library', 'cinema', 'mine'];
      const options = types.filter(t => this.investment(t) <= p.bal + (this.get(p.spouse) || { bal: 0 }).bal * 0.5
        && (!civic.includes(t) || (counts[t] || 0) < 1 + Math.floor(this.livingCount / 150))
        && !L.permits.some(x => x.st === 'pending' && x.type === t));
      if (!options.length) continue;
      const type = options.includes(own) && R.rnd() < 0.6 ? own : options.sort((x, y) => (counts[x] || 0) - (counts[y] || 0) || R.rnd() - 0.5)[0];
      const spot = this.findPlot(type, true);
      const inv = this.investment(type);
      const name = `${p.ln} ${PRIVATE_NAMES[type] || BUILDINGS[type].name}`;
      const app = { id: (L.permitSeq = (L.permitSeq || 0) + 1), by: p.id, type, name, inv, jobs: Math.floor(JOBS[type] ? JOBS[type][0] : 2), m, st: 'pending', gx: spot ? spot.gx : null, gy: spot ? spot.gy : null };
      L.permits.unshift(app);
      if (L.permits.length > 80) L.permits.length = 80;
      this.addEv(p, `Applied to the Mayor for a permit to open ${name}`);
      this.addNews('permit', `${this.name(p)} applied for a permit to open ${name}. 📝`, [p.id]);
      Events.emit('permitNew', app);
      break;
    }
  },
  approve(app) {
    const p = this.get(app.by);
    const d = BUILDINGS[app.type];
    if (!this.alive(p)) { app.st = 'expired'; return 'The applicant has passed away.'; }
    let spot = app.gx != null && Game.canPlace(app.type, app.gx, app.gy) ? { gx: app.gx, gy: app.gy } : this.findPlot(app.type, true);
    if (!spot) return 'No free land beside a road for this business. Expand or build roads, then try again.';
    const sp = this.get(p.spouse);
    const funds = p.bal + (this.alive(sp) ? sp.bal * 0.5 : 0);
    if (funds < app.inv) { app.st = 'expired'; return `${p.fn} no longer has enough money (${Math.round(funds)} of ${app.inv}).`; }
    const land = this.landPrice() * d.w * d.h, fee = this.permitFee(app.type);
    let need = app.inv;
    const fromP = Math.min(p.bal, need); p.bal -= fromP; need -= fromP;
    if (need > 0 && sp) sp.bal -= need;
    Game.addCoins(fee);
    this.payLand(p, land, spot.gx, spot.gy, `Business plot for ${app.name}`);
    const b = Game.makeBuilding(app.type, spot.gx, spot.gy);
    b.owner = p.id; b.priv = true;
    b.ent = { name: app.name, invest: app.inv, founded: this.month(), value: app.inv, wm: +(0.9 + (100 - p.tr[1]) / 300).toFixed(2), crop: R.pick(Object.keys(CROPS).filter(c => CROPS[c].level <= Game.s.level)) };
    b.consM = this.month() + Math.max(2, Math.ceil((d.build || 20) / 30));
    b.cons = Date.now() + (b.consM - this.month()) * LIFE.MONTH_MS;
    delete b.rentAt;
    Game.s.buildings.push(b); Game.dirtyGrid = true;
    p.job = b.id;
    app.st = 'approved'; app.bid = b.id; app.decided = this.month();
    this.addEv(p, `The Mayor approved the permit! Started building ${app.name}`);
    this.addLedger('permit', p.id, 'town', fee, `Permit fee: ${app.name}`);
    this.addLedger('construction', p.id, 'builders', app.inv - land, app.name);
    this.addNews('approved', `The Mayor approved ${app.name}. Construction has begun! 🏗️`, [p.id]);
    this.buildIndex();
    return null;
  },
  reject(app) {
    const p = this.get(app.by);
    app.st = 'rejected'; app.decided = this.month();
    if (this.alive(p)) { p.rej = this.month(); this.addEv(p, `The Mayor rejected the permit for ${app.name} 😞`); }
    this.addNews('rejected', `The Mayor rejected the permit for ${app.name}.`, p ? [p.id] : []);
  },
  pendingPermits() { return (Game.s.life.permits || []).filter(a => a.st === 'pending'); },

  /* ================= wishes, mood & activity ================= */
  mood(p) {
    if (p.dead != null) return 0;
    let v = 60;
    const a = this.age(p);
    if (a >= 18 && a < LIFE.RETIRE && !this.isStudent(p)) v += p.job ? 10 : -20;
    if (!p.home) v -= 25; else { const b = this.bmap.get(p.home); if (b && this.residentsOf(b).length > this.capacity(b)) v -= 8; if (b && (b.owner === p.id || b.owner === p.spouse)) v += 8; }
    if (p.car) v += 5;
    if (p.spouse) v += 6;
    v += ((p.cls ?? 1) - 1.5) * 5;
    if (p.rej && this.month() - p.rej < 24) v -= 12;
    v += (Game.happiness() - 50) / 5;
    return Math.round(R.clamp(v, 0, 100));
  },
  wish(p) {
    if (p.dead != null) return { i: '🕊️', t: 'Rest in peace' };
    this.ensureTraits(p);
    const a = this.age(p), tr = p.tr;
    if (a < 6) return { i: '🧸', t: 'Wants to play all day' };
    if (a < 18) {
      if (!this.has('school')) return { i: '🏫', t: 'Wishes the town had a school' };
      if (tr[2] > 75) return { i: '🩺', t: 'Dreams of becoming a doctor' };
      if (tr[0] > 70) return { i: '🏭', t: 'Wants to own a big company one day' };
      if (tr[3] > 70) return { i: '🎤', t: 'Wants to be famous' };
      return { i: '⚽', t: 'Loves playing with friends' };
    }
    if (a >= LIFE.RETIRE) return { i: '🌳', t: tr[3] > 60 ? 'Enjoys chatting with the neighbours' : 'Enjoying a quiet retirement' };
    const st = this.isStudent(p);
    if (st) return { i: '🎓', t: 'Studying hard for a degree' };
    if (a >= 18 && !this.has('university') && tr[2] > 65 && p.edu < 2) return { i: '🎓', t: 'Wishes the town had a university' };
    if (!p.job && !this.ownsBusiness(p)) return { i: '💼', t: 'Looking for a job' };
    if (!p.home) return { i: '🏠', t: 'Needs a place to live' };
    const home = this.bmap.get(p.home);
    if (p.spouse && home && home.owner !== p.id && home.owner !== p.spouse) return { i: '🏡', t: 'Saving to buy a home of their own' };
    if (!p.spouse && a >= 19 && a < 45) return { i: '💍', t: 'Hopes to find a life partner' };
    // the two big goals: children, and earning more
    { const w = p.g === 'f' ? p : this.get(p.spouse); if (w && this.alive(w) && w.kids.length < w.wantKids && this.age(w) < 45) return { i: '👶', t: `Wants more children (${w.kids.length} of ${w.wantKids})` }; }
    if ((p.cls ?? 1) <= 1 && p.kids.length) return { i: '💰', t: 'Working hard to earn more for the children' };
    if ((p.cls ?? 1) <= 2 && p.job && p.job !== 'self') return { i: '📈', t: 'Looking for a better-paid job' };
    if (this.ownsBusiness(p)) return { i: '📈', t: 'Working to grow the business' };
    if (tr[0] >= 55 && tr[4] >= 40) return { i: '🏭', t: 'Dreams of opening a business' };
    if (!p.car && a >= 20) return { i: '🚗', t: 'Saving up for a car' };
    if (p.g === 'f' && p.spouse && p.kids.length < p.wantKids && a < 45) return { i: '👶', t: 'Wants more children' };
    if ((p.cls ?? 1) >= 4) return { i: '🏖️', t: 'Enjoying the good life' };
    if ((p.cls ?? 1) === 0) return { i: '🪙', t: 'Struggling to make ends meet' };
    return { i: '😊', t: 'Content with life' };
  },
  dayPart() {
    const ph = World.phase();
    if (ph < 0.08 || ph > 0.95) return 'morning';
    if (ph < 0.42) return 'day';
    if (ph < 0.56) return 'evening';
    return 'night';
  },
  activity(p) {
    if (p.dead != null) return { i: '🕊️', t: 'Rest in peace' };
    const part = this.dayPart();
    const a = this.age(p);
    const h = (p.id * 7) % 5;
    if (part === 'night') return { i: '😴', t: 'Sleeping' };
    if (a < 3) return { i: '🍼', t: 'At home with family' };
    const st = this.isStudent(p);
    const jt = this.jobType(p);
    const job = jt ? p.job : null;   // a workplace that was pulled down is no job
    const place = job === 'farm' ? 'the town farms' : job ? (this.bmap.get(job) && this.bmap.get(job).ent ? this.bmap.get(job).ent.name : BUILDINGS[jt] ? BUILDINGS[jt].name : 'work') : '';
    if (part === 'morning') {
      if (st) return { i: '🎒', t: st === 'school' ? 'Going to school' : 'Going to university' };
      if (job) return { i: p.car ? '🚗' : '🚶', t: `${p.car ? 'Driving' : 'Walking'} to ${place}` };
      return { i: '☕', t: 'Having breakfast at home' };
    }
    if (part === 'day') {
      if (st) return { i: '📚', t: st === 'school' ? 'In class at school' : 'Attending lectures at university' };
      if (job) {
        const b = this.bmap.get(job);
        if (b && b.priv && b.owner === p.id) return { i: '👔', t: `Running ${place}` };
        if (jt === 'field' || jt === 'farmplot') return { i: '🌾', t: `Farming at ${place}` };
        return { i: '🛠️', t: JOBS[jt] ? `Working as ${JOBS[jt][1]} at ${place}` : `Working at ${place}` };
      }
      if (a >= LIFE.RETIRE) return [{ i: '🌳', t: 'Walking in the park' }, { i: '🏠', t: 'Relaxing at home' }, { i: '🗣️', t: 'Chatting with neighbours' }, { i: '📰', t: 'Reading the news' }, { i: '🧺', t: 'Shopping at the market' }][h];
      if (a >= 18) return { i: '🔎', t: 'Looking for work' };
      return { i: '⚽', t: 'Playing outside' };
    }
    if (job || st) return [{ i: p.car ? '🚗' : '🚶', t: 'Heading home' }, { i: '🛍️', t: 'Shopping after work' }, { i: '🍽️', t: 'Having dinner with family' }, { i: '📺', t: 'Watching TV at home' }, { i: '👪', t: 'Visiting relatives' }][h];
    return [{ i: '🍽️', t: 'Cooking dinner' }, { i: '📺', t: 'Watching TV' }, { i: '👪', t: 'Spending time with family' }, { i: '🚶', t: 'Evening walk' }, { i: '🏠', t: 'Relaxing at home' }][h];
  },
});

/* ---------- hook into the monthly step ---------- */
(function patchLife() {
  const baseStep = Life.step;
  Life.step = function () {
    baseStep.call(this);
    this.buildIndex();
    this.lifestyle();
    this.enterprises();
    this.classify();
  };
  const baseMake = Life.makePerson;
  Life.makePerson = function (o) { const p = baseMake.call(this, o); this.ensureTraits(p); return p; };
  // wages: owners take profit instead of salary; private employers set their own pay
  const baseWage = Life.wageOf;
  Life.economyWage = function (p) { return this.wageFor(p); };
  void baseWage;
  // job titles for business owners
  const baseTitle = Life.jobTitle;
  Life.jobTitle = function (p) {
    if (p.job && p.job !== 'farm') { const b = this.bmap.get(p.job); if (b && b.priv && b.owner === p.id) return 'Business Owner'; }
    return baseTitle.call(this, p);
  };
  // smart students: university needs intelligence
  const baseStudent = Life.isStudent;
  Life.isStudent = function (p) {
    const s = baseStudent.call(this, p);
    if (s === 'university' && p.tr && p.tr[2] < 45) return null;
    return s;
  };
  // the player's own counts & production ignore private enterprises
  const baseOwned = Game.ownedCount;
  Game.ownedCount = function (type) { return this.s.buildings.filter(b => b.type === type && !b.priv).length; };
  void baseOwned;
  const baseAvail = Game.availableItems;
  Game.availableItems = function () {
    const priv = this.s.buildings.filter(b => b.priv);
    const keep = this.s.buildings;
    this.s.buildings = keep.filter(b => !b.priv);
    try { return baseAvail.call(this); } finally { this.s.buildings = keep; }
    void priv;
  };
  const baseCanSell = Game.canSell;
  Game.canSell = function (b) { return !b.priv && baseCanSell.call(this, b); };
})();
