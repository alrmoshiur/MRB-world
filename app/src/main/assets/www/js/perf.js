/* MRB World — a smooth town, even with thousands of citizens.
   While you play, a new month no longer runs in one go inside a drawing frame:
   the core of the month (ageing, births, deaths, jobs, the market) runs on its
   own, and the citizens' bigger decisions (looking for homes, buying land,
   applying for permits, businesses changing hands, newcomers) run a moment
   later in separate small pieces, so the screen keeps moving in between.
   The background catch-up and the tests still run each month in one piece. */
'use strict';

const Perf = {
  live: false,        // true while a month runs during play
  queue: [],
  defer(fn) { this.queue.push(fn); },
  drain() {
    // small pieces run together up to ~14 ms, then the screen gets its turn
    const t0 = performance.now();
    do {
      const job = this.queue.shift();
      if (!job) { this.busy = false; return; }
      this.inJob = true;
      try { job(); } catch (e) { console.error(e); } finally { this.inJob = false; }
    } while (this.queue.length && performance.now() - t0 < (typeof Away !== 'undefined' && Away.running ? 32 : 14));
    setTimeout(() => this.drain(), 0);
  },
  /** while playing, this part of the month runs as its own small piece */
  slice(obj, name) {
    const base = obj[name];
    if (typeof base !== 'function') return;
    obj[name] = function (...a) {
      if (Perf.live || Perf.inJob) { const job = () => base.apply(obj, a); job.n = name; Perf.defer(job); return; }
      return base.apply(this, a);
    };
  },
};
window.Perf = Perf;

(function wirePerf() {
  // the heavy decisions of a month wait for their own turn while playing
  // (each heavy part waits for its own turn; the screen is drawn in between)
  for (const name of ['applications', 'housing', 'lifestyle', 'enterprises', 'classify', 'landInvest', 'bizMarket', 'upgradeHomes', 'immigration', 'devApplications', 'bizDeals', 'renewals']) Perf.slice(Life, name);
  Perf.slice(Market, 'step');
  // a month during play runs outside the drawing frame, then its deferred parts one by one
  Life.update = function () {
    if (!this.ready || Perf.busy) return;
    const L = this.L;
    if (Date.now() - L.lastReal < LIFE.MONTH_MS) return;
    if (this.pendingMonths() > 6 && typeof Away !== 'undefined') { Away.begin(); return; }
    L.lastReal += LIFE.MONTH_MS;
    Perf.busy = true;
    setTimeout(() => {
      Perf.live = true;
      try { Life.step(); } catch (e) { console.error(e); } finally { Perf.live = false; }
      // the deferred parts, each in its own small slice; then tidy up the indexes
      Perf.defer(() => Life.buildIndex());
      Perf.drain();
    }, 0);
  };
})();

/* the town's happiness is asked for thousands of times (every land price, every
   HUD update): work it out at most every 1.5 s and once per month */
(function cacheHappiness() {
  const baseParts = Game.happinessParts, baseHappy = Game.happiness;
  const key = () => (Life.ready ? Life.L.month : -1) * 1e9 + Math.floor(Date.now() / 1500);
  Game.happinessParts = function () {
    const k = key();
    if (this._hpK !== k) { this._hpK = k; this._hp = baseParts.call(this); }
    return this._hp.map(x => Object.assign({}, x));
  };
  Game.happiness = function () {
    const k = key();
    if (this._hK !== k) { this._hK = k; this._h = baseHappy.call(this); }
    return this._h;
  };
})();

/* the town summary (population, jobs, homes …) is read by the HUD and many panels:
   count it at most every 2 s and once per month */
(function cacheSummary() {
  const base = Life.summary;
  Life.summary = function () {
    const k = this.month() + ':' + this.livingCount + ':' + Math.floor(performance.now() / 2000);
    if (this._smK !== k) { this._smK = k; this._sm = base.call(this); }
    return Object.assign({}, this._sm);
  };
})();

/* "does the town have a school / university …?" was answered by looking through
   every building, for every citizen: keep the list of finished building types */
(function cacheHas() {
  Life.has = function (type) {
    const B = Game.s.buildings, k = B.length + ':' + this.month() + ':' + Math.floor(Date.now() / 1000);
    if (this._hasK !== k) { this._hasK = k; this._has = new Set(); for (const b of B) if (b.cons === undefined) this._has.add(b.type); }
    return this._has.has(type);
  };
})();
