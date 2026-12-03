/* MRB World — the government (the player).
   One treasury in taka (৳). The state taxes everything: wages, profits, sales (VAT),
   houses, land and land sales. It pays its own employees, runs the town's
   public enterprises, can support the poor, and builds public works that
   citizens ask for. Citizens build everything else with their own money. */
'use strict';

/* ---------- money: internal units → taka ---------- */
const TK_SCALE = 250;
function groupIN(n) {
  const s = String(Math.round(Math.abs(n)));
  if (s.length <= 3) return s;
  let rest = s.slice(0, -3);
  const parts = [];
  while (rest.length > 2) { parts.unshift(rest.slice(-2)); rest = rest.slice(0, -2); }
  if (rest) parts.unshift(rest);
  return parts.join(',') + ',' + s.slice(-3);
}
function tkFmt(v, short) {
  const a = Math.abs(v), sg = v < 0 ? '-' : '';
  if (a >= 1e7) return `${sg}৳${(a / 1e7).toFixed(a >= 1e9 ? 0 : a >= 1e8 ? 1 : 2)}${short ? 'Cr' : ' crore'}`;
  if (a >= 1e5) return `${sg}৳${(a / 1e5).toFixed(a >= 1e6 ? 1 : 2).replace(/\.?0+$/, '')}${short ? 'L' : ' lakh'}`;
  if (short && a >= 1e4) return `${sg}৳${(a / 1e3).toFixed(0)}K`;
  return sg + '৳' + groupIN(a);
}
/** full taka text for an amount in game units */
function tk(n) { return tkFmt((n || 0) * TK_SCALE); }
/** short taka text (HUD, chips) */
function tkS(n) { return tkFmt((n || 0) * TK_SCALE, true); }
/** monthly amount, e.g. salaries */
function tkM(yearly) { return tk(yearly / 12) + '/month'; }

const GOV_DEFAULT = {
  income: 10, business: 15, vat: 5, property: 1.2, land: 0.5, stamp: 5, duty: 10,   // percent
  poor: 0, pension: 0, child: 0,                                         // monthly benefit (game units)
  propose: 1,                                                            // citizens may propose public works
  bank: 1,                                                               // the state bank lends to entrepreneurs
};
const GOV_LABEL = {
  income: 'Income tax', business: 'Business tax', vat: 'VAT', property: 'Property tax', land: 'Land tax', stamp: 'Stamp duty (land & house sales)',
  duty: 'Import duty', inputs: 'Raw materials for state enterprises', permit: 'Permit fees', estate: 'Estates without heirs', landSale: 'State land sold', rent: 'Rent from state housing', enterprise: 'State enterprises',
  salaries: 'Salaries of state employees', loanInt: 'Interest on state bank loans', loans: 'New state bank loans', repaid: 'Loan repayments', poor: 'Poverty allowance', pension: 'Old-age pension', child: 'Child benefit', aid: 'Emergency aid',
  construction: 'Public construction', upkeep: 'Upkeep of public buildings',
};
const TAX_KINDS = ['income', 'business', 'vat', 'property', 'land', 'stamp', 'duty', 'permit', 'estate'];
const PUBLIC_WORKS = ['school', 'hospital', 'police', 'firehouse', 'library', 'university', 'playground', 'fountain', 'museum', 'stadium'];

const Gov = {
  monthTax: 0,
  get g() {
    const s = Game.s;
    if (!s.gov) {
      s.gov = { r: Object.assign({}, GOV_DEFAULT), y: { in: {}, out: {} }, last: null, hist: [], unpaid: 0 };
      // older towns: money left in the Town Hall vault joins the treasury
      if (s.th && s.th.treasury > 0) { s.coins += s.th.treasury; s.th.treasury = 0; }
    }
    for (const k in GOV_DEFAULT) if (s.gov.r[k] == null) s.gov.r[k] = GOV_DEFAULT[k];
    return s.gov;
  },
  rate(k) { return (this.g.r[k] ?? GOV_DEFAULT[k]) / 100; },
  collect(kind, amt) {
    if (!(amt > 0)) return 0;
    Game.s.coins += amt;
    const y = this.g.y.in; y[kind] = (y[kind] || 0) + amt;
    if (TAX_KINDS.includes(kind)) this.monthTax += amt;
    return amt;
  },
  /** pay from the treasury; with partial=false nothing is paid unless all of it can be */
  spend(kind, amt, partial = true) {
    if (!(amt > 0)) return 0;
    const have = Math.max(0, Game.s.coins);
    const paid = partial ? Math.min(have, amt) : have >= amt ? amt : 0;
    Game.s.coins -= paid;
    const y = this.g.y.out; y[kind] = (y[kind] || 0) + paid;
    return paid;
  },
  sum(o) { let s = 0; for (const k in o || {}) s += o[k]; return s; },
  newYear() {
    const g = this.g;
    g.hist.push({ y: Life.year(), in: Math.round(this.sum(g.y.in)), out: Math.round(this.sum(g.y.out)), tax: Math.round(TAX_KINDS.reduce((a, k) => a + (g.y.in[k] || 0), 0)), bal: Math.round(Game.s.coins) });
    if (g.hist.length > 80) g.hist.shift();
    g.last = g.y; g.y = { in: {}, out: {} };
  },

  /* ---------- the town's own enterprises (farms, factories, shops it built) ---------- */
  demand(type, counts) {
    const d = BUILDINGS[type];
    const pop = Life.livingCount;
    // farms and factories also sell to other towns; shops & services live from local customers
    const floor = type === 'field' || d.cat === 'farm' || d.cat === 'factory' || type === 'barn' || type === 'orders' ? 0.8 : 0.35;
    return R.clamp(pop / (30 * (counts[type] || 1)), floor, 1.6);
  },
  revenue(type, workers, counts, skill = 1) {
    const j = JOBS[type] || [2, '', 700];
    return (j[2] / 12) * 1.5 * workers * this.demand(type, counts) * skill * (0.9 + R.rnd() * 0.2) * (0.7 + Game.happiness() / 250);
  },
  isCommercial(type) {
    const d = BUILDINGS[type];
    return type === 'field' || type === 'barn' || type === 'orders' || d.cat === 'farm' || d.cat === 'factory' || d.cat === 'business';
  },
  publicEnterprises() {
    const counts = {};
    for (const b of Game.s.buildings) counts[b.type] = (counts[b.type] || 0) + 1;
    const m = Life.month();
    // town farms (all town fields share one workforce)
    const farmers = (Life.workers.get('farm') || []).length;
    if (farmers) {
      const rev = this.revenue('field', farmers, { field: 1 });
      this.collect('enterprise', rev);
      const f = this.g.farm = this.g.farm || {}; f.revY = (f.revY || 0) + rev;
      if (m % 12 === 0) { f.rev = Math.round(f.revY); f.revY = 0; }
    }
    for (const b of Game.s.buildings) {
      if (b.priv || b.owner || b.cons !== undefined) continue;
      const d = BUILDINGS[b.type];
      if (d.cat === 'house' || d.cat === 'road' || d.cat === 'decor') continue;
      const staff = (Life.workers.get(b.id) || []).length;
      const upkeep = (d.cost || 100) * 0.002;
      this.spend('upkeep', upkeep);
      if (!this.isCommercial(b.type) || b.type === 'field') continue;
      const rev = staff ? this.revenue(b.type, staff, counts) : 0;
      this.collect('enterprise', rev);
      b.grevY = (b.grevY || 0) + rev;
      if (m % 12 === 0) { b.grev = Math.round(b.grevY); b.gwage = Math.round(b.wy || 0); b.grevY = 0; b.wy = 0; }
    }
  },

  /* ---------- welfare ---------- */
  welfare() {
    const r = this.g.r;
    if (!r.poor) return;
    for (const p of Life.living) {
      const a = Life.ageM(p);
      if (a < 216 || (p.cls ?? 1) !== 0) continue;
      const x = this.spend('poor', r.poor);
      if (!x) break;
      p.bal += x; p.ben = (p.ben || 0) + x;
    }
  },
  giveAid(perPerson) {
    const poor = Life.living.filter(p => Life.ageM(p) >= 216 && (p.cls ?? 1) === 0);
    if (!poor.length) return 0;
    const total = perPerson * poor.length;
    if (Game.s.coins < total) return -1;
    this.spend('aid', total);
    for (const p of poor) { p.bal += perPerson; p.ben = (p.ben || 0) + perPerson; Life.addEv(p, `Received ${tk(perPerson)} emergency aid from the government`); }
    Life.addNews('aid', `The government gave ${tk(perPerson)} in emergency aid to ${poor.length} poor citizens. 🤝`, poor.slice(0, 4).map(p => p.id));
    return poor.length;
  },

  /* ---------- citizens propose public works paid by the treasury ---------- */
  needs() {
    const sm = Life._sumCache || Life.summary();
    const has = t => Game.s.buildings.some(b => b.type === t);
    const n = t => Game.s.buildings.filter(b => b.type === t).length;
    const pop = Life.livingCount;
    const kids = sm.kids || 0;
    const out = [];
    if (kids >= 6 && n('school') < 1 + Math.floor(kids / 120)) out.push(['school', `${kids} children need a school`]);
    if (pop >= 40 && n('hospital') < 1 + Math.floor(pop / 400)) out.push(['hospital', 'Sick people have nowhere to go']);
    if (pop >= 60 && !has('police')) out.push(['police', 'We need police to keep the town safe']);
    if (pop >= 50 && !has('firehouse')) out.push(['firehouse', 'A fire could destroy our homes']);
    if (pop >= 25 && n('playground') < 1 + Math.floor(pop / 200)) out.push(['playground', 'Our children have nowhere to play']);
    if (pop >= 90 && !has('library')) out.push(['library', 'Students need books']);
    if (pop >= 140 && !has('university')) out.push(['university', 'Young people want to study at home']);
    if (pop >= 35 && n('fountain') < Math.floor(pop / 150) + 1) out.push(['fountain', 'The square needs a fountain to meet friends']);
    if (pop >= 220 && !has('museum')) out.push(['museum', 'Our history should be remembered']);
    if (pop >= 300 && !has('stadium')) out.push(['stadium', 'Sports would bring the town together']);
    return out.filter(([t]) => BUILDINGS[t]);
  },
  publicCost(type) { return Math.round(BUILDINGS[type].cost * 3); },
  proposals() {
    const L = Life.L;
    if (!this.g.r.propose) return;
    L.permits = L.permits || [];
    if (L.permits.some(a => a.st === 'pending' && a.kind === 'public')) return;
    const m = Life.month();
    if (m - (L.lastPublic || -99) < 10 || R.rnd() > 0.25) return;
    const need = this.needs().find(([t]) => !L.permits.some(a => a.kind === 'public' && a.type === t && (a.st === 'pending' || (a.st === 'rejected' && m - a.decided < 120))));
    if (!need) return;
    const [type, why] = need;
    const cost = this.publicCost(type);
    if (Game.s.coins < cost * 0.6) return;
    // a well-liked citizen speaks for the neighbourhood
    const voice = Life.living.filter(p => Life.ageM(p) >= 25 * 12 && p.tr && p.tr[3] >= 55).sort((a, b) => b.tr[3] - a.tr[3])[0];
    if (!voice) return;
    const app = { id: (L.permitSeq = (L.permitSeq || 0) + 1), kind: 'public', type, name: `Public ${BUILDINGS[type].name}`, inv: cost, jobs: JOBS[type] ? Math.floor(JOBS[type][0]) : 0, by: voice.id, m, st: 'pending', why0: why };
    L.permits.unshift(app);
    if (L.permits.length > 80) L.permits.length = 80;
    L.lastPublic = m;
    Life.addEv(voice, `Asked the government to build a ${BUILDINGS[type].name.toLowerCase()}`);
    Life.addNews('permit', `${Life.name(voice)} and neighbours ask the government for a ${BUILDINGS[type].name.toLowerCase()}: “${why}.” 📝`, [voice.id]);
    Events.emit('permitNew', app);
  },
  approvePublic(app) {
    const d = BUILDINGS[app.type];
    // state land first; otherwise the state buys a plot that citizens are selling
    const spot = Land.findPlot(null, app.type, { stateOnly: true }) || Land.findPlot(null, app.type, {});
    if (!spot) return 'No free land beside a road for this building yet.';
    const cost = this.publicCost(app.type);
    if (Game.s.coins < cost + spot.cost) return `The treasury needs ${tk(cost + spot.cost)} for this (it has ${tk(Game.s.coins)}).`;
    if (spot.cost) Land.buy(null, spot.gx, spot.gy, d.w, d.h, `Land for the public ${d.name.toLowerCase()}`);
    this.spend('construction', cost);
    const b = Game.makeBuilding(app.type, spot.gx, spot.gy);
    b.cons = Date.now() + Math.max(2, Math.ceil((d.build || 20) / 30)) * LIFE.MONTH_MS;
    b.consM = Life.month() + Math.max(2, Math.ceil((d.build || 20) / 30));
    b.pub = true;
    delete b.rentAt;
    Game.s.buildings.push(b); Game.dirtyGrid = true;
    app.st = 'approved'; app.bid = b.id; app.decided = Life.month();
    Life.addNews('approved', `The government is building a ${d.name.toLowerCase()} for ${tk(cost)}. 🏗️`, [app.by]);
    Life.buildIndex();
    return null;
  },

  /* ---------- the town grows up: its level follows the population ---------- */
  levelUp() {
    const lv = Math.min(MAX_LEVEL, 1 + Math.floor(Life.livingCount / 6));
    if (lv > Game.s.level) {
      Game.s.level = lv;
      Game.s.xp = 0;
      if (!Life.quiet && Date.now() - (this._lvT || 0) > 8000) { this._lvT = Date.now(); Events.emit('toast', { text: `${Game.s.town || 'The town'} grew to level ${lv}: citizens can build new kinds of buildings`, icon: '⭐' }); }
      Events.emit('hud');
    }
  },

  monthly() {
    const L = Life.L;
    this.publicEnterprises();
    this.welfare();
    this.proposals();
    this.levelUp();
    L.taxHist = L.taxHist || [];
    L.taxHist.push(this.monthTax); if (L.taxHist.length > 6) L.taxHist.shift();
    L.year.tax += this.monthTax;
    this.monthTax = 0;
    if (this.g.unpaidNow) {
      if (!this.g.unpaidNews || Life.month() - this.g.unpaidNews > 12) {
        this.g.unpaidNews = Life.month();
        Life.addNews('unpaid', `The treasury is empty: ${this.g.unpaidNow} state employees did not get their full salary this month. 😟`, []);
        if (!Life.quiet) Events.emit('toast', { text: 'Treasury empty — state salaries could not be paid in full', icon: '🏛️', bad: true });
      }
      this.g.unpaidNow = 0;
    }
  },
  happinessPart() {
    const r = this.g.r;
    const tax = (r.income - 10) * 0.8 + (r.vat - 5) * 0.9 + (r.business - 15) * 0.25 + (r.property - 1.2) * 2 + (r.land - 0.5) * 2;
    const help = (r.poor ? 3 + r.poor / 4 : 0) + (r.pension ? 2 + r.pension / 5 : 0) + (r.child ? 2 + r.child : 0);
    return { tax: -Math.round(tax), help: Math.round(Math.min(14, help)) };
  },
};

/* ---------- the monthly economy, rewritten around the treasury ---------- */
Object.assign(Life, {
  isFamily(a, b) {
    if (!a || !b) return false;
    if (a.id === b.id || a.spouse === b.id) return true;
    const pa = [a.father, a.mother, a.spouse && this.get(a.spouse) ? this.get(a.spouse).father : null].filter(Boolean);
    const pb = [b.father, b.mother].filter(Boolean);
    if (pb.includes(a.id) || pb.includes(a.spouse) || pa.includes(b.id)) return true;
    return pa.some(x => pb.includes(x));
  },
  economy() {
    const L = this.L, m = this.month();
    const r = Gov.g.r;
    const incomeRate = Gov.rate('income');
    let incomeM = 0;
    for (const p of this.living) {
      const a = this.ageM(p);
      // payday: everyone with a job is paid on the 1st of the month
      if (p.job && p.job !== 'self') {         // the self-employed earn from their sales (see Market)
        const gross = this.wageFor(p) / 12;
        if (gross > 0) {
          const b = p.job === 'farm' || p.job === 'self' ? null : this.bmap.get(p.job);
          const priv = !!(b && b.priv) || p.job === 'self';
          const paid = priv ? (b && b.ent ? Company.payWage(b, gross) : (MoneyBook.flow('wagesOther', gross), gross)) : Gov.spend('salaries', gross, true, Gov.dept(b ? b.type : 'field'));
          if (!priv && paid < gross * 0.98) {
            Gov.g.unpaidNow = (Gov.g.unpaidNow || 0) + 1;
            // people do not keep working for nothing: after two unpaid months they quit
            p.unpaid = (p.unpaid || 0) + 1;
            if (p.unpaid >= 2) { this.addEv(p, `Quit the state job: salary not paid for ${p.unpaid} months`); p.job = null; p.unpaid = 0; }
          } else p.unpaid = 0;
          const tax = p.job === 'self' ? 0 : paid * incomeRate;
          Gov.collect('income', tax);
          p.bal += paid - tax; p.earned += paid; p.tax += tax; p.incY += paid; incomeM += paid;
          p.pay = [m, Math.round(paid * 100) / 100];
          if (b) b.wy = (b.wy || 0) + paid;
        }
      }
      // food, clothes and everything else are bought on the market (see Market.consume)
      const payer = a < 216 ? ([this.get(p.father), this.get(p.mother)].filter(x => this.alive(x)).sort((x, y) => y.bal - x.bal)[0] || p) : p;
      // state benefits
      if (a < 216 && r.child) payer.bal += Gov.spend('child', r.child);
      if (a >= LIFE.RETIRE * 12 && r.pension) { const x = Gov.spend('pension', r.pension); p.bal += x; p.ben = (p.ben || 0) + x; }
      if (p.bal > 0) { const it = p.bal * LIFE.INTEREST; p.bal += it; MoneyBook.flow('interest', it); }
    }
    // houses: property tax, rent to landlords or to the state
    const propRate = Gov.rate('property');
    for (const b of Game.s.buildings) {
      const d = BUILDINGS[b.type];
      if (d.cat !== 'house' || b.cons !== undefined) continue;
      const res = this.residentsOf(b);
      const owner = b.owner ? this.get(b.owner) : null;
      if (b.owner) {
        b.value = Math.round((b.value || d.cost * 5) * (1 + (Game.happiness() - 50) / 100 * 0.003));
        if (this.alive(owner)) {
          const pt = (b.value || 0) * propRate / 12;
          const paid = Math.min(Math.max(0, owner.bal), pt);
          owner.bal -= paid; owner.tax += paid; Gov.collect('property', paid);
        }
      }
      const tenants = res.filter(t => this.ageM(t) >= 216 && t.bal > 0 && !(this.alive(owner) && this.isFamily(owner, t)));
      if (!tenants.length) { if (b.forSale && !res.length) b.forSale = Math.max(Math.round((b.value || 0) * 0.5), Math.round(b.forSale * 0.99)); continue; }
      const each = LIFE.RENT * (this.alive(owner) ? 2.5 : 1) * (Game.hasPolicy('housing') ? 1.3 : 1) * Math.max(1, res.length / tenants.length);
      let paid = 0;
      for (const t of tenants) { const x = Math.min(t.bal, each); t.bal -= x; paid += x; }
      if (this.alive(owner)) {
        const tax = paid * incomeRate;
        owner.bal += paid - tax; owner.incY += paid; owner.earned += paid; owner.tax += tax;
        Gov.collect('income', tax);
        b.rentY = (b.rentY || 0) + paid;
      } else Gov.collect('rent', paid);
    }
    L.year.income += incomeM;
    for (const p of this.living) this.dirty.add(p.id);
  },
  taxPerMin() { const h = this.L.taxHist || []; return h.length ? h.reduce((a, b) => a + b, 0) / h.length * (60000 / LIFE.MONTH_MS) : 0; },
  landPrice() { return Math.round(110 * (0.7 + Game.happiness() / 100 * 0.6) * (1 + Game.s.expansions * 0.06) * (1 + Math.min(2, this.livingCount / 500))); },
});

(function patchGov() {
  // town hall jobs grow with the town instead of appearing all at once
  const baseSlots = Life.jobSlots;
  Life.jobSlots = function () {
    const slots = baseSlots.call(this);
    for (const s of slots) if (s.type === 'townhall') s.n = Math.min(2 + Game.s.th.lv * 2, Math.floor(this.livingCount / 20));
    return slots;
  };
  const baseYear = Life.newYear;
  Life.newYear = function () { baseYear.call(this); };
  const baseStep = Life.step;
  // the government's year closes before January's business starts, so every month is booked in its own year
  Life.step = function () { if ((this.L.month + 1) % 12 === 0) Gov.newYear(); baseStep.call(this); if (window.Land) Land.monthly(); Gov.monthly(); };
  // no more XP: the town levels up with its population
  Game.addXP = function () { Events.emit('hud'); };
  Game.treasuryTick = function (t) { this.s.th.last = t; };
  Game.collectTreasury = function () { return false; };
  Game.taxPerMin = function () { return Life.ready ? Life.taxPerMin() : 0; };
  Game.dailyAvailable = function () { return false; };
  Game.questsReady = function () { return 0; };
  Game.achReady = function () { return 0; };
  Game.readyOrders = function () { return 0; };
  Game.mayorGiftReady = function () { return false; };
  // a new town starts with a treasury of ৳7.5 lakh
  const baseNew = Game.newState;
  Game.newState = function () { baseNew.call(this); this.s.coins = 5000; this.s.gems = 0; this.s.v7 = true; };
  const baseParts = Game.happinessParts;
  Game.happinessParts = function () {
    const parts = baseParts.call(this);
    if (this.s && Life.ready) {
      const h = Gov.happinessPart();
      if (h.tax) parts.push({ icon: '🧾', name: h.tax < 0 ? 'High taxes' : 'Low taxes', v: h.tax });
      if (h.help) parts.push({ icon: '🤝', name: 'Welfare', v: h.help });
    }
    return parts;
  };
})();

/* ================= the informal economy =================
   Nobody sits idle for long: people without a formal job work for themselves —
   on construction sites, on their family's land, as street vendors, rickshaw
   pullers, tea-stall keepers or tailors. Pay is low and comes from customers. */
const INFORMAL = {
  builder: { t: 'Construction worker', wage: 640, icon: '🧱' },
  farmer: { t: 'Farmer (family land)', wage: 560, icon: '🌾' },
  vendor: { t: 'Street vendor', wage: 430, icon: '🛒' },
  rickshaw: { t: 'Rickshaw puller', wage: 470, icon: '🛺' },
  tea: { t: 'Tea stall keeper', wage: 480, icon: '🍵' },
  tailor: { t: 'Home tailor', wage: 450, icon: '🧵' },
};
JOBS.self = [0, 'Self-employed', 450, 0];
Object.assign(Life, {
  informalKind(p) { return INFORMAL[p.self] || INFORMAL.vendor; },
  workplaceName(p) {
    if (!p.job) return '';
    if (p.job === 'farm') return 'State farms';
    if (p.job === 'self') { if (p.self === 'builder') { const b = this.bmap.get(p.site); return b ? `${b.ent ? b.ent.name : BUILDINGS[b.type].name} site` : 'Building sites'; } return p.self === 'farmer' ? 'Family land' : 'Self-employed'; }
    const b = this.bmap.get(p.job);
    return b ? (b.ent ? b.ent.name : (b.owner ? '' : 'State ') + BUILDINGS[b.type].name) : 'Work';
  },
  employerName(p) {
    if (!p.job) return '';
    if (p.job === 'self') return p.self === 'builder' ? 'Site owners' : 'Own customers';
    if (p.job === 'farm') return 'Government';
    const b = this.bmap.get(p.job);
    if (b && b.priv) { const o = this.get(b.owner); return o ? this.name(o) : 'Owner'; }
    return 'Government';
  },
  informal() {
    const m = this.month();
    const adults = this.living.filter(p => (p.job === 'self' || !p.job) && this.ageM(p) >= 216 && this.ageM(p) < this.retireAgeM(p) && !this.isStudent(p));
    if (!adults.length) return;
    // building sites need hands
    const sites = Game.s.buildings.filter(b => b.cons !== undefined && b.type !== 'road' && b.type !== 'path');
    const crew = new Map(sites.map(b => [b.id, 0]));
    const famLand = p => { for (const id of Land.famIds(p)) { const h = Land.counts().get(id); if (h && h.vacant >= 2) return true; } return false; };
    for (const p of adults) {
      // newly jobless people look for formal work for a while first
      if (!p.job) { p.idle = (p.idle || 0) + 1; if (p.idle < 3) continue; }
      let k = null, site = null;
      const free = sites.find(b => crew.get(b.id) < 3);
      if (free && (p.g === 'm' || R.rnd() < 0.3)) { k = 'builder'; site = free.id; crew.set(free.id, crew.get(free.id) + 1); }
      else if (famLand(p)) k = 'farmer';
      else k = ['vendor', p.g === 'm' ? 'rickshaw' : 'tailor', 'tea', p.g === 'm' ? 'rickshaw' : 'vendor'][p.id % 4];
      const changed = p.job !== 'self' || p.self !== k;
      p.job = 'self'; p.self = k; p.site = site; p.idle = 0;
      if (changed && k !== 'builder') this.addEv(p, `Started working as ${INFORMAL[k].t.toLowerCase()}`);
      if (changed && k === 'builder' && (p.lastSite == null || m - p.lastSite > 12)) this.addEv(p, 'Found work as a construction worker');
      if (k === 'builder') p.lastSite = m;
    }
  },
});
(function patchInformal() {
  const baseJobs = Life.jobs;
  Life.jobs = function () {
    // self-employed people take a formal job when one is free
    const selfs = this.living.filter(p => p.job === 'self');
    for (const p of selfs) p.job = null;
    baseJobs.call(this);
    for (const p of selfs) if (!p.job) p.job = 'self';
    // workers switch to a clearly better-paid job now and then
    if (this.month() % 6 === 0) {
      const all = this.jobSlots(), byKey = new Map(all.map(s => [s.key, s]));
      const slots = all.map(s => ({ ...s, free: s.n - (this.workers.get(s.key) || []).length })).filter(s => s.free > 0);
      for (const p of this.living) {
        if (!p.job || p.job === 'self' || R.rnd() > 0.15 * Life.moneyNeed(p) * 1.4) continue;
        const b = this.bmap.get(p.job);
        if (b && b.priv && b.owner === p.id) continue;
        const cur = this.wageFor(p);
        const curSlot = byKey.get(p.job);
        const curPrio = curSlot && curSlot.prio != null ? curSlot.prio : cur;
        const better = slots.filter(s => s.free > 0 && JOBS[s.type][3] <= p.edu && this.wageOf(s.type, p.edu) > cur * ((p.cls ?? 1) <= 1 ? 1.1 : 1.2) && (s.prio == null || s.prio > curPrio * 1.1)).sort((a, c) => (c.prio || JOBS[c.type][2]) - (a.prio || JOBS[a.type][2]))[0];
        if (!better) continue;
        better.free--;
        p.job = better.key;
        this.addEv(p, `Changed job: now ${JOBS[better.type][1]} at ${better.key === 'farm' ? 'the state farms' : BUILDINGS[better.type].name} (better pay)`);
      }
    }
    this.buildIndex();
    this.informal();
  };
  const baseWage = Life.wageFor;
  Life.wageFor = function (p) { if (p.job === 'self') return this.informalKind(p).wage * (1 + 0.1 * p.edu); return baseWage.call(this, p); };
  const baseTitle = Life.jobTitle;
  Life.jobTitle = function (p) { if (p.job === 'self') return this.informalKind(p).t; return baseTitle.call(this, p); };
  // no heirs in the family line: brothers & sisters (or their children) inherit before the state
  const baseDie = Life.die;
  Life.die = function (p) {
    const sp = this.get(p.spouse);
    const direct = (sp && this.alive(sp)) || p.kids.some(id => this.alive(this.get(id)));
    if (!direct && p.bal > 0) {
      const sibs = new Set();
      for (const par of [this.get(p.father), this.get(p.mother)]) if (par) for (const k of par.kids) if (k !== p.id && this.alive(this.get(k))) sibs.add(k);
      let heirs = [...sibs].map(id => this.get(id));
      if (!heirs.length) heirs = [this.get(p.father), this.get(p.mother)].filter(x => this.alive(x));
      if (heirs.length) {
        const share = p.bal / heirs.length;
        for (const h of heirs) { h.bal += share; this.addEv(h, `Inherited ${tk(share)} from ${this.name(p)}`); }
        this.addLedger('inheritance', p.id, heirs.map(h => h.id).join(','), p.bal, `Estate of ${this.name(p)}`);
        p.bal = 0;
      }
    }
    baseDie.call(this, p);
  };
})();
