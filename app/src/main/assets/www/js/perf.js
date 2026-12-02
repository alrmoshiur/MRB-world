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
    const job = this.queue.shift();
    if (!job) { this.busy = false; return; }
    try { job(); } catch (e) { console.error(e); }
    setTimeout(() => this.drain(), 0);
  },
};
window.Perf = Perf;

(function wirePerf() {
  // the heavy decisions of a month wait for their own turn while playing
  for (const name of ['applications', 'housing']) {
    const base = Life[name];
    Life[name] = function (...a) {
      if (Perf.live) { Perf.defer(() => base.apply(Life, a)); return; }
      return base.apply(this, a);
    };
  }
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
