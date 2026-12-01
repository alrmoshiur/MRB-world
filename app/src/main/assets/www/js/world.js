/* MRB World — living world: day/night lighting, weather, traffic, boats,
   birds, butterflies and the Mayor walking around the Town Hall. */
'use strict';

const DAY_LENGTH = 720; // seconds for a full day/night cycle

const World = {
  cars: [], boats: [], birds: [], flies: [], drops: [],
  mayor: null,
  rain: { on: false, until: 0, next: 0 }, rainbowUntil: 0,
  t: 0,

  init() {
    for (let i = 0; i < 3; i++) this.boats.push({ a: Math.random() * Math.PI * 2, v: 0.012 + Math.random() * 0.01, r: 0.6 + i * 0.07, col: ['#e74c3c', '#3f7fd0', '#f1c40f'][i] });
    this.rain.next = Date.now() + (150 + Math.random() * 200) * 1000;
    for (let i = 0; i < 140; i++) this.drops.push({ x: Math.random(), y: Math.random(), l: 8 + Math.random() * 10, v: 0.9 + Math.random() * 0.5 });
  },

  /* ---------- time of day ---------- */
  phase() { return this.forcePhase !== undefined ? this.forcePhase : (Date.now() / 1000 % DAY_LENGTH) / DAY_LENGTH; },
  darkness() {
    if (!Game.s.settings.daynight) return 0;
    const p = this.phase();
    if (p < 0.5) return 0;
    if (p < 0.6) return (p - 0.5) / 0.1;
    if (p < 0.85) return 1;
    if (p < 0.95) return 1 - (p - 0.85) / 0.1;
    return 0;
  },
  isNight() { return this.darkness() > 0.6; },
  clockIcon() { const d = this.darkness(); const p = this.phase(); return d > 0.6 ? '🌙' : (p > 0.45 && p < 0.6) ? '🌇' : (p > 0.85) ? '🌅' : '☀️'; },

  /* ---------- update ---------- */
  update(dt) {
    this.t += dt;
    this.updateWeather();
    this.updateCars(dt);
    this.updateMayor(dt);
    for (const b of this.boats) b.a += b.v * dt;
    if (Math.random() < dt * 0.04 && this.birds.length < 6) this.spawnFlock();
    for (const f of this.birds) { f.x += f.vx * dt; f.y += f.vy * dt; }
    const half = MAP * TW / 2 + 600;
    this.birds = this.birds.filter(f => Math.abs(f.x) < half + 400);
  },

  updateWeather() {
    const r = this.rain, t = Date.now();
    if (!Game.s.settings.weather) { r.on = false; return; }
    if (!r.on && t >= r.next) {
      r.on = true; r.until = t + (55 + Math.random() * 35) * 1000;
      const n = Game.rainBoost();
      if ((typeof UI !== 'undefined')) UI.toast(n ? `Rain shower! ${n} crop field${n > 1 ? 's' : ''} grow faster` : 'Rain shower! Good for the crops', '🌧️');
    } else if (r.on && t >= r.until) {
      r.on = false; r.next = t + (240 + Math.random() * 300) * 1000;
      this.rainbowUntil = t + 30000;
    }
  },

  /* ---------- traffic ---------- */
  isRoad(gx, gy) { const o = Game.at(gx, gy); return o && o.type === 'road'; },
  updateCars(dt) {
    const roads = Game.s.buildings.filter(b => b.type === 'road');
    const want = Math.min(12, Math.floor(roads.length / 7));
    while (this.cars.length < want && roads.length) {
      const r = roads[Math.floor(Math.random() * roads.length)];
      this.cars.push({ x: r.gx + 0.5, y: r.gy + 0.5, tx: r.gx + 0.5, ty: r.gy + 0.5, dir: [1, 0], v: 1.4 + Math.random() * 0.8, col: ['#e74c3c', '#3f7fd0', '#f1c40f', '#ffffff', '#2ecc71', '#9b59b6', '#ff8c42'][Math.floor(Math.random() * 7)], kind: Math.random() < 0.2 ? 'van' : 'car' });
    }
    while (this.cars.length > want) this.cars.pop();
    for (const c of this.cars) {
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      if (d < 0.02) {
        const cx = Math.floor(c.x), cy = Math.floor(c.y);
        if (!this.isRoad(cx, cy)) { this.cars.splice(this.cars.indexOf(c), 1); return; }
        let opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ox, oy]) => this.isRoad(cx + ox, cy + oy));
        const back = opts.filter(o => o[0] === -c.dir[0] && o[1] === -c.dir[1]);
        if (opts.length > 1) opts = opts.filter(o => !(o[0] === -c.dir[0] && o[1] === -c.dir[1]));
        if (!opts.length) opts = back;
        if (!opts.length) continue;
        let pick = opts.find(o => o[0] === c.dir[0] && o[1] === c.dir[1] && Math.random() < 0.75) || opts[Math.floor(Math.random() * opts.length)];
        c.dir = pick;
        c.tx = cx + pick[0] + 0.5; c.ty = cy + pick[1] + 0.5;
      } else {
        const step = Math.min(d, c.v * dt);
        c.x += dx / d * step; c.y += dy / d * step;
      }
    }
  },
  carSprite(col, axis, kind) {
    return Sprites.make(`car:${col}:${axis}:${kind}`, 1, 1, 40, ctx => {
      const S = Sprites;
      const ax = axis === 'x';
      const L = kind === 'van' ? 0.36 : 0.3, W = 0.14;
      const [x0, y0, x1, y1] = ax ? [0.5 - L, 0.5 - W, 0.5 + L, 0.5 + W] : [0.5 - W, 0.5 - L, 0.5 + W, 0.5 + L];
      const p = S.P(0.5, 0.5, 0);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 1, 15, 7, 0, 0, 7); ctx.fill();
      S.box(ctx, x0, y0, x1, y1, 2, 8, col, { noAO: true });
      if (kind === 'van') S.box(ctx, x0 + (ax ? 0.05 : 0), y0 + (ax ? 0 : 0.05), x1 - (ax ? 0.18 : 0), y1 - (ax ? 0 : 0.18), 8, 15, col, { noAO: true });
      else S.box(ctx, x0 + (ax ? 0.12 : 0.02), y0 + (ax ? 0.02 : 0.12), x1 - (ax ? 0.12 : 0.02), y1 - (ax ? 0.02 : 0.12), 8, 13, '#bfe6ff', { noAO: true });
      ctx.fillStyle = '#222';
      const wheels = ax ? [[x0 + 0.08, y1], [x1 - 0.08, y1]] : [[x1, y0 + 0.08], [x1, y1 - 0.08]];
      for (const [wx, wy] of wheels) { const q = S.P(wx, wy, 2); ctx.beginPath(); ctx.ellipse(q[0], q[1], 2.4, 2, 0, 0, 7); ctx.fill(); }
    });
  },
  drawCar(ctx, c) {
    const spr = this.carSprite(c.col, c.dir[0] ? 'x' : 'y', c.kind);
    // keep to the right-hand lane
    const lx = c.dir[1] * 0.18, ly = -c.dir[0] * 0.18;
    Render.drawSprite(ctx, spr, c.x - 0.5 + lx, c.y - 0.5 + ly);
    const d = this.darkness();
    if (d > 0.3) {
      const w = Render.tileToWorld(c.x + lx + c.dir[0] * 0.3, c.y + ly + c.dir[1] * 0.3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(w[0], w[1] - 5, 0, w[0], w[1] - 5, 16);
      g.addColorStop(0, `rgba(255,240,180,${0.5 * d})`); g.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w[0], w[1] - 5, 16, 0, 7); ctx.fill(); ctx.restore();
    }
  },

  /* ---------- mayor ---------- */
  updateMayor(dt) {
    const th = Game.townHall();
    if (!th) return;
    if (!this.mayor) this.mayor = { x: th.gx + 1.5, y: th.gy + 3.3, tx: th.gx + 1.5, ty: th.gy + 3.3, wait: 2, ph: 0 };
    const m = this.mayor;
    if (m.wait > 0) { m.wait -= dt; return; }
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d < 0.04) {
      // pick a free spot around the town hall
      for (let i = 0; i < 12; i++) {
        const gx = th.gx - 2 + Math.floor(Math.random() * 7), gy = th.gy - 2 + Math.floor(Math.random() * 7);
        if (gx >= th.gx && gx < th.gx + 3 && gy >= th.gy && gy < th.gy + 3) continue;
        const o = Game.at(gx, gy);
        if (Game.isUnlocked(gx, gy) && (!o || o.type === 'road' || o.type === 'path')) { m.tx = gx + 0.5; m.ty = gy + 0.5; break; }
      }
      m.wait = 1.5 + Math.random() * 3;
    } else {
      const step = Math.min(d, 0.75 * dt);
      m.x += dx / d * step; m.y += dy / d * step;
      m.face = dx - dy;
    }
  },
  mayorScreen() {
    if (!this.mayor) return null;
    const s = Render.tileToScreen(this.mayor.x, this.mayor.y);
    return [s[0], s[1] - 18 * Render.cam.zoom];
  },
  hitMayor(sx, sy) {
    const p = this.mayorScreen();
    if (!p) return false;
    const r = Math.max(18, 22 * Render.cam.zoom);
    return Math.hypot(sx - p[0], sy - p[1]) < r;
  },
  drawMayor(ctx) {
    const m = this.mayor; if (!m) return;
    const S = Game.s.mayor;
    const skin = MAYOR_OPTIONS.skin[S.skin] || MAYOR_OPTIONS.skin[0];
    const suit = MAYOR_OPTIONS.suit[S.suit] || MAYOR_OPTIONS.suit[0];
    const w = Render.tileToWorld(m.x, m.y);
    const moving = m.wait <= 0;
    const bob = moving ? Math.abs(Math.sin(this.t * 8)) * 1.6 : 0;
    ctx.save(); ctx.translate(w[0], w[1] - bob); ctx.scale(1.45, 1.45);
    this.drawPerson(ctx, skin, suit, S.hat, moving ? Math.sin(this.t * 8) * 1.6 : 0, m.face < 0);
    ctx.restore();
    // name tag + gift
    const z = Render.cam.zoom;
    if (z > 0.55) {
      ctx.save(); ctx.translate(w[0], w[1] - 40 - bob); ctx.scale(1 / z, 1 / z);
      ctx.font = '700 11px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const label = Game.mayorGiftReady() ? '🎁 Mayor' : 'Mayor';
      const tw = ctx.measureText(label).width + 12;
      Render.roundRect(ctx, -tw / 2, -9, tw, 18, 9, 'rgba(40,60,100,.75)');
      ctx.fillStyle = '#ffd23f'; ctx.fillText(label, 0, 0.5);
      ctx.restore();
    }
  },
  drawPerson(ctx, skin, suit, hat, swing, flip) {
    if (flip) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.4, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-1.2, -5); ctx.lineTo(-1.2 + swing, 0); ctx.moveTo(1.2, -5); ctx.lineTo(1.2 - swing, 0); ctx.stroke();
    ctx.fillStyle = suit; ctx.beginPath(); ctx.ellipse(0, -9, 3.8, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-3, -12); ctx.lineTo(3, -6.5); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-1, -13.5); ctx.lineTo(1, -13.5); ctx.lineTo(0, -10.5); ctx.fill();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, -16.5, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(0.6, -17.2, 0.9, 0.9);
    switch (hat) {
      case 'top': ctx.fillStyle = '#1d1d1d'; ctx.fillRect(-4.5, -19.5, 9, 1.4); ctx.fillRect(-2.8, -25, 5.6, 5.8); ctx.fillStyle = '#c0392b'; ctx.fillRect(-2.8, -20.8, 5.6, 1.2); break;
      case 'cap': ctx.fillStyle = '#3f7fd0'; ctx.beginPath(); ctx.arc(0, -18.3, 3.6, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -18.6, 5, 1.2); break;
      case 'cowboy': ctx.fillStyle = '#8a5a32'; ctx.beginPath(); ctx.ellipse(0, -19, 6.5, 1.6, 0, 0, 7); ctx.fill(); ctx.fillRect(-2.8, -23, 5.6, 4); break;
      case 'beret': ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.ellipse(0.8, -19.5, 4.2, 2, -0.2, 0, 7); ctx.fill(); break;
      case 'crown':
        ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.moveTo(-3.6, -19); ctx.lineTo(-3.6, -23.5); ctx.lineTo(-1.8, -21.2); ctx.lineTo(0, -24.5); ctx.lineTo(1.8, -21.2); ctx.lineTo(3.6, -23.5); ctx.lineTo(3.6, -19); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(0, -20.4, 0.9, 0, 7); ctx.fill(); break;
      default: ctx.fillStyle = '#3b2a1a'; ctx.beginPath(); ctx.arc(0, -17.6, 3.4, Math.PI, 0); ctx.fill();
    }
  },

  /* ---------- flocks & butterflies ---------- */
  spawnFlock() {
    const half = MAP * TW / 2 + 500;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const y = -100 + Math.random() * (MAP * TH + 100);
    for (let i = 0; i < 3 + Math.floor(Math.random() * 3); i++) this.birds.push({ x: -dir * half - i * 18, y: y + (i % 2 ? 10 : -10) * Math.ceil(i / 2), vx: dir * 45, vy: (Math.random() - 0.5) * 6, ph: Math.random() * 6 });
  },
  drawBirds(ctx, view) {
    ctx.strokeStyle = this.isNight() ? 'rgba(220,220,255,.5)' : 'rgba(40,40,50,.75)'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    for (const f of this.birds) {
      if (f.x < view.x0 || f.x > view.x1 || f.y < view.y0 || f.y > view.y1) continue;
      const flap = Math.sin(this.t * 10 + f.ph) * 3;
      ctx.beginPath(); ctx.moveTo(f.x - 5, f.y - 2 - flap); ctx.quadraticCurveTo(f.x - 2, f.y - 3, f.x, f.y); ctx.quadraticCurveTo(f.x + 2, f.y - 3, f.x + 5, f.y - 2 - flap); ctx.stroke();
    }
  },
  drawButterfly(ctx, b, i) {
    const a = this.t * 1.3 + i * 2.1;
    const w = Render.tileToWorld(b.gx + 0.5 + Math.cos(a) * 0.6, b.gy + 0.5 + Math.sin(a * 1.3) * 0.5);
    const y = w[1] - 16 - Math.sin(a * 2.2) * 5;
    const flap = Math.abs(Math.sin(this.t * 14 + i)) * 3 + 0.5;
    ctx.fillStyle = ['#ff9ecb', '#ffe066', '#9be3ff', '#c77dff'][i % 4];
    ctx.beginPath(); ctx.ellipse(w[0] - flap / 2 - 1, y, flap, 2.4, -0.4, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w[0] + flap / 2 + 1, y, flap, 2.4, 0.4, 0, 7); ctx.fill();
  },

  addDrawables(list, view) {
    for (const c of this.cars) {
      const w = Render.tileToWorld(c.x, c.y);
      if (!Render.inView(w[0], w[1], view)) continue;
      list.push({ k: c.x + c.y + 0.1, fn: ctx => this.drawCar(ctx, c) });
    }
    if (this.mayor) {
      const m = this.mayor;
      list.push({ k: m.x + m.y + 0.3, fn: ctx => this.drawMayor(ctx) });
    }
    if (Render.cam.zoom > 0.6 && !this.isNight()) {
      let n = 0;
      for (const b of Game.s.buildings) {
        if (b.type !== 'flowers' && b.type !== 'cherry' && b.type !== 'apiary') continue;
        const w = Render.tileToWorld(b.gx + 0.5, b.gy + 0.5);
        if (!Render.inView(w[0], w[1], view)) continue;
        const i = n++;
        if (i > 10) break;
        list.push({ k: b.gx + b.gy + 1.5, fn: ctx => this.drawButterfly(ctx, b, i) });
      }
    }
  },

  /* ---------- sea ---------- */
  drawSea(ctx) {
    const P = (a, b) => Render.tileToWorld(a, b);
    const ring = (e, col) => { ctx.beginPath(); ctx.moveTo(...P(-e, -e)); ctx.lineTo(...P(MAP + e, -e)); ctx.lineTo(...P(MAP + e, MAP + e)); ctx.lineTo(...P(-e, MAP + e)); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
    ring(4.5, 'rgba(110,210,235,0.35)');
    ring(2.6, 'rgba(140,225,240,0.45)');
    // boats
    const c = Render.tileToWorld(MAP / 2, MAP / 2);
    for (const b of this.boats) {
      const x = c[0] + Math.cos(b.a) * MAP * TW / 2 * (b.r + 0.45), y = c[1] + Math.sin(b.a) * MAP * TH / 2 * (b.r + 0.45);
      const dir = -Math.sin(b.a) >= 0 ? 1 : -1;
      ctx.save(); ctx.translate(x, y); ctx.scale(dir * 1.2, 1.2);
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-14, 3); ctx.lineTo(-30, 6); ctx.moveTo(-14, 5); ctx.lineTo(-26, 10); ctx.stroke();
      ctx.fillStyle = '#7a4e2d'; ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(14, -2); ctx.lineTo(9, 5); ctx.lineTo(-10, 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-14, -3, 28, 2);
      ctx.fillStyle = '#5a3a22'; ctx.fillRect(-0.8, -26, 1.6, 24);
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.moveTo(1, -25); ctx.lineTo(13, -4); ctx.lineTo(1, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = b.col; ctx.beginPath(); ctx.moveTo(-1, -22); ctx.lineTo(-11, -4); ctx.lineTo(-1, -4); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },

  /* ---------- lighting & weather overlays ---------- */
  drawLighting(ctx, view) {
    const d = this.darkness();
    const raining = this.rain.on;
    if (d <= 0.01 && !raining) return;
    const p = this.phase();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    // dusk/dawn warm tint blending into a blue night
    const warm = (p > 0.5 && p < 0.62) || (p > 0.83 && p < 0.97) ? Math.sin(Math.min(1, d * 2) * Math.PI) : 0;
    let r = 255 - d * 150 + warm * 15, g = 255 - d * 136 - warm * 38, b = 255 - d * 72 - warm * 70;
    if (raining) { r *= 0.82; g *= 0.85; b *= 0.92; }
    ctx.fillStyle = `rgb(${r | 0},${g | 0},${b | 0})`;
    ctx.fillRect(0, 0, Render.canvas.width, Render.canvas.height);
    ctx.restore();
    if (d < 0.25) return;
    // warm light from windows and lamps
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a = (d - 0.25) / 0.75;
    for (const bl of Game.s.buildings) {
      const def = BUILDINGS[bl.type];
      const lit = def.cat === 'house' || def.cat === 'factory' || def.cat === 'community' || def.cat === 'business' || bl.type === 'townhall' || bl.type === 'lamp' || bl.type === 'clocktower';
      if (!lit || bl.cons !== undefined) continue;
      const lamp = bl.type === 'lamp';
      const w = Render.tileToWorld(bl.gx + def.w / 2 + 0.25, bl.gy + def.h / 2 + 0.25);
      if (!Render.inView(w[0], w[1], view)) continue;
      const y = w[1] - (lamp ? 48 : 14);
      const rad = lamp ? 46 : 26 + def.w * 12;
      const g2 = ctx.createRadialGradient(w[0], y, 0, w[0], y, rad);
      const al = (lamp ? 0.55 : 0.3) * a * (0.9 + Math.sin(this.t * 2 + bl.id) * 0.05);
      g2.addColorStop(0, `rgba(255,200,110,${al})`); g2.addColorStop(1, 'rgba(255,200,110,0)');
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(w[0], y, rad, 0, 7); ctx.fill();
    }
    ctx.restore();
  },

  drawRainAndRainbow(ctx) {
    const W = Render.canvas.width, H = Render.canvas.height, dpr = Render.dpr;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const t = Date.now();
    if (this.rainbowUntil > t) {
      const a = Math.min(1, (this.rainbowUntil - t) / 8000) * 0.45;
      const cols = ['#ff4d4d', '#ff9f43', '#feca57', '#2ecc71', '#3fa6f0', '#5f27cd'];
      ctx.lineWidth = 9 * dpr; ctx.globalAlpha = a;
      cols.forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(W * 0.7, H * 0.55, W * 0.55 - i * 9 * dpr, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
    if (this.rain.on) {
      ctx.strokeStyle = 'rgba(210,230,255,0.55)'; ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      for (const d of this.drops) {
        d.y += d.v * 0.025; if (d.y > 1.05) { d.y = -0.05; d.x = Math.random(); }
        const x = d.x * W, y = d.y * H;
        ctx.moveTo(x, y); ctx.lineTo(x - 3 * dpr, y + d.l * dpr);
      }
      ctx.stroke();
    }
    ctx.restore();
  },
};

