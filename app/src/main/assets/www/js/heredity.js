/* MRB World — children take after their parents; who lives long and who has
   many children.
   • Character and skill run in families: each trait of a child (ambition,
     thrift, intelligence, sociability, risk-taking) comes from one parent or
     the mix of both, with only a little of their own. Young people often start
     working in their father's or mother's trade, or in the family business.
   • Death mostly comes after 50: from then on it can come at any time, more
     likely each year. Before 50 very few die.
   • Families differ:
       – lines whose wealth is growing fast: more children, longer lives;
       – the very poor: many children (their numbers grow);
       – the middle: numbers stay steady, but they die younger;
       – the rich: an ordinary number of children, long lives.
     And by the size of the family line: the two biggest lines have fewer
     children (every couple still has at least one) and die sooner; lines
     smaller than most have more children and live longer.
   • The town holds at most 20,000 people. From about 17,000 people the death
     rate rises and fewer children are born; at 20,000 far fewer. */
'use strict';

const DEMO = {
  YOUNG_Q: 0.0003,      // yearly chance of dying before 50 (illness, accidents)
  Q50: 0.008,           // yearly chance of dying at 50 …
  GOMPERTZ: 0.085,      // … growing about 9% a year of age (2.3× every 10 years)
  PRESSURE_FROM: 0.85,  // share of the 20,000 at which crowding starts to tell
  FERT: { rise: 1.5, poor: 1.5, mid: 0.6, rich: 0.85 },
  MORT: { rise: 0.7, poor: 1.1, mid: 1.5, rich: 0.85 },
  GAP: { rise: 10, poor: 10, mid: 24, rich: 16 },   // months between children (the poor and rising families have them closer together)
  // the size of the family line: the two biggest lines have few children and die sooner, small lines the opposite
  LINE: {
    big: { fert: 0.4, gap: 2.5, p: 0.5, mort: 1.5 },     // after the first child (every couple has at least one)
    small: { fert: 1.3, gap: 0.8, p: 1.2, mort: 0.75 },
    mid: { fert: 1, gap: 1, p: 1, mort: 1 },
  },
  BIG_LINES: 2,
};
const LINE_TIERS = { big: { i: '👑', n: 'The two biggest family lines' }, mid: { i: '👥', n: 'Middle-sized lines' }, small: { i: '🌱', n: 'Small lines' } };
const DEMO_GROUPS = {
  rise: { i: '🚀', n: 'Rising families' }, poor: { i: '🪫', n: 'The very poor' },
  mid: { i: '🏠', n: 'The middle' }, rich: { i: '💎', n: 'The rich' },
};

const Demo = {
  get D() {
    const L = Life.L;
    if (!L.demo) { L.demo = { rising: [], snap: null, y: this.blank(), lastY: null }; this.findRising(true); }
    return L.demo;
  },
  blank() { return { b: { rise: 0, poor: 0, mid: 0, rich: 0 }, d: { rise: 0, poor: 0, mid: 0, rich: 0 }, young: 0, lb: { big: 0, mid: 0, small: 0 }, ld: { big: 0, mid: 0, small: 0 } }; },
  /** the family lines by size (counted once a month): big = the two biggest, small = below the median line */
  lines() {
    const k = Life.month() + ':' + Life.livingCount;
    if (this._lk === k) return this._l;
    const n = new Map();
    for (const p of Life.living) n.set(p.ln, (n.get(p.ln) || 0) + 1);
    const sorted = [...n.entries()].sort((a, b) => b[1] - a[1]);
    const big = new Set(sorted.slice(0, DEMO.BIG_LINES).map(x => x[0]));
    const sizes = sorted.map(x => x[1]), median = sizes.length ? sizes[sizes.length >> 1] : 0;
    const tier = new Map();
    for (const [ln, c] of sorted) tier.set(ln, big.has(ln) ? 'big' : c < median ? 'small' : 'mid');
    this._lk = k; this._l = { n, tier, big: [...big], median };
    return this._l;
  },
  tier(p) { return this.lines().tier.get(p.ln) || 'mid'; },
  risingSet() { const D = this.D; if (this._rk !== D.rising) { this._rk = D.rising; this._rs = new Set(D.rising); } return this._rs; },
  group(p) {
    if (this.risingSet().has(p.ln)) return 'rise';
    const c = Life.backgroundCls ? Life.backgroundCls(p) : (p.cls ?? 1);
    return c <= 0 ? 'poor' : c >= 4 ? 'rich' : 'mid';
  },
  /** how full the town is: 1 = 20,000 people */
  fill() { return Life.livingCount / (LIFE.MAX_LIVING || 20000); },
  deathPressure() {
    const n = this.fill(), s = DEMO.PRESSURE_FROM;
    if (n < s) return 1;
    if (n <= 1) return 1 + (n - s) / (1 - s) * 1.5;
    return 2.5 + (n - 1) * 30;
  },
  birthPressure() {
    const n = this.fill(), s = DEMO.PRESSURE_FROM;
    if (n < s) return 1;
    if (n <= 1) return 1 - (n - s) / (1 - s) * 0.75;
    return Math.max(0, 0.25 * (1 - (n - 1) * 20));
  },
  /** monthly chance of dying at an age (months) */
  monthQ(ageM) {
    const a = ageM / 12;
    const yr = a < 50 ? DEMO.YOUNG_Q : Math.min(0.9, DEMO.Q50 * Math.exp(DEMO.GOMPERTZ * (a - 50)));
    return 1 - Math.pow(1 - yr, 1 / 12);
  },
  /** once a year: which family lines got richer fastest (wealth per member) */
  findRising(first) {
    const D = this.D, t = window.Clans ? Clans.table() : [];
    const snap = {};
    for (const c of t) snap[c.ln] = [Math.round(c.wealth), c.members];
    const growth = [];
    for (const c of t) {
      if (c.members < 3 || c.wealth <= 0) continue;
      let g = null;
      const old = D.snap && D.snap[c.ln];
      if (old && old[0] > 0 && old[1] > 0) g = (c.wealth / c.members) / (old[0] / old[1]) - 1;
      else if (first && c.lastYear > 0) g = c.wealth / c.lastYear - 1;
      if (g != null) growth.push([c.ln, g]);
    }
    growth.sort((a, b) => b[1] - a[1]);
    const top = Math.max(1, Math.ceil(growth.length * 0.3));
    D.rising = growth.slice(0, top).filter(([, g]) => g >= 0.12).map(([ln]) => ln);
    D.snap = snap;
  },
  newYear() {
    const D = this.D;
    const n = { rise: 0, poor: 0, mid: 0, rich: 0 }, ln = { big: 0, mid: 0, small: 0 };
    for (const p of Life.living) ln[this.tier(p)]++;
    for (const p of Life.living) n[this.group(p)]++;
    D.lastY = Object.assign(D.y, { n, ln, big: this.lines().big.slice(), m: Life.month(), fill: +this.fill().toFixed(3) });
    D.y = this.blank();
    this.findRising(false);
  },
  /* ---------- children take after their parents ---------- */
  inheritTraits(p) {
    const f = Life.get(p.father), m = Life.get(p.mother);
    const par = [f, m].filter(x => x && x.tr);
    if (!par.length) return false;
    p.tr = [0, 1, 2, 3, 4].map(i => {
      const mid = par.reduce((a, q) => a + q.tr[i], 0) / par.length;
      // half the time a trait comes from one parent, otherwise from both
      const base = par.length > 1 && R.rnd() < 0.5 ? R.pick(par).tr[i] : mid;
      return Math.round(R.clamp(base + R.gauss(0, 7), 3, 99));
    });
    return true;
  },
  /** young people often start in a parent's trade or the family business */
  familyTrade() {
    const young = Life.living.filter(p => !p.job && !p.firstJob && Life.ageM(p) >= 216 && Life.ageM(p) < 26 * 12 && !(Life.isStudent && Life.isStudent(p)));
    if (!young.length) return;
    let slots = null;
    for (const p of young) {
      if (R.rnd() > 0.45) continue;
      const pars = [Life.get(p.father), Life.get(p.mother)].filter(q => Life.alive(q) && q.job && q.job !== 'self');
      if (!pars.length) continue;
      if (!slots) {
        slots = new Map();
        for (const s of Life.jobSlots()) slots.set(s.key, { s, free: s.n - (Life.workers.get(s.key) || []).length });
      }
      for (const q of pars.sort(() => R.rnd() - 0.5)) {
        const x = slots.get(q.job);
        if (!x || x.free <= 0 || (JOBS[x.s.type] && JOBS[x.s.type][3] > p.edu)) continue;
        p.job = x.s.key; p.firstJob = 1; x.free--;
        let w = Life.workers.get(x.s.key); if (!w) Life.workers.set(x.s.key, w = []); w.push(p);
        const b = Life.bmap.get(q.job), where = x.s.key === 'farm' ? 'the town farms' : b && b.ent ? b.ent.name : BUILDINGS[x.s.type].name;
        Life.addEv(p, `Started working as ${JOBS[x.s.type][1]} at ${where}, like ${q.g === 'm' ? 'father' : 'mother'}`);
        break;
      }
    }
  },
};
window.Demo = Demo;

(function wireDemo() {
  // a baby's character comes from its parents
  const baseTraits = Life.ensureTraits;
  Life.ensureTraits = function (p) {
    if (p.tr) return;
    if (Demo.inheritTraits(p)) return;
    return baseTraits.call(this, p);
  };
  // deaths: rare before 50, then more likely every year
  Life.deaths = function () {
    const bonus = this.hospitalBonus(), hosp = bonus ? 0.85 : 1, dp = Demo.deathPressure(), D = Demo.D;
    for (const p of this.living) {
      if (p.dead != null) continue;
      const a = this.ageM(p);
      let die = false;
      if (a < 50 * 12) die = a >= p.life + bonus || R.rnd() < Demo.monthQ(a);           // hunger can shorten a life
      else die = a >= p.life + bonus + 25 * 12 || R.rnd() < Demo.monthQ(a) * DEMO.MORT[Demo.group(p)] * DEMO.LINE[Demo.tier(p)].mort * dp * hosp;
      if (!die) continue;
      const g = Demo.group(p);
      D.y.d[g]++; if (a < 50 * 12) D.y.young++;
      if (D.y.ld) D.y.ld[Demo.tier(p)]++;
      this.die(p);
    }
  };
  // conceptions: crowding, and how many children each kind of family has
  const growthCheck = () => {
    try { const r = Growth.housing().ratio; return !(r > 1.5 && R.rnd() < Math.min(0.5, (r - 1.5) / 3)); } catch (e) { return true; }
  };
  Life.conceptions = function () {
    if (!growthCheck()) return;
    const m = this.month(), bp = Demo.birthPressure();
    if (bp <= 0) return;
    const happyF = 0.7 + Game.happiness() / 100 * 0.6;
    for (const w of this.living) {
      if (w.g !== 'f' || !w.spouse || w.due != null) continue;
      const a = this.ageM(w);
      if (a < LIFE.FERTILE_MIN * 12 || a > LIFE.FERTILE_MAX * 12) continue;
      const g = Demo.group(w);
      // the line's size: a couple of a big line still has its first child as usual
      const ln = w.kids.length ? DEMO.LINE[Demo.tier(w)] : DEMO.LINE.mid;
      const f = DEMO.FERT[g] * ln.fert;
      if (w.kids.length >= Math.max(1, Math.round(w.wantKids * f * (0.5 + 0.5 * bp))) || m - w.lastBirth < DEMO.GAP[g] * ln.gap * (1 + (1 - bp) * 2)) continue;
      const h = this.get(w.spouse);
      if (!this.alive(h)) continue;
      let houseF = 0.7;
      if (w.home) {
        const b = this.bmap.get(w.home);
        const occ = this.residentsOf(b).length, c = b ? this.capacity(b) : 0;
        houseF = occ < c ? 1 : occ <= c * 1.5 ? 0.9 : 0.75;
      }
      if (R.rnd() < 0.32 * houseF * Math.max(0.85, happyF) * bp * DEMO.FERT[g] * ln.p) { w.due = m + 9; w.pregBy = h.id; this.addEv(w, 'Expecting a baby 🤰'); }
    }
  };
  // count the births of each kind of family
  const baseBirths = Life.births;
  Life.births = function () {
    const m = this.month(), moms = this.living.filter(w => w.due != null && w.due <= m && w.dead == null).map(w => [w, w.kids.length]);
    const r = baseBirths.apply(this, arguments);
    const D = Demo.D;
    for (const [w, k] of moms) { const n = w.kids.length - k; if (n > 0) { D.y.b[Demo.group(w)] += n; if (D.y.lb) D.y.lb[Demo.tier(w)] += n; } }
    return r;
  };
  // the family trade
  const baseJobs = Life.jobs;
  Life.jobs = function () {
    try { Demo.familyTrade(); } catch (e) { console.error(e); }
    return baseJobs.apply(this, arguments);
  };
  // once a year: the rising lines
  const baseYear = Life.newYear;
  Life.newYear = function () {
    try { Demo.newYear(); } catch (e) { console.error(e); }
    return baseYear.apply(this, arguments);
  };
  // the census shows who is born and who dies
  const baseStats = UI.reg_stats;
  UI.reg_stats = function () {
    let h = baseStats.call(this);
    const D = Demo.D, Y = D.lastY;
    const fill = Demo.fill(), dp = Demo.deathPressure(), bp = Demo.birthPressure();
    h += `<div class="section-title">🌱 Births & deaths</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
      <div class="muted" style="font-size:12px">Most people die after 50; from then on death can come at any time. Rising families have more children and live longer; the very poor have many children; the middle stay about as many but die younger. The town holds at most ${fmt(LIFE.MAX_LIVING)} people: from ${fmt(Math.round(LIFE.MAX_LIVING * DEMO.PRESSURE_FROM))} the death rate rises and fewer children are born.</div>
      <div class="frow"><span>Town filled</span><b>${Math.round(fill * 100)}% of ${fmt(LIFE.MAX_LIVING)}</b></div>
      ${fill >= DEMO.PRESSURE_FROM ? `<div class="frow"><span>Crowding</span><b style="color:var(--red)">deaths ×${dp.toFixed(1)} · births ×${bp.toFixed(2)}</b></div>` : ''}
      ${Y && Y.n ? Object.keys(DEMO_GROUPS).map(g => { const n = Y.n[g] || 0, k = n ? 1000 / n : 0; return `<div class="frow"><span>${DEMO_GROUPS[g].i} ${DEMO_GROUPS[g].n} (${fmt(n)})</span><b>${Math.round(Y.b[g] * k)} born · ${Math.round(Y.d[g] * k)} died <small class="muted">per 1,000 last year</small></b></div>`; }).join('') + `<div class="frow"><span>Died before 50 last year</span><b>${Y.young}</b></div>` : '<div class="muted" style="font-size:12px">The figures appear after the first full year.</div>'}
      ${D.rising.length ? `<div class="muted" style="font-size:12px">🚀 Rising now: ${D.rising.slice(0, 12).map(esc).join(', ')}${D.rising.length > 12 ? ' …' : ''}</div>` : ''}</div>`;
    const Ls = Demo.lines();
    h += `<div class="section-title">👑 Big and small family lines</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
      <div class="muted" style="font-size:12px">The two biggest family lines have fewer children (every couple still has at least one) and die sooner; lines smaller than most have more children and live longer. Biggest now: ${Ls.big.map(l => `${esc(l)} (${fmt(Ls.n.get(l) || 0)})`).join(', ')} · half the lines have fewer than ${fmt(Ls.median)} people.</div>
      ${Y && Y.ln && Y.lb ? Object.keys(LINE_TIERS).map(t => { const n = Y.ln[t] || 0, k = n ? 1000 / n : 0; return `<div class="frow"><span>${LINE_TIERS[t].i} ${LINE_TIERS[t].n} (${fmt(n)})</span><b>${Math.round(Y.lb[t] * k)} born · ${Math.round(Y.ld[t] * k)} died <small class="muted">per 1,000 last year</small></b></div>`; }).join('') : '<div class="muted" style="font-size:12px">The figures appear after the next full year.</div>'}</div>`;
    return h;
  };
  // the profile: who a person takes after
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    let h = baseCit.call(this, p);
    if (!p || !p.tr) return h;
    const f = Life.get(p.father), m = Life.get(p.mother);
    if (!(f && f.tr) && !(m && m.tr)) return h;
    const like = { f: [], m: [] };
    TRAITS.forEach((t, i) => {
      const df = f && f.tr ? Math.abs(f.tr[i] - p.tr[i]) : 99, dm = m && m.tr ? Math.abs(m.tr[i] - p.tr[i]) : 99;
      if (Math.min(df, dm) <= 12) (df <= dm ? like.f : like.m).push(t.toLowerCase());
    });
    const parts = [];
    if (like.f.length) parts.push(`father in ${like.f.join(', ')}`);
    if (like.m.length) parts.push(`mother in ${like.m.join(', ')}`);
    if (!parts.length) return h;
    return h.replace('<div class="section-title">🧠 Personality</div>', `<div class="section-title">🧠 Personality</div><div class="muted" style="font-size:12px;margin:-2px 0 4px">🧬 Takes after the ${parts.join('; the ')}.</div>`);
  };
})();
