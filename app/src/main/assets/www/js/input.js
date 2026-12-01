/* MRB World — touch / mouse input: pan, pinch-zoom, tap, drag-harvest, drag-plant, drag-place. */
'use strict';

const Input = {
  pointers: new Map(),
  start: null, moved: false, action: null, lastTile: null,
  vel: { x: 0, y: 0 }, inertia: false, lastMove: 0,
  pinch: null, longTimer: null,

  init(canvas) {
    canvas.addEventListener('pointerdown', e => this.down(e));
    canvas.addEventListener('pointermove', e => this.move(e));
    canvas.addEventListener('pointerup', e => this.up(e));
    canvas.addEventListener('pointercancel', e => this.up(e, true));
    canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.up(e, true); });
    canvas.addEventListener('wheel', e => {
      e.preventDefault();
      Render.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  },

  down(e) {
    e.preventDefault();
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.inertia = false; Render.camTarget = null;
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
      this.action = 'pinch'; this.moved = true;
      clearTimeout(this.longTimer);
      return;
    }
    if (this.pointers.size > 2) return;
    this.start = { x: e.clientX, y: e.clientY, t: performance.now() };
    this.last = { x: e.clientX, y: e.clientY };
    this.moved = false; this.action = null; this.lastTile = null;
    this.vel = { x: 0, y: 0 };

    const hit = Render.pick(e.clientX, e.clientY);
    const o = hit.obj;
    const g = Render.ghost;
    if (g) {
      const d = BUILDINGS[g.type];
      const t = Render.screenToTile(e.clientX, e.clientY);
      if (t[0] >= g.gx - 1 && t[0] <= g.gx + d.w + 1 && t[1] >= g.gy - 1 && t[1] <= g.gy + d.h + 1) {
        this.action = 'ghost'; this.ghostOff = [t[0] - g.gx, t[1] - g.gy];
      }
    } else if (UI.mode === 'zone') {
      this.action = 'zone';
    } else if (UI.mode === 'plant' && o && o.type === 'field') {
      this.action = 'plant';
    } else if (!UI.mode && o && o.type === 'field' && Game.fieldState(o) === 'ready') {
      this.action = 'harvest';
    } else if (UI.mode === 'edit' && o && o.type && BUILDINGS[o.type] && !hit.bubble) {
      this.action = 'editpick'; this.editTarget = o;
    }
    if (!UI.mode && o && BUILDINGS[o.type] && o.type !== 'field' && !hit.bubble) {
      // long-press to move
      this.longTimer = setTimeout(() => {
        if (!this.moved && this.pointers.size === 1) { UI.startMove(o); Audio2.play('pop'); this.action = 'ghost'; const t = Render.screenToTile(this.last.x, this.last.y); this.ghostOff = [t[0] - o.gx, t[1] - o.gy]; this.moved = true; }
      }, 550);
    }
  },

  move(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const p = this.pointers.get(e.pointerId);
    p.x = e.clientX; p.y = e.clientY;
    if (this.pointers.size >= 2 && this.pinch) {
      const [a, b] = [...this.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      Render.zoomAt(mx, my, d / this.pinch.d);
      Render.cam.x -= (mx - this.pinch.mx) / Render.cam.zoom;
      Render.cam.y -= (my - this.pinch.my) / Render.cam.zoom;
      Render.clampCam();
      this.pinch = { d, mx, my };
      return;
    }
    if (!this.start) return;
    const dx = e.clientX - this.last.x, dy = e.clientY - this.last.y;
    if (!this.moved && Math.hypot(e.clientX - this.start.x, e.clientY - this.start.y) > 9) {
      this.moved = true; clearTimeout(this.longTimer);
      if (this.action === 'editpick') { UI.startMove(this.editTarget); this.action = 'ghost'; const t = Render.screenToTile(this.start.x, this.start.y); this.ghostOff = [t[0] - this.editTarget.gx, t[1] - this.editTarget.gy]; }
      if (this.action === 'harvest' || this.action === 'plant' || this.action === 'zone') this.applyDrag(this.start.x, this.start.y);
    }
    if (this.moved) {
      if (this.action === 'harvest' || this.action === 'plant' || this.action === 'zone') {
        // interpolate so fast swipes don't skip fields
        const steps = Math.ceil(Math.hypot(dx, dy) / 10);
        for (let i = 1; i <= steps; i++) this.applyDrag(this.last.x + dx * i / steps, this.last.y + dy * i / steps);
      } else if (this.action === 'ghost') {
        const g = Render.ghost;
        if (g) {
          const t = Render.screenToTile(e.clientX, e.clientY);
          const nx = Math.round(t[0] - this.ghostOff[0]), ny = Math.round(t[1] - this.ghostOff[1]);
          if (nx !== g.gx || ny !== g.gy) {
            g.gx = Math.max(0, Math.min(MAP - BUILDINGS[g.type].w, nx)); g.gy = Math.max(0, Math.min(MAP - BUILDINGS[g.type].h, ny));
            UI.updatePlaceBar();
          }
          this.edgeScroll(e.clientX, e.clientY);
        }
      } else {
        Render.cam.x -= dx / Render.cam.zoom; Render.cam.y -= dy / Render.cam.zoom;
        Render.clampCam();
        const nowT = performance.now(), dt = Math.max(1, nowT - (this.lastMove || nowT - 16));
        this.vel = { x: dx / dt * 16, y: dy / dt * 16 };
        this.lastMove = nowT;
      }
    }
    this.last = { x: e.clientX, y: e.clientY };
  },

  edgeScroll(x, y) {
    const m = 50, sp = 6 / Render.cam.zoom;
    if (x < m) Render.cam.x -= sp; if (x > Render.W - m) Render.cam.x += sp;
    if (y < m + 60) Render.cam.y -= sp; if (y > Render.H - m - 80) Render.cam.y += sp;
  },

  applyDrag(sx, sy) {
    const t = Render.screenToTile(sx, sy);
    const gx = Math.floor(t[0]), gy = Math.floor(t[1]);
    const key = gx + ',' + gy;
    if (this.lastTile === key) return;
    this.lastTile = key;
    if (this.action === 'zone') { UI.paintZone(gx, gy); return; }
    const o = Game.at(gx, gy);
    if (!o || o.type !== 'field') return;
    if (this.action === 'harvest') UI.harvestField(o, true);
    else if (this.action === 'plant') UI.plantField(o, true);
  },

  up(e, cancel) {
    clearTimeout(this.longTimer);
    if (!this.pointers.has(e.pointerId)) return;
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 1 && this.action === 'pinch') {
      // continue as pan with the remaining finger
      const r = [...this.pointers.values()][0];
      this.start = { x: r.x, y: r.y, t: performance.now() }; this.last = { x: r.x, y: r.y };
      this.action = null; this.pinch = null; this.moved = true;
      return;
    }
    if (this.pointers.size > 0) return;
    this.pinch = null;
    if (!cancel && this.start && !this.moved) {
      UI.handleTap(e.clientX, e.clientY);
    } else if (this.moved && !this.action && performance.now() - this.lastMove < 80) {
      this.inertia = Math.hypot(this.vel.x, this.vel.y) > 1.5;
    }
    if (this.action === 'harvest' || this.action === 'plant') UI.afterDragBatch();
    this.start = null; this.action = null;
  },

  applyInertia(dt) {
    const f = Math.pow(0.0025, dt);
    this.vel.x *= f; this.vel.y *= f;
    Render.cam.x -= this.vel.x * dt * 60 / Render.cam.zoom;
    Render.cam.y -= this.vel.y * dt * 60 / Render.cam.zoom;
    Render.clampCam();
    if (Math.hypot(this.vel.x, this.vel.y) < 0.2) this.inertia = false;
  },
};
