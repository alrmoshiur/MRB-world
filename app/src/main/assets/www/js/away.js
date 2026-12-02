/* MRB World — no more waiting when you come back.
   The months that passed while the app was closed are no longer simulated
   behind a loading screen. The town opens at once and the missed months run
   in the background, a little every frame, while you play; a small badge
   shows the progress. Settings › "While you are away" chooses how much
   life goes on when the app is closed: pause, or up to 2, 10 or 30 years. */
'use strict';

const AWAY_LIMITS = { pause: 0, y2: 24, y10: 120, y30: 360 };
const AWAY_LABEL = { pause: '⏸️ Pause', y2: '2 years', y10: '10 years', y30: '30 years' };

const Away = {
  backlog: 0, total: 0,
  key() { return (Game.s.settings && Game.s.settings.away) || 'y10'; },
  limit() { return AWAY_LIMITS[this.key()] ?? 120; },
  /** take the months that passed while the app was closed into the background queue */
  begin() {
    if (!Life.ready) return;
    const L = Life.L;
    const pending = Life.pendingMonths();
    if (pending <= 0) return;
    // the clock restarts now; the missed months (up to the limit) run in the background
    L.lastReal = Date.now() - ((Date.now() - L.lastReal) % LIFE.MONTH_MS);
    const room = Math.max(0, this.limit() - this.backlog);
    const n = Math.min(pending, room);
    if (n <= 0) return;
    if (!this.backlog) { this.total = 0; this.from = Life.month(); this.pop0 = Life.livingCount; this.b0 = Game.s.buildings.filter(b => b.type !== 'road' && b.type !== 'path').length; }
    this.backlog += n; this.total += n;
    if (!this.running) { this.running = true; setTimeout(() => this.loop(), 0); }
  },
  loop() {
    if (this.backlog <= 0) { this.running = false; return; }
    // a bigger slice on the title screen, a small one while you play so the town stays smooth
    const budget = MRB.started ? 10 : 45;
    const t0 = performance.now();
    const quiet = Life.quiet;
    Life.quiet = true;
    try {
      while (this.backlog > 0 && performance.now() - t0 < budget) { Life.step(); this.backlog--; }
    } catch (e) { console.error(e); this.backlog = 0; }
    finally { Life.quiet = quiet; }
    this.badge();
    if (this.backlog > 0) setTimeout(() => this.loop(), MRB.started ? 40 : 0);
    else this.finish();
  },
  badge() {
    let el = document.getElementById('away-badge');
    if (this.backlog <= 0) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div');
      el.id = 'away-badge';
      el.className = 'away-badge';
      document.body.appendChild(el);
    }
    const done = this.total - this.backlog;
    el.innerHTML = `⏩ Catching up on life while you were away · ${Math.round(done / this.total * 100)}% · ${esc(Life.dateStr(Life.month()))}`;
    // the title screen shows it too
    const note = document.getElementById('title-note');
    if (note && !MRB.started && MRB.booted) note.textContent = `Your town is catching up in the background (${Math.round(done / this.total * 100)}%). You can play now!`;
  },
  finish() {
    this.running = false;
    this.badge();
    Life.buildIndex();
    if (Render.syncCitizens) Render.syncCitizens();
    Game.save(); DB.saveLife(true);
    UI.updateHUD();
    const pop = Life.livingCount - (this.pop0 || 0), nb = Game.s.buildings.filter(b => b.type !== 'road' && b.type !== 'path').length - (this.b0 || 0);
    const years = this.total >= 24 ? `${Math.round(this.total / 12)} years` : `${this.total} months`;
    UI.toast(`While you were away: ${years} of town life (${Life.dateStr(this.from)} → ${Life.dateStr(Life.month())}) · ${pop >= 0 ? '+' : ''}${pop} people · ${nb >= 0 ? '+' : ''}${nb} buildings`, '⏩');
    const note = document.getElementById('title-note');
    if (note && !MRB.started) note.textContent = `Welcome back to ${Game.s.town || 'your town'}! · ${Life.livingCount} citizens · ${Life.dateStr(Life.month())}`;
    this.total = 0;
  },
};
window.Away = Away;

(function wireAway() {
  // the boot no longer waits: the catch-up goes to the background
  Life.catchUp = function () { Away.begin(); return Promise.resolve(0); };
  // coming back to the app after a while: same thing, instead of many months in one frame
  const baseResume = MRB.onResume;
  MRB.onResume = function () { baseResume.call(this); if (Life.ready && Life.pendingMonths() > 4) Away.begin(); };
  // the live clock never runs more than a few months in one frame
  const baseUpdate = Life.update;
  Life.update = function () { if (this.ready && this.pendingMonths() > 6) Away.begin(); return baseUpdate.call(this); };
  // settings: how much life goes on while the app is closed
  const baseSettings = UI.openSettings;
  UI.openSettings = function (...a) {
    baseSettings.apply(this, a);
    if (!this.panel) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const k = Away.key();
      const row = `<div class="setting" style="flex-wrap:wrap;gap:6px"><span>⏳ While you are away, life goes on for up to</span>
        <span class="row wrap" style="gap:4px">${Object.keys(AWAY_LIMITS).map(x => `<button class="btn btn-sm ${x === k ? 'btn-green' : 'btn-grey'}" data-act="setAway" data-k="${x}">${AWAY_LABEL[x]}</button>`).join('')}</span></div>`;
      return row + render(t);
    };
    this.renderPanel(false);
  };
})();
Object.assign(UI.acts, {
  setAway(d) { Game.s.settings.away = d.k; Game.save(); Audio2.play('click'); UI.renderPanel(false); UI.toast(d.k === 'pause' ? 'The town pauses while the app is closed' : `Up to ${AWAY_LABEL[d.k]} of town life while you are away`, '⏳'); },
});
