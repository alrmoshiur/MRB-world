/* MRB World — people stay on screen.
   The list of people working, shopping and chatting is refreshed every few
   seconds. Before, everybody was re-created each time and faded in from
   nothing, so the whole town blinked; people who were no longer picked
   vanished at once. Now someone still at the same place keeps standing there,
   newcomers fade in and those who leave fade out. Walkers on the roads are
   never removed halfway: they finish their trip. */
'use strict';

(function wirePeople() {
  const FADE = 0.5;
  Workers.leaving = [];
  const basePick = Workers.pick;
  Workers.pick = function () {
    const prev = this.list || [];
    basePick.call(this);
    const now = this.list || [];
    const key = w => w.pid + ':' + w.b + ':' + w.kind;
    const old = new Map(prev.map(w => [key(w), w]));
    const oldByPid = new Map(prev.map(w => [w.pid, w]));
    const keep = new Set();
    for (const w of now) {
      const o = old.get(key(w));
      if (o) { w.age = o.age; w.ph = o.ph; keep.add(w.pid); }
      else if (oldByPid.has(w.pid) && oldByPid.get(w.pid).b === w.b) { w.age = Math.max(w.age, 0.6); keep.add(w.pid); }
    }
    const here = new Set(now.map(w => w.pid));
    for (const w of prev) if (!here.has(w.pid) && w.out == null && (w.age || 0) > 0.2) { w.out = FADE; this.leaving.push(w); }
    if (this.leaving.length > 120) this.leaving.splice(0, this.leaving.length - 120);
  };
  const baseUpdate = Workers.update;
  Workers.update = function (dt) {
    baseUpdate.call(this, dt);
    for (const w of this.leaving) w.out -= dt;
    this.leaving = this.leaving.filter(w => w.out > 0);
  };
  const baseDraw = Workers.draw;
  Workers.draw = function (ctx, w) {
    if (w.out == null) return baseDraw.call(this, ctx, w);
    const age = w.age;
    w.age = 0.6 * Math.max(0, w.out) / FADE;          // alpha follows the fade-out
    try { return baseDraw.call(this, ctx, w); } finally { w.age = age; }
  };
  const baseAdd = World.addDrawables;
  World.addDrawables = function (list, view) {
    baseAdd.call(this, list, view);
    if (Render.cam.zoom < 0.5) return;
    for (const w of Workers.leaving) {
      const [gx, gy] = Workers.pos(w);
      list.push({ k: gx + gy + 0.25, fn: ctx => Workers.draw(ctx, w) });
    }
  };
})();
