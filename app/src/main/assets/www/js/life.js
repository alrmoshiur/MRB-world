/* MRB World — citizen life simulation.
   Every citizen is a real person with a name, family, job, bank account and home.
   Time scale: 1 game month = 30 s real → 1 year = 6 min, 20 years = 2 h, 80 years = 8 h. */
'use strict';

const LIFE = {
  MONTH_MS: 30000,
  ADULT: 18, RETIRE: 65, FERTILE_MIN: 18, FERTILE_MAX: 45,
  MAX_LIVING: 2500,
  MAX_CATCHUP: 2880,          // months simulated when the app was closed (≈ 1 real day)
  RENT: 3,                    // coins per resident per month (municipal housing)
  INCOME_TAX: 0.10,
  PROPERTY_TAX: 0.012,        // per year, of house value
  INTEREST: 0.0015,           // monthly bank interest
};
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const NAMES = {
  m: ['Rahim', 'Karim', 'Arif', 'Sakib', 'Tanvir', 'Imran', 'Rafi', 'Nayeem', 'Fahim', 'Hasan', 'Mahmud', 'Jamal', 'Kamal', 'Rasel', 'Sohel', 'Shakil',
    'Rakib', 'Mehedi', 'Ashik', 'Rubel', 'Sumon', 'Anik', 'Tamim', 'Zahid', 'Farhan', 'Rayhan', 'Nafis', 'Siam', 'Mahin', 'Arman', 'Riyad', 'Emon',
    'Sabbir', 'Shuvo', 'Joy', 'Rony', 'Habib', 'Masud', 'Shafiq', 'Monir', 'Faruk', 'Nasir', 'Kabir', 'Liton', 'Sajib', 'Ovi', 'Tushar', 'Rifat',
    'Adnan', 'Ibrahim', 'Yusuf', 'Ayaan', 'Zayan', 'Rohan', 'Sourav', 'Pranto', 'Milon', 'Delwar', 'Saif', 'Tareq', 'Fahad', 'Mushfiq', 'Labib', 'Tahsin'],
  f: ['Fatema', 'Ayesha', 'Nusrat', 'Sadia', 'Tania', 'Farzana', 'Sumaiya', 'Jannat', 'Mim', 'Riya', 'Sharmin', 'Nasrin', 'Rumana', 'Taslima', 'Shirin',
    'Lamia', 'Tasnim', 'Anika', 'Maliha', 'Nabila', 'Sabrina', 'Sanjida', 'Mahi', 'Ruma', 'Shapla', 'Bristi', 'Megh', 'Nodi', 'Joba', 'Keya', 'Mou',
    'Lima', 'Shathi', 'Tithi', 'Priya', 'Rina', 'Sheuli', 'Moni', 'Rupa', 'Afroza', 'Shahana', 'Dilruba', 'Parvin', 'Rokeya', 'Halima', 'Khadija',
    'Zara', 'Inaya', 'Raisa', 'Ishrat', 'Tahmina', 'Munni', 'Shila', 'Asha', 'Nishat', 'Tisha', 'Samira', 'Afia', 'Mehjabin', 'Nazia', 'Rabeya', 'Sinthia'],
  last: ['Ahmed', 'Hossain', 'Rahman', 'Islam', 'Chowdhury', 'Khan', 'Uddin', 'Sarkar', 'Mia', 'Talukder', 'Sheikh', 'Bhuiyan', 'Mollah', 'Haque',
    'Alam', 'Siddique', 'Majumder', 'Karim', 'Kabir', 'Molla'],
};

// workplaces: slots, job title, yearly wage, minimum education (0 none, 1 school, 2 university)
const JOBS = {
  barn: [2, 'Warehouse Keeper', 620, 0], orders: [3, 'Truck Driver', 700, 0],
  coop: [2, 'Poultry Farmer', 640, 0], cowshed: [2, 'Dairy Farmer', 700, 0], sheepfold: [2, 'Shepherd', 720, 0], pigsty: [2, 'Pig Farmer', 760, 0], apiary: [2, 'Beekeeper', 800, 0],
  bakery: [4, 'Baker', 760, 0], feedmill: [4, 'Mill Worker', 740, 0], dairy: [5, 'Dairy Worker', 820, 0], sweets: [5, 'Confectioner', 840, 0],
  textile: [6, 'Weaver', 860, 0], juicebar: [5, 'Juice Maker', 820, 0], fastfood: [6, 'Cook', 840, 0], mine: [6, 'Miner', 980, 0],
  grill: [6, 'Grill Chef', 900, 0], soapworks: [6, 'Chemist', 1050, 1], toyfactory: [7, 'Toy Maker', 950, 0],
  cafe: [3, 'Barista', 700, 0], grocery: [4, 'Shopkeeper', 720, 0], boutique: [3, 'Tailor', 860, 0], restaurant: [6, 'Chef', 900, 0],
  hotel: [8, 'Hotel Staff', 880, 0], spa: [4, 'Therapist', 1000, 1], toystore: [4, 'Sales Clerk', 820, 0],
  school: [6, 'Teacher', 1100, 1], firehouse: [5, 'Firefighter', 1000, 0], police: [5, 'Police Officer', 1000, 0], hospital: [8, 'Doctor', 1700, 2],
  cinema: [4, 'Projectionist', 760, 0], library: [3, 'Librarian', 900, 1], museum: [4, 'Curator', 1000, 1], stadium: [6, 'Athlete', 1300, 0],
  university: [10, 'Professor', 1800, 2], townhall: [0, 'Civil Servant', 1100, 1],
  field: [0.5, 'Farmer', 560, 0],
};
const EDU_NAMES = ['No degree', 'School graduate', 'University graduate'];
// houses citizens may build for themselves (apartments & skyscrapers stay municipal)
const CITIZEN_HOUSES = ['cottage', 'cabin', 'bungalow', 'townhouse', 'villa', 'modern', 'mansion'];

// treasury grows from real taxes now, so give the Town Hall a bigger vault
[1500, 4000, 9000, 18000, 36000].forEach((v, i) => { if (TOWNHALL[i]) TOWNHALL[i].treasury = v; });
POLICIES.borders = { name: 'Open Borders', icon: '🧳', desc: 'Young immigrants move in when homes are free.' };
POLICIES.welfare = { name: 'Child Benefit', icon: '🍼', desc: 'The state pays families a monthly benefit per child. Happier families.' };
for (const k in BUILDINGS) {
  const d = BUILDINGS[k];
  if (d.cat === 'house') d.desc = `Home for up to ${d.pop} people.`;
}

const R = {
  rnd: Math.random,
  int: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  pick: a => a[Math.floor(Math.random() * a.length)],
  gauss(m, sd) { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return m + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
};

const Life = {
  people: new Map(),
  news: [], ledger: [],
  dirty: new Set(),
  ready: false,
  living: [], residents: new Map(), workers: new Map(), bmap: new Map(),
  livingCount: 0,
  lastToast: 0,

  get L() { return Game.s.life; },
  month() { return Game.s.life.month; },
  get(id) { return id ? this.people.get(id) : null; },
  alive(p) { return p && p.dead == null; },
  ageM(p) { return (p.dead != null ? p.dead : this.month()) - p.born; },
  age(p) { return Math.floor(this.ageM(p) / 12); },
  name(p) { return p ? `${p.fn} ${p.ln}` : '—'; },
  dateStr(m) { return `${MONTH_NAMES[((m % 12) + 12) % 12]} ${2025 + Math.floor(m / 12)}`; },
  yearOf(m) { return 2025 + Math.floor(m / 12); },
  year() { return this.yearOf(this.month()); },
  cdirty: new Set(),
  touch(p) { this.dirty.add(p.id); this.cdirty.add(p.id); },

  /* ================= setup ================= */
  init() {
    const s = Game.s;
    if (s.life) { this.ready = true; this.buildIndex(); return false; }
    s.life = {
      v: 1, month: 0, lastReal: Date.now(), nextId: 1, newsSeq: 0, ledgerSeq: 0,
      stats: { births: 0, deaths: 0, marriages: 0, immigrants: 0, housesBuilt: 0, housesSold: 0, landSold: 0 },
      year: { births: 0, deaths: 0, marriages: 0, tax: 0, income: 0 },
      hist: [], taxHist: [], founded: s.town, townKey: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    };
    this.people.clear(); this.news = []; this.ledger = [];
    const houses = s.buildings.filter(b => BUILDINGS[b.type].cat === 'house' && b.cons === undefined);
    const lastNames = [...NAMES.last].sort(() => Math.random() - 0.5);
    const founders = [
      { g: 'm', ln: lastNames[0] }, { g: 'm', ln: lastNames[1] },
      { g: 'f', ln: lastNames[2] }, { g: 'f', ln: lastNames[3] },
    ];
    const used = new Set();
    founders.forEach((f, i) => {
      let fn; do { fn = R.pick(NAMES[f.g]); } while (used.has(fn)); used.add(fn);
      const home = houses.length ? houses[Math.min(houses.length - 1, f.g === 'm' ? 0 : 1)].id : null;
      const p = this.makePerson({ g: f.g, fn, ln: f.ln, born: s.life.month - R.int(19, 22) * 12 - R.int(0, 11), home, bal: R.int(450, 800), edu: 1 });
      p.marryAge = R.int(240, 264);
      this.addEv(p, 'Arrived as one of the founders of ' + (s.town || 'the town'));
    });
    this.addNews('found', `${this.listNames([...this.people.values()])} founded ${s.town || 'the town'}. A new story begins!`, [...this.people.keys()]);
    this.ready = true;
    this.buildIndex();
    return true;
  },

  makePerson(o) {
    const L = this.L;
    const p = {
      id: L.nextId++, fn: o.fn, ln: o.ln, g: o.g, born: o.born,
      life: Math.round(R.clamp(R.gauss(80, 7.5), 48, 104) * 12),
      dead: null, father: o.father || null, mother: o.mother || null, spouse: null, widow: null, kids: [],
      home: o.home || null, job: null, edu: o.edu || 0, sy: 0, uy: 0,
      bal: o.bal || 0, earned: 0, tax: 0, inc: 0, incY: 0,
      wantKids: R.int(10, 15), due: null, lastBirth: -99, marryAge: Math.round(R.clamp(R.gauss(20, 2.2), 18, 32) * 12),
      look: [R.int(0, 4), R.int(0, 4), R.int(0, 7)], acct: '', ev: [], married: null,
    };
    p.acct = 'MRB-' + String(100000 + p.id * 7919 % 900000).padStart(6, '0') + '-' + String(p.id).padStart(4, '0');
    this.people.set(p.id, p);
    this.touch(p);
    return p;
  },

  addEv(p, text) {
    p.ev.push([this.month(), text]);
    if (p.ev.length > LIFE_EV_KEEP) p.ev.splice(1, p.ev.length - LIFE_EV_KEEP);   // the birth and the latest events
    this.touch(p);
  },
  addNews(t, txt, ids = []) {
    const n = { id: ++this.L.newsSeq, m: this.month(), t, txt, p: ids };
    this.news.unshift(n);
    if (this.news.length > 400) this.news.length = 400;
    Events.emit('lifeNews', n);
    return n;
  },
  addLedger(type, from, to, amt, note) {
    const e = { id: ++this.L.ledgerSeq, m: this.month(), type, from, to, amt: Math.round(amt), note };
    this.ledger.unshift(e);
    if (this.ledger.length > 600) this.ledger.length = 600;
  },
  listNames(ps) { const n = ps.map(p => p.fn); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0]; },

  /* ================= indexes ================= */
  buildIndex() {
    this.living = []; this.residents = new Map(); this.workers = new Map(); this.bmap = new Map();
    for (const b of Game.s.buildings) this.bmap.set(b.id, b);
    for (const p of this.people.values()) {
      if (p.dead != null) continue;
      if (p.home && !this.bmap.has(p.home)) p.home = null;
      if (p.job && p.job !== 'farm' && p.job !== 'self' && !this.bmap.has(p.job)) p.job = null;
      this.living.push(p);
      if (p.home) { let a = this.residents.get(p.home); if (!a) this.residents.set(p.home, a = []); a.push(p); }
      if (p.job) { let a = this.workers.get(p.job); if (!a) this.workers.set(p.job, a = []); a.push(p); }
    }
    this.livingCount = this.living.length;
  },
  capacity(b) { const d = BUILDINGS[b.type]; return d.cat === 'house' && b.cons === undefined ? d.pop : 0; },
  residentsOf(b) { return this.residents.get(b.id) || []; },
  has(type) { return Game.s.buildings.some(b => b.type === type && b.cons === undefined); },

  /* ================= main loop ================= */
  update() {
    if (!this.ready) return;
    const L = this.L;
    let n = 0;
    while (Date.now() - L.lastReal >= LIFE.MONTH_MS && n < 4) { this.step(); L.lastReal += LIFE.MONTH_MS; n++; }
  },
  pendingMonths() { return Math.floor((Date.now() - this.L.lastReal) / LIFE.MONTH_MS); },
  /* simulate time that passed while the app was closed, in chunks so the UI stays alive */
  catchUp(onProgress) {
    return new Promise(resolve => {
      const L = this.L;
      let total = this.pendingMonths();
      if (total > LIFE.MAX_CATCHUP) { L.lastReal = Date.now() - LIFE.MAX_CATCHUP * LIFE.MONTH_MS; total = LIFE.MAX_CATCHUP; }
      let done = 0;
      this.quiet = true;
      const chunk = () => {
        const t0 = performance.now();
        while (done < total && performance.now() - t0 < 40) { this.step(); L.lastReal += LIFE.MONTH_MS; done++; }
        if (onProgress) onProgress(done, total);
        if (done < total) setTimeout(chunk, 0);
        else { this.quiet = false; resolve(total); }
      };
      chunk();
    });
  },

  step() {
    const L = this.L;
    L.month++;
    this.buildIndex();
    this.deaths();
    this.births();
    this.growUp();
    this.jobs();
    this.economy();
    this.marriages();
    this.conceptions();
    this.housing();
    this.buildIndex();
    if (L.month % 12 === 0) this.newYear();
    if (!this.quiet) Events.emit('month');
  },

  /* ================= life events ================= */
  hospitalBonus() { return this.has('hospital') ? 24 : 0; },
  deaths() {
    const bonus = this.hospitalBonus();
    for (const p of this.living) if (this.ageM(p) >= p.life + bonus) this.die(p);
  },
  die(p) {
    const m = this.month();
    p.dead = m;
    const sp = this.get(p.spouse);
    if (sp) { sp.spouse = null; sp.widow = p.id; this.addEv(sp, `Lost spouse ${this.name(p)}`); }
    const heirs = sp && this.alive(sp) ? [sp] : p.kids.map(id => this.get(id)).filter(k => this.alive(k));
    // money
    if (p.bal > 0) {
      if (heirs.length) {
        const share = p.bal / heirs.length;
        for (const h of heirs) { h.bal += share; this.addEv(h, `Inherited ${tk(share)} from ${this.name(p)}`); }
        this.addLedger('inheritance', p.id, heirs.map(h => h.id).join(','), p.bal, `Estate of ${this.name(p)}`);
      } else {
        Gov.collect('estate', p.bal);
        this.addLedger('estate', p.id, 'town', p.bal, `Estate of ${this.name(p)} (no heirs) → treasury`);
      }
      p.bal = 0;
    }
    // property
    for (const b of Game.s.buildings) {
      if (b.owner !== p.id) continue;
      const heir = sp && this.alive(sp) ? sp : heirs.slice().sort((a, c) => a.born - c.born)[0];
      b.owner = heir ? heir.id : null;
      if (heir) this.addEv(heir, `Inherited ${BUILDINGS[b.type].name} #${b.id}`);
      this.addLedger('property', p.id, heir ? heir.id : 'town', b.value || 0, `${BUILDINGS[b.type].name} #${b.id} inherited`);
    }
    p.job = null;
    p.lastHome = p.home; p.home = null;
    p.due = null;
    L_inc('deaths');
    this.addEv(p, `Passed away at age ${this.age(p)}`);
    this.addNews('death', `${this.name(p)} passed away at the age of ${this.age(p)}. Rest in peace.`, [p.id]);
    this.touch(p);
  },

  births() {
    const m = this.month();
    for (const mom of this.living) {
      if (mom.due == null || mom.due > m || mom.dead != null) continue;
      mom.due = null;
      const dad = this.get(mom.pregBy);
      const n = R.rnd() < 0.03 ? 2 : 1;
      const babies = [];
      for (let i = 0; i < n; i++) {
        const g = R.rnd() < 0.5 ? 'm' : 'f';
        const siblingNames = new Set([...mom.kids, ...(dad ? dad.kids : [])].map(id => this.get(id)).filter(Boolean).map(k => k.fn));
        let fn, guard = 0;
        do { fn = R.pick(NAMES[g]); } while (siblingNames.has(fn) && guard++ < 40);
        const baby = this.makePerson({ g, fn, ln: dad ? dad.ln : mom.ln, born: m, father: dad ? dad.id : null, mother: mom.id, home: mom.home });
        baby.look[0] = R.rnd() < 0.5 ? mom.look[0] : (dad ? dad.look[0] : baby.look[0]);
        mom.kids.push(baby.id); if (dad) dad.kids.push(baby.id);
        this.addEv(baby, `Born to ${this.name(dad)} and ${this.name(mom)}`);
        this.addEv(mom, `Gave birth to ${g === 'm' ? 'a son' : 'a daughter'}, ${fn}`);
        if (dad) this.addEv(dad, `Welcomed ${g === 'm' ? 'a son' : 'a daughter'}, ${fn}`);
        babies.push(baby);
        L_inc('births');
      }
      mom.lastBirth = m;
      this.addNews('birth', `${n === 2 ? 'Twins! ' : ''}${this.listNames(babies)} ${n === 2 ? 'were' : 'was'} born to ${dad ? dad.fn + ' & ' : ''}${mom.fn} ${dad ? dad.ln : mom.ln}.`, babies.map(b => b.id).concat(mom.id));
    }
  },

  growUp() {
    const school = this.has('school'), uni = this.has('university');
    for (const p of this.living) {
      const a = this.ageM(p);
      if (a >= 72 && a < 216) { if (school) p.sy++; }
      if (a === 216) {
        if (p.sy >= 48 && p.edu < 1 && (!p.tr || p.tr[2] >= 20)) { p.edu = 1; this.addEv(p, 'Graduated from school 🎓'); }
        this.addEv(p, 'Became an adult');
      }
      if (a >= 216 && a < 264 && uni && p.edu >= 1 && !p.job && (!p.tr || p.tr[2] >= 45)) p.uy++;
      if (a === 264 && p.uy >= 36 && p.edu < 2) {
        p.edu = 2; this.addEv(p, 'Graduated from university 🎓');
        this.addNews('grad', `${this.name(p)} graduated from the University!`, [p.id]);
      }
      if (p.job && a >= this.retireAgeM(p) && !(p.job !== 'farm' && p.job !== 'self' && this.bmap.get(p.job) && this.bmap.get(p.job).owner === p.id)) {
        this.addEv(p, `Retired from work as ${this.jobTitle(p)}${(p.cls ?? 1) <= 1 && a > LIFE.RETIRE * 12 ? ' (kept working longer to make ends meet)' : ''}`);
        p.job = null;
      }
    }
  },
  isStudent(p) {
    const a = this.ageM(p);
    if (a >= 72 && a < 216) return this.has('school') ? 'school' : null;
    if (a >= 216 && a < 264 && p.edu >= 1 && this.has('university') && !p.job) return 'university';
    return null;
  },

  /* ================= jobs ================= */
  jobSlots() {
    const slots = [];
    const fields = Game.s.buildings.filter(b => b.type === 'field').length;
    if (fields) slots.push({ key: 'farm', type: 'field', n: Math.floor(fields * JOBS.field[0]) });
    for (const b of Game.s.buildings) {
      const j = JOBS[b.type];
      if (!j || b.type === 'field' || b.cons !== undefined) continue;
      let n = j[0];
      if (b.type === 'townhall') n = 2 + Game.s.th.lv * 2;
      slots.push({ key: b.id, type: b.type, n });
    }
    return slots;
  },
  wageOf(type, edu) { const j = JOBS[type]; return j ? j[2] * (1 + 0.2 * Math.max(0, edu - j[3])) : 0; },
  jobType(p) { if (!p.job) return null; if (p.job !== 'farm' && p.job !== 'self' && !this.bmap.has(p.job) && !Game.s.buildings.some(x => x.id === p.job)) return null; if (p.job === 'farm') return 'field'; if (p.job === 'self') return 'self'; const b = this.bmap.get(p.job) || Game.s.buildings.find(x => x.id === p.job); return b ? b.type : null; },
  jobTitle(p) { const t = this.jobType(p); return t && JOBS[t] ? JOBS[t][1] : null; },
  /** the poor keep working longer, the well-off retire earlier */
  retireAgeM(p) { return (typeof RETIRE_AGE !== 'undefined' ? RETIRE_AGE[p.cls ?? 2] : LIFE.RETIRE) * 12; },
  /** how badly someone needs (more) pay: low class and many children push hardest (0.25 … 1.6) */
  moneyNeed(p) {
    const kids = p.kids.filter(id => { const k = this.get(id); return this.alive(k) && this.ageM(k) < 216; }).length;
    return [1.25, 1.0, 0.75, 0.45, 0.25][p.cls ?? 2] * (1 + Math.min(kids, 8) * 0.06);
  },
  jobs() {
    const seekers = this.living.filter(p => !p.job && this.ageM(p) >= 216 && this.ageM(p) < this.retireAgeM(p) && !this.isStudent(p));
    if (!seekers.length) return;
    const slots = this.jobSlots().map(s => ({ ...s, free: s.n - (this.workers.get(s.key) || []).length, wage: s.prio != null ? s.prio : JOBS[s.type][2], edu: JOBS[s.type][3] })).filter(s => s.free > 0);
    if (!slots.length) return;
    seekers.sort((a, b) => b.edu - a.edu);
    const wages = slots.map(s => s.wage).sort((a, b) => a - b), median = wages[Math.floor(wages.length / 2)] || 0;
    for (const p of seekers) {
      // the poor look every month; the rich rarely want a wage job at all
      if (R.rnd() > Math.min(0.97, 0.6 * this.moneyNeed(p))) continue;
      // the well-off don't take poorly paid work
      const minWage = (p.cls ?? 1) >= 3 ? median * 1.15 : 0;
      const ok = slots.filter(s => s.free > 0 && s.edu <= p.edu && s.wage >= minWage).sort((a, b) => b.wage - a.wage);
      if (!ok.length) continue;
      const s = R.rnd() < 0.8 ? ok[0] : R.pick(ok);
      p.job = s.key; s.free--;
      let w = this.workers.get(s.key); if (!w) this.workers.set(s.key, w = []); w.push(p);
      const where = s.key === 'farm' ? 'the town farms' : BUILDINGS[s.type].name;
      this.addEv(p, `Started working as ${JOBS[s.type][1]} at ${where}`);
      if (this.livingCount < 40) this.addNews('job', `${this.name(p)} got a job as ${JOBS[s.type][1]}.`, [p.id]);
    }
  },

  /* ================= economy ================= */
  taxRate() { return LIFE.INCOME_TAX + (Game.hasPolicy('tax') ? 0.05 : 0); },
  economy() {
    const L = this.L, th = Game.s.th;
    const cap = Game.thInfo().treasury;
    let taxM = 0, incomeM = 0;
    const welfare = Game.hasPolicy('welfare');
    for (const p of this.living) {
      const a = this.ageM(p);
      if (p.job) {
        const wage = (this.wageFor ? this.wageFor(p) : this.wageOf(this.jobType(p), p.edu)) / 12;
        const tax = wage * this.taxRate();
        p.bal += wage - tax; p.earned += wage; p.tax += tax; p.incY += wage;
        taxM += tax; incomeM += wage;
      }
      // living costs: children are paid for by a parent
      const cost = a < 216 ? 7 : a >= LIFE.RETIRE * 12 ? 12 : 16;
      let payer = p;
      if (a < 216) payer = [this.get(p.father), this.get(p.mother)].filter(x => this.alive(x)).sort((x, y) => y.bal - x.bal)[0] || p;
      payer.bal = Math.max(0, payer.bal - cost);
      if (a < 216 && welfare) { payer.bal += 2; th.treasury = Math.max(0, th.treasury - 2); }
      if (p.bal > 0) p.bal *= 1 + LIFE.INTEREST;
    }
    // rent & property tax
    for (const b of Game.s.buildings) {
      const d = BUILDINGS[b.type];
      if (d.cat !== 'house' || b.cons !== undefined) continue;
      const res = this.residentsOf(b);
      if (b.owner) {
        const owner = this.get(b.owner);
        b.value = Math.round((b.value || d.cost * 5) * (1 + (Game.happiness() - 50) / 100 * 0.003));
        if (this.alive(owner)) {
          const pt = (b.value || 0) * LIFE.PROPERTY_TAX / 12;
          const paid = Math.min(owner.bal, pt);
          owner.bal -= paid; owner.tax += paid; taxM += paid;
        }
      } else if (res.length) {
        const rent = res.length * LIFE.RENT * (Game.hasPolicy('housing') ? 1.3 : 1);
        const payers = res.filter(r => this.ageM(r) >= 216 && r.bal > 0);
        let paid = 0;
        for (const r of payers) { const share = Math.min(r.bal, rent / payers.length); r.bal -= share; paid += share; }
        b.rentPool = (b.rentPool || 0) + paid;
      }
      if (b.forSale && !res.length) b.forSale = Math.max(Math.round((b.value || 0) * 0.5), Math.round(b.forSale * 0.99));
    }
    th.treasury = Math.min(cap, th.treasury + taxM);
    L.year.tax += taxM; L.year.income += incomeM;
    L.taxHist.push(taxM); if (L.taxHist.length > 6) L.taxHist.shift();
    for (const p of this.living) this.dirty.add(p.id);
  },
  taxPerMin() { const h = this.L.taxHist; return h.length ? h.reduce((a, b) => a + b, 0) / h.length * (60000 / LIFE.MONTH_MS) : 0; },

  /* ================= marriage & children ================= */
  parentsOf(p) { return [p.father, p.mother].filter(Boolean); },
  grandOf(p) { return this.parentsOf(p).flatMap(id => { const q = this.get(id); return q ? this.parentsOf(q) : []; }); },
  related(a, b) {
    const pa = this.parentsOf(a), pb = this.parentsOf(b);
    if (pa.includes(b.id) || pb.includes(a.id)) return true;
    const ga = this.grandOf(a), gb = this.grandOf(b);
    if (ga.includes(b.id) || gb.includes(a.id)) return true;
    if (pa.some(x => pb.includes(x))) return true;          // siblings / half-siblings
    if (pb.some(x => ga.includes(x)) || pa.some(x => gb.includes(x))) return true; // aunt/uncle
    return false;
  },
  marriages() {
    const singles = this.living.filter(p => !p.spouse && this.ageM(p) >= Math.max(216, p.marryAge) && this.age(p) <= 60);
    const women = singles.filter(p => p.g === 'f');
    const men = singles.filter(p => p.g === 'm').sort(() => R.rnd() - 0.5);
    const taken = new Set();
    for (const h of men) {
      if (R.rnd() > 0.3) continue;
      let best = null, bestD = 1e9;
      for (const w of women) {
        if (taken.has(w.id)) continue;
        const d = Math.abs(h.born - w.born);
        // the longer someone has been single, the wider the age gap they accept (8 → 15 years)
        const lim = Math.min(180, 96 + Math.max(0, this.ageM(h) - h.marryAge, this.ageM(w) - w.marryAge) * 0.5);
        if (d > lim || d >= bestD) continue;
        if (this.related(h, w)) continue;
        best = w; bestD = d;
      }
      if (!best) continue;
      taken.add(best.id);
      this.marry(h, best);
    }
  },
  marry(h, w) {
    const m = this.month();
    h.spouse = w.id; w.spouse = h.id; h.married = m; w.married = m; h.widow = null; w.widow = null;
    // the couple first lives in the husband's home (or the wife's); they will look for their own place
    const home = h.home || w.home;
    h.home = home; w.home = home;
    this.addEv(h, `Married ${this.name(w)} 💍`); this.addEv(w, `Married ${this.name(h)} 💍`);
    L_inc('marriages');
    this.addNews('marriage', `${this.name(h)} and ${this.name(w)} got married! 💍`, [h.id, w.id]);
    // wedding gift from families
    for (const par of [...this.parentsOf(h), ...this.parentsOf(w)].map(id => this.get(id)).filter(x => this.alive(x))) {
      const gift = Math.min(par.bal * 0.1, 200);
      if (gift > 5) { par.bal -= gift; h.bal += gift / 2; w.bal += gift / 2; }
    }
  },
  conceptions() {
    const m = this.month();
    const cap = this.livingCount >= LIFE.MAX_LIVING ? 0 : this.livingCount > LIFE.MAX_LIVING * 0.8 ? (LIFE.MAX_LIVING - this.livingCount) / (LIFE.MAX_LIVING * 0.2) : 1;
    if (!cap) return;
    const happyF = 0.7 + Game.happiness() / 100 * 0.6;
    for (const w of this.living) {
      if (w.g !== 'f' || !w.spouse || w.due != null) continue;
      const a = this.ageM(w);
      if (a < LIFE.FERTILE_MIN * 12 || a > LIFE.FERTILE_MAX * 12) continue;
      if (w.kids.length >= w.wantKids || m - w.lastBirth < 10) continue;
      const h = this.get(w.spouse);
      if (!this.alive(h)) continue;
      // every couple has about 10 children: a crowded home only slows it down a little
      let houseF = 0.7;
      if (w.home) {
        const b = this.bmap.get(w.home);
        const occ = this.residentsOf(b).length, c = b ? this.capacity(b) : 0;
        houseF = occ < c ? 1 : occ <= c * 1.5 ? 0.9 : 0.75;
      }
      if (R.rnd() < 0.32 * houseF * Math.max(0.85, happyF) * cap) { w.due = m + 9; w.pregBy = h.id; this.addEv(w, 'Expecting a baby 🤰'); }
    }
  },

  /* ================= housing & real estate ================= */
  landPrice() { return Math.round(110 * (0.7 + Game.happiness() / 100 * 0.6) * (1 + Game.s.expansions * 0.06)); },
  buildCost(type) { return BUILDINGS[type].cost * 5; },
  nuclear(h) {
    const w = this.get(h.spouse);
    const fam = [h]; if (w && this.alive(w)) fam.push(w);
    for (const id of [...h.kids, ...(w ? w.kids : [])]) {
      const k = this.get(id);
      if (this.alive(k) && !k.spouse && !fam.includes(k) && (k.home === h.home || !k.home)) fam.push(k);
    }
    return fam;
  },
  moveFamily(fam, b) {
    const m = this.month();
    for (const p of fam) {
      if (p.home === b.id) continue;
      p.home = b.id; p.mv = m;
      this.addEv(p, `Moved into ${BUILDINGS[b.type].name} #${b.id}`);
    }
  },
  findPlot(type, anyLand) {
    const d = BUILDINGS[type];
    const zones = Game.s.zones || {};
    const useZones = !anyLand && Object.keys(zones).length > 0;
    const th = Game.townHall();
    const cx = th ? th.gx + 1 : 24, cy = th ? th.gy + 1 : 24;
    const cands = [];
    const LB = Game.landBox();
    for (let gy = LB.y0; gy <= LB.y1 - d.h; gy++) for (let gx = LB.x0; gx <= LB.x1 - d.w; gx++) {
      if (useZones) {
        let ok = true;
        for (let y = 0; y < d.h && ok; y++) for (let x = 0; x < d.w && ok; x++) if (!zones[(gy + y) * MAP + gx + x]) ok = false;
        if (!ok) continue;
      }
      if (!Game.canPlace(type, gx, gy)) continue;
      // must touch a road or path
      let road = false;
      for (let i = -1; i <= d.w && !road; i++) for (const [x, y] of [[gx + i, gy - 1], [gx + i, gy + d.h], [gx - 1, gy + i], [gx + d.w, gy + i]]) {
        const o = Game.at(x, y); if (o && (o.type === 'road' || o.type === 'path')) { road = true; break; }
      }
      if (!road) continue;
      cands.push([gx, gy, Math.hypot(gx - cx, gy - cy)]);
    }
    cands.sort((a, b) => a[2] - b[2]);
    return cands.length ? { gx: cands[0][0], gy: cands[0][1] } : null;
  },
  housing() {
    const now = Date.now();
    // finish houses that citizens are building, then move the family in
    for (const b of Game.s.buildings) {
      if (b.owner && b.cons !== undefined && (b.consM ? this.month() >= b.consM : now >= b.cons)) {
        delete b.cons; delete b.consM;
        const o = this.get(b.owner);
        if (this.alive(o)) {
          const fam = this.nuclear(o);
          this.moveFamily(fam, b);
          this.addNews('house', `The ${o.ln} family finished building their ${BUILDINGS[b.type].name}! 🏡`, fam.map(p => p.id));
        }
        Events.emit('citizenBuilt', b);
      }
    }
    this.buildIndex();
    // owners put houses they no longer live in on the market (e.g. inherited homes)
    for (const b of Game.s.buildings) {
      if (!b.owner || b.forSale || b.cons !== undefined || BUILDINGS[b.type].cat !== 'house' || this.residentsOf(b).length) continue;
      const o = this.get(b.owner);
      if (!this.alive(o) || o.home === b.id) continue;
      b.forSale = Math.round(b.value || this.buildCost(b.type));
      this.addNews('sale', `${this.name(o)} put a ${BUILDINGS[b.type].name} up for sale for ${tk(b.forSale)}. 🏷️`, [o.id]);
    }
    // homeless people: children follow parents, adults look for any room
    for (const p of this.living) {
      if (p.home) continue;
      const par = [this.get(p.mother), this.get(p.father), this.get(p.spouse)].find(x => this.alive(x) && x.home);
      if (par) { p.home = par.home; continue; }
    }
    // couples & independent adults look for their own home
    let budget = 40;
    for (const h of this.living) {
      if (budget <= 0) break;
      const isHead = (h.spouse && h.g === 'm') || (!h.spouse && this.ageM(h) >= 25 * 12 && !this.livesWithParents(h)) || (!h.spouse && !h.home && this.ageM(h) >= 216);
      if (!isHead) continue;
      if (h.spouse && !this.alive(this.get(h.spouse))) continue;
      if (!this.needsHome(h)) continue;
      budget--;
      this.seekHome(h);
    }
  },
  livesWithParents(p) { return !!p.home && [p.father, p.mother].some(id => { const q = this.get(id); return this.alive(q) && q.home === p.home; }); },
  needsHome(h) {
    if (!h.home) return true;
    if (this.month() - (h.mv ?? -999) < 24) return false;                      // settle in for 2 years after moving
    if (Game.s.buildings.some(b => b.owner === h.id && b.cons !== undefined)) return false; // already building
    const b = this.bmap.get(h.home);
    if (!b) return true;
    const owns = b.owner === h.id || (h.spouse && b.owner === h.spouse);
    const fam = this.nuclear(h);
    const res = this.residentsOf(b);
    const crowded = res.length > this.capacity(b);
    if (owns) return crowded && this.wealth(h) > this.buildCost('cottage') * 3;   // owners only move up when cramped
    const othersAdult = res.some(r => !fam.includes(r) && this.ageM(r) >= 216);
    if (h.spouse && othersAdult) return true;                                   // married couple living with parents/relatives
    if (crowded) return true;
    if (h.spouse && this.wealth(h) > this.buildCost('cottage') * 2.5) return true; // renters who can afford to own
    return false;
  },
  wealth(h) { const w = this.get(h.spouse); return h.bal + (w && this.alive(w) ? w.bal : 0); },
  pay(h, amount) {
    const w = this.get(h.spouse);
    const from = [h, w].filter(x => this.alive(x));
    let left = amount;
    for (const p of from) { const t = Math.min(p.bal, left); p.bal -= t; left -= t; }
    return amount - left;
  },
  seekHome(h) {
    const fam = this.nuclear(h);
    const need = fam.length + (h.spouse ? 2 : 0);
    const money = this.wealth(h);
    const oldHome = this.bmap.get(h.home);
    const owned = Game.s.buildings.filter(b => b.cons === undefined && (b.owner === h.id || (h.spouse && b.owner === h.spouse)));
    // 1. a house they own that has room
    const curCap = oldHome ? this.capacity(oldHome) : 0;
    const curShared = oldHome ? this.residentsOf(oldHome).some(r => !fam.includes(r) && this.ageM(r) >= 216) : true;
    for (const b of owned) {
      if (b.id === h.home) continue;
      const others = this.residentsOf(b).filter(r => !fam.includes(r));
      if (others.length) continue;
      if (this.capacity(b) < fam.length || (!curShared && this.capacity(b) <= curCap)) continue;
      this.moveFamily(fam, b); b.forSale = 0;
      this.addNews('move', `The ${h.ln} family moved into their own ${BUILDINGS[b.type].name}.`, fam.map(p => p.id));
      this.afterMove(h, oldHome);
      return;
    }
    // 2. buy a house that is for sale
    // a family that already has its own place only moves for a real upgrade (more room)
    const minCap = oldHome && !curShared ? Math.max(curCap + 1, Math.min(need, 6)) : Math.min(need, 6);
    const forSale = Game.s.buildings.filter(b => b.forSale && b.cons === undefined && !this.residentsOf(b).length && b.owner !== h.id && b.owner !== h.spouse && this.capacity(b) >= minCap && b.forSale <= money * 0.9)
      .sort((a, b) => this.capacity(b) - this.capacity(a) || a.forSale - b.forSale);
    if (forSale.length) {
      const b = forSale[0];
      const price = b.forSale;
      const seller = this.get(b.owner);
      this.pay(h, price);
      if (this.alive(seller)) { seller.bal += price; this.addEv(seller, `Sold ${BUILDINGS[b.type].name} #${b.id} for ${tk(price)}`); }
      else { Game.addCoins(price); Events.emit('toast', { text: `Town sold a ${BUILDINGS[b.type].name} to the ${h.ln} family`, icon: '🏷️' }); }
      this.addLedger('house-sale', seller ? seller.id : 'town', h.id, price, `${BUILDINGS[b.type].name} #${b.id}`);
      b.owner = h.id; b.forSale = 0; b.value = price;
      this.moveFamily(fam, b);
      this.addEv(h, `Bought ${BUILDINGS[b.type].name} #${b.id} for ${tk(price)}`);
      L_inc('housesSold');
      this.addNews('buy', `The ${h.ln} family bought a ${BUILDINGS[b.type].name} from ${seller ? this.name(seller) : 'the town'} for ${tk(price)}.`, fam.map(p => p.id));
      this.afterMove(h, oldHome);
      return;
    }
    // 3. buy land and build a house
    const land = this.landPrice() * 4;
    const types = CITIZEN_HOUSES.filter(t => BUILDINGS[t].level <= Game.s.level && this.buildCost(t) + land <= money * 0.85 && BUILDINGS[t].pop >= minCap);
    if (types.length) {
      const fit = types.filter(t => BUILDINGS[t].pop >= need).sort((a, b) => this.buildCost(a) - this.buildCost(b));
      const type = fit.length ? fit[0] : types.sort((a, b) => BUILDINGS[b].pop - BUILDINGS[a].pop)[0];
      const spot = this.findPlot(type);
      if (spot) {
        const cost = this.buildCost(type);
        this.pay(h, land + cost);
        const b = Game.makeBuilding(type, spot.gx, spot.gy);
        b.owner = h.id; b.value = cost + land;
        b.consM = this.month() + Math.ceil((BUILDINGS[type].build || 10) / 10) + 2;
        b.cons = Date.now() + (b.consM - this.month()) * LIFE.MONTH_MS;
        delete b.rentAt;
        Game.s.buildings.push(b); Game.dirtyGrid = true;
        this.payLand(h, land, spot.gx, spot.gy, `Plot at (${spot.gx},${spot.gy})`);
        this.addLedger('construction', h.id, 'builders', cost, `${BUILDINGS[type].name} #${b.id}`);
        this.addEv(h, `Bought land for ${land} coins and started building a ${BUILDINGS[type].name}`);
        L_inc('housesBuilt');
        this.addNews('build', `The ${h.ln} family bought land and is building a ${BUILDINGS[type].name}. (+${land} coins land sale)`, fam.map(p => p.id));
        Events.emit('citizenBuilding', { b, h, land });
        return;
      }
      this.L.noLand = this.month();
    }
    // 4. rent a municipal home with room
    if (oldHome && !oldHome.owner && this.residentsOf(oldHome).length <= this.capacity(oldHome) && !(h.spouse && this.residentsOf(oldHome).some(r => !fam.includes(r) && this.ageM(r) >= 216))) return;
    const rentals = Game.s.buildings.filter(b => !b.owner && BUILDINGS[b.type].cat === 'house' && b.cons === undefined && b.id !== h.home)
      .map(b => ({ b, free: this.capacity(b) - this.residentsOf(b).length }))
      .filter(x => x.free >= fam.length && (!h.spouse || !this.residentsOf(x.b).some(r => !fam.includes(r))))
      .sort((a, b) => this.residentsOf(a.b).length - this.residentsOf(b.b).length || b.free - a.free);
    if (rentals.length) {
      const b = rentals[0].b;
      this.moveFamily(fam, b);
      this.residents.set(b.id, (this.residents.get(b.id) || []).concat(fam));
      if (oldHome) this.residents.set(oldHome.id, this.residentsOf(oldHome).filter(r => !fam.includes(r)));
      this.addNews('rent', `The ${h.ln} family is now renting a town ${BUILDINGS[b.type].name}.`, fam.map(p => p.id));
    }
  },
  afterMove(h, oldHome) {
    if (!oldHome) return;
    // a house they own and just left becomes available on the market
    if ((oldHome.owner === h.id || oldHome.owner === h.spouse) && !this.residentsOf(oldHome).some(r => r.home === oldHome.id)) {
      oldHome.forSale = Math.round(oldHome.value || this.buildCost(oldHome.type));
      this.addNews('sale', `${this.name(h)} put a ${BUILDINGS[oldHome.type].name} up for sale for ${tk(oldHome.forSale)}. 🏷️`, [h.id]);
    }
  },

  /* ================= yearly ================= */
  newYear() {
    const L = this.L;
    for (const p of this.living) { p.inc = Math.round(p.incY); p.incY = 0; }
    const wealth = this.living.reduce((a, p) => a + p.bal, 0);
    L.hist.push({ y: this.year() - 1, pop: this.livingCount, births: L.year.births, deaths: L.year.deaths, marriages: L.year.marriages, tax: Math.round(L.year.tax), wealth: Math.round(wealth) });
    if (L.hist.length > 300) L.hist.shift();
    L.year = { births: 0, deaths: 0, marriages: 0, tax: 0, income: 0 };
    // immigration
    if (Game.hasPolicy('borders') && Game.happiness() >= 45) {
      const rentals = Game.s.buildings.filter(b => !b.owner && BUILDINGS[b.type].cat === 'house' && b.cons === undefined && !this.residentsOf(b).length);
      const n = Math.min(rentals.length, R.int(1, 3));
      for (let i = 0; i < n; i++) {
        const g = R.rnd() < 0.5 ? 'm' : 'f';
        const p = this.makePerson({ g, fn: R.pick(NAMES[g]), ln: R.pick(NAMES.last), born: this.month() - R.int(20, 30) * 12, home: rentals[i].id, bal: R.int(300, 1200), edu: R.int(0, 2) });
        this.addEv(p, `Moved to ${Game.s.town || 'town'} as an immigrant`);
        L.stats.immigrants++;
        this.addNews('immigrant', `${this.name(p)} moved to town. Welcome! 🧳`, [p.id]);
      }
    }
  },

  /* ================= stats ================= */
  summary() {
    // one pass over the town (this is read often, with thousands of citizens)
    const liv = this.living, R12 = LIFE.RETIRE * 12;
    let adults = 0, employed = 0, homeless = 0, kids = 0, seniors = 0, couples = 0, wealth = 0, ageSum = 0, men = 0;
    for (const p of liv) {
      const a = this.ageM(p);
      ageSum += a; wealth += p.bal;
      if (!p.home) homeless++;
      if (p.g === 'm') { men++; if (p.spouse) couples++; }
      if (a < 216) kids++;
      else if (a >= R12) seniors++;
      else if (!this.isStudent(p)) { adults++; if (p.job) employed++; }
    }
    const avgAge = liv.length ? ageSum / liv.length / 12 : 0;
    const jobsTotal = this.jobSlots().reduce((a, s) => a + s.n, 0);
    return { pop: liv.length, adults, employed, unemployed: adults - employed, homeless, kids, seniors, couples, wealth, avgAge, jobsTotal,
      men, women: liv.length - men, dead: this.people.size - liv.length };
  },
};
const LIFE_EV_KEEP = 21;
function L_inc(k) { Game.s.life.stats[k] = (Game.s.life.stats[k] || 0) + 1; if (Game.s.life.year[k] !== undefined) Game.s.life.year[k]++; }

/* ---------- integrate with the rest of the game ---------- */
(function patchGame() {
  const basePop = Game.population;
  Game.population = function () { return Life.ready ? Life.livingCount : basePop.call(this); };
  Game.needPop = function (type) { const d = BUILDINGS[type]; return d.needPop ? Math.max(2, Math.ceil(d.needPop / 5)) : 0; };
  const baseBlock = Game.buyBlock;
  Game.buyBlock = function (type) {
    const d = BUILDINGS[type];
    if (d.level > this.s.level) return `Unlocks at level ${d.level}`;
    if (this.ownedCount(type) >= this.maxOwned(type)) return 'Limit reached';
    if (d.needPop && this.population() < this.needPop(type)) return `Needs ${this.needPop(type)} citizens`;
    return Life.ready ? null : baseBlock.call(this, type);
  };
  Game.rentReady = function (b) { return b.cons === undefined && !!BUILDINGS[b.type].pop && !b.owner && (b.rentPool || 0) >= 1; };
  Game.rentAmount = function (b) { return Math.floor(b.rentPool || 0); };
  Game.collectRent = function (b) {
    if (!this.rentReady(b)) return false;
    const d = BUILDINGS[b.type];
    const c = Math.floor(b.rentPool);
    b.rentPool -= c;
    this.grant({ coins: c, xp: 1 }, b.gx + d.w / 2, b.gy + d.h / 2);
    this.progress('rent');
    return true;
  };
  Game.taxPerMin = function () { return Life.ready ? Life.taxPerMin() : 0; };
  Game.treasuryTick = function (t) { this.s.th.last = t; };
  Game.canSell = function (b) { const d = BUILDINGS[b.type]; return d.cat !== 'special' && !b.owner; };
  const baseParts = Game.happinessParts;
  Game.happinessParts = function () {
    const parts = baseParts.call(this);
    if (Life.ready && Life.livingCount) {
      const sm = Life._sumCache && Date.now() - Life._sumT < 2000 ? Life._sumCache : (Life._sumCache = Life.summary(), Life._sumT = Date.now(), Life._sumCache);
      const ur = sm.adults ? sm.unemployed / sm.adults : 0;
      parts.push({ icon: '💼', name: 'Jobs', v: Math.round(6 - ur * 20) });
      if (sm.homeless) parts.push({ icon: '🏚️', name: 'Homeless', v: -Math.min(15, sm.homeless * 2) });
      if (Game.hasPolicy('welfare')) parts.push({ icon: '🍼', name: 'Child Benefit', v: 5 });
    }
    return parts;
  };
  const baseHappy = Game.happiness;
  Game.happiness = function () {
    if (this._hT && Date.now() - this._hT < 1000) return this._hV;
    this._hV = baseHappy.call(this); this._hT = Date.now();
    return this._hV;
  };
  // shops sell faster when the town has more customers
  const baseBiz = Game.bizTick;
  Game.bizTick = function (b, t) {
    const biz = BUILDINGS[b.type].biz;
    if (!Life.ready || biz.tourism) return baseBiz.call(this, b, t);
    const orig = biz.sell;
    biz.sell = orig / R.clamp(0.35 + Life.livingCount / 40, 0.35, 2.5);
    try { return baseBiz.call(this, b, t); } finally { biz.sell = orig; }
  };
})();
