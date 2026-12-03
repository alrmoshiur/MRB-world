/* MRB World — gentle on the phone's battery.
   The town used to be drawn 60 times a second at full screen resolution, all
   the time, and the music engine kept playing silent notes even with the music
   off. Now:
   • Settings › "Power use" chooses: 🔋 Battery saver, ⚖️ Balanced (the default)
     or ✨ Smooth. Balanced draws 30 pictures a second (60 while you touch the
     screen, so moving the map stays smooth) and 15 when nobody has touched the
     phone for a minute or while a panel covers the town; the picture stays
     sharp (2× resolution, never below 1.75×). Nothing is drawn behind the title screen.
   • Walkers and cars keep their real speed at the lower picture rate.
   • When drawing is slow on a phone, the resolution goes down a step by itself.
   • No sound work while the sound and music are off; the audio stops completely
     when both are off.
   • While the app is in the background nothing runs (the missed months are
     caught up when you come back), and the town is saved less often while playing
     (every 15 s instead of 5 s; it is always saved when you leave the app). */
'use strict';

const POWER_MODES = {
  // dpr: sharpness (1 = one picture dot per screen point); low: the least it may drop to on a slow phone
  saver: { label: '🔋 Battery saver', fps: 20, touch: 30, idle: 10, dpr: 1.5, low: 1.25, save: 20000 },
  balanced: { label: '⚖️ Balanced', fps: 30, touch: 60, idle: 15, dpr: 2, low: 1.75, save: 15000 },
  smooth: { label: '✨ Smooth', fps: 60, touch: 60, idle: 30, dpr: 3, low: 2, save: 5000 },
};

const Power = {
  lastInput: Date.now(),
  lastSave: 0,
  cost: 0, costT: 0,
  key() { return (Game.s && Game.s.settings && Game.s.settings.power) || 'balanced'; },
  cfg() { return POWER_MODES[this.key()] || POWER_MODES.balanced; },
  /** resolution for the chosen mode */
  apply() {
    if (typeof Render === 'undefined' || !Render.canvas) return;
    Render.dprCap = this.cfg().dpr;
    Render.resize();
  },
  /** pictures per second right now */
  fps() {
    const c = this.cfg(), now = Date.now();
    // a panel covers most of the town: a slow picture behind it is enough
    if (document.body.classList.contains('sheet-open') && !Render.camTarget) return c.idle;
    const busy = (typeof Input !== 'undefined' && (Input.pointers.size || Input.inertia)) || Render.camTarget || Render.follow;
    if (busy || now - this.lastInput < 2500) return c.touch;
    return now - this.lastInput > 60000 ? c.idle : c.fps;
  },
  autosave() {
    if (document.hidden || Date.now() - this.lastSave < this.cfg().save) return;
    this.lastSave = Date.now();
    Game.save();
  },
};
window.Power = Power;

(function wirePower() {
  // any touch counts as "the player is looking"
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown']) window.addEventListener(ev, () => { Power.lastInput = Date.now(); }, { capture: true, passive: true });

  // the picture rate, and our own resolution control (the old one mistook a lower rate for a slow phone)
  const baseFrame = Render.frame;
  const title = document.getElementById('title');
  let last = 0;
  Render.frame = function (ts) {
    if (document.hidden) return;
    // the title screen covers the whole town: nothing to draw behind it
    if (title && title.isConnected && !title.classList.contains('out')) return;
    if (!Power.applied) { Power.applied = true; Power.apply(); }
    if (ts - last < 1000 / Power.fps() - 3) return;
    last = ts;
    this.qTimer = 0;
    const t0 = performance.now();
    const r = baseFrame.call(this, ts);
    const dt = performance.now() - t0;
    Power.cost = Power.cost ? Power.cost * 0.9 + dt * 0.1 : dt;
    if (ts - Power.costT > 4000) {
      Power.costT = ts;
      // drawing takes too long: a little less sharp, but never blurry (not below the mode's floor);
      // when drawing is quick again, sharpness comes back
      const c = Power.cfg(), cap = Math.min(this.dprCap || c.dpr, this.dpr);
      if (Power.cost > 28 && cap > c.low) { this.dprCap = Math.max(c.low, cap - 0.25); this.resize(); Power.cost = 0; }
      else if (Power.cost < 12 && (this.dprCap || c.dpr) < c.dpr && this.dpr < (window.devicePixelRatio || 1)) { this.dprCap = Math.min(c.dpr, (this.dprCap || c.dpr) + 0.25); this.resize(); Power.cost = 0; }
    }
    return r;
  };

  // nothing runs while the app is in the background (the catch-up does it on return)
  const baseTick = UI.tick;
  UI.tick = function () { if (document.hidden) return; return baseTick.apply(this, arguments); };
  const baseSync = Cloud.sync;
  Cloud.sync = function (...a) { if (document.hidden && !a[0]) return Promise.resolve(); return baseSync.apply(this, a); };

  // sound: no silent notes; the audio device sleeps when sound and music are both off
  const baseTone = Audio2.tone;
  Audio2.tone = function (freq, dur, type, vol, when, slide, dest) {
    if (dest && dest === this.musicGain && !this.musicOn) return;
    if ((!dest || dest === this.sfxGain) && !this.soundOn) return;
    return baseTone.apply(this, arguments);
  };
  const sleepAudio = () => { if (!Audio2.ctx) return; if (!Audio2.soundOn && !Audio2.musicOn) Audio2.suspend(); else if (!document.hidden) Audio2.resume(); };
  for (const k of ['setSound', 'setMusic']) { const b = Audio2[k]; Audio2[k] = function (...a) { const r = b.apply(this, a); sleepAudio(); return r; }; }
  const baseInit = Audio2.init;
  Audio2.init = function () { const r = baseInit.apply(this, arguments); sleepAudio(); return r; };
  const baseResume = Audio2.resume;
  Audio2.resume = function () { if (!this.soundOn && !this.musicOn) return; return baseResume.apply(this, arguments); };

  // settings: power use
  const baseSettings = UI.openSettings;
  UI.openSettings = function (...a) {
    baseSettings.apply(this, a);
    if (!this.panel) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const k = Power.key();
      const row = `<div class="setting" style="flex-wrap:wrap;gap:6px"><span>🔋 Power use (battery &amp; heat)</span>
        <span class="row wrap" style="gap:4px">${Object.keys(POWER_MODES).map(x => `<button class="btn btn-sm ${x === k ? 'btn-green' : 'btn-grey'}" data-act="setPower" data-k="${x}">${POWER_MODES[x].label}</button>`).join('')}</span>
        <small class="muted" style="width:100%">Battery saver: fewer pictures per second and a little less sharp, the phone stays cool. Smooth: the most fluid picture, uses the most battery.</small></div>`;
      return row + render(t);
    };
    this.renderPanel(false);
  };
})();
Object.assign(UI.acts, {
  setPower(d) {
    Game.s.settings.power = d.k; Game.save(); Power.apply(); Audio2.play('click'); UI.renderPanel(false);
    UI.toast(`${POWER_MODES[d.k].label}: ${POWER_MODES[d.k].fps} pictures a second`, '🔋');
  },
});
