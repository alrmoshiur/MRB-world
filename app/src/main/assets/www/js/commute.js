/* MRB World — city life on the map: citizens commute along real road routes
   (on foot, or by their own car), connected roads with markings & sidewalks,
   cast shadows, private-business markers and family farms. */
'use strict';

const PANTS = ['#2c3e50', '#34495e', '#5d4037', '#455a64', '#1b2631', '#6d6d6d'];
const DRESS = ['#e84393', '#6c5ce7', '#00b894', '#e17055', '#0984e3', '#fdcb6e', '#d63031', '#a29bfe'];

const Commute = {
  agents: [], gridVer: -1, road: null, walk: null, access: new Map(),

  /* ---------- road graph ---------- */
  rebuild() {
    this.road = new Uint8Array(MAP * MAP); this.walk = new Uint8Array(MAP * MAP);
    for (const b of Game.s.buildings) {
      if (b.type === 'road') { this.road[b.gy * MAP + b.gx] = 1; this.walk[b.gy * MAP + b.gx] = 1; }
      if (b.type === 'path') this.walk[b.gy * MAP + b.gx] = 1;
    }
    this.access.clear();
    this.sig = Game.s.buildings.length + ':' + Game.s.buildings.reduce((a, b) => a + b.gx * 3 + b.gy * 7, 0);
  },
  ensure() {
    const sig = Game.s.buildings.length + ':' + Game.s.buildings.reduce((a, b) => a + b.gx * 3 + b.gy * 7, 0);
    if (sig !== this.sig) this.rebuild();
  },
  accessTile(b, car) {
    const key = b.id + (car ? 'c' : 'w');
    if (this.access.has(key)) return this.access.get(key);
    const d = BUILDINGS[b.type], grid = car ? this.road : this.walk;
    let best = null, bd = 1e9;
    const cx = b.gx + d.w / 2, cy = b.gy + d.h / 2;
    const r = car ? 3 : 1;   // cars may park a short walk away
    for (let y = b.gy - r; y < b.gy + d.h + r; y++) for (let x = b.gx - r; x < b.gx + d.w + r; x++) {
      if (x < 0 || y < 0 || x >= MAP || y >= MAP || !grid[y * MAP + x]) continue;
      const inside = x >= b.gx && x < b.gx + d.w && y >= b.gy && y < b.gy + d.h;
      if (inside) continue;
      const dd = Math.hypot(x + 0.5 - cx, y + 0.5 - (b.gy + d.h)) ;
      if (dd < bd) { bd = dd; best = [x, y]; }
    }
    this.access.set(key, best);
    return best;
  },
  bfs(a, b, car) {
    const grid = car ? this.road : this.walk;
    const N = MAP * MAP, prev = new Int32Array(N).fill(-1);
    const s = a[1] * MAP + a[0], g = b[1] * MAP + b[0];
    const q = [s]; prev[s] = s;
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi];
      if (c === g) break;
      const x = c % MAP, y = (c / MAP) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= MAP || ny >= MAP) continue;
        const n = ny * MAP + nx;
        if (prev[n] !== -1 || !grid[n]) continue;
        prev[n] = c; q.push(n);
      }
    }
    if (prev[g] === -1) return null;
    const path = [];
    for (let c = g; c !== s; c = prev[c]) path.push([c % MAP, (c / MAP) | 0]);
    path.push([a[0], a[1]]);
    return path.reverse();
  },

  /* ---------- who goes where ---------- */
  target() {
    const part = Life.dayPart();
    const base = { morning: 26, day: 12, evening: 24, night: 3 }[part];
    return Math.min(base, Math.ceil(Life.livingCount * 0.6));
  },
  place(type) { const c = Game.s.buildings.filter(b => b.type === type && b.cons === undefined); return c.length ? c[Math.floor(Math.random() * c.length)] : null; },
  workBuilding(p) {
    if (!p.job) return null;
    if (p.job === 'farm') { const f = Game.s.buildings.filter(b => b.type === 'field'); return f.length ? f[(p.id * 13) % f.length] : null; }
    return Life.bmap.get(p.job) || null;
  },
  trip(p) {
    const part = Life.dayPart();
    const home = p.home ? Life.bmap.get(p.home) : null;
    const st = Life.isStudent(p);
    const work = st ? this.place(st === 'school' ? 'school' : 'university') : this.workBuilding(p);
    const errand = () => {
      const opts = Game.s.buildings.filter(b => b.cons === undefined && (BUILDINGS[b.type].biz || ['fountain', 'pond', 'playground', 'gazebo', 'statue', 'townhall', 'library', 'museum', 'cinema', 'stadium'].includes(b.type)));
      return opts.length ? opts[Math.floor(Math.random() * opts.length)] : null;
    };
    if (part === 'morning') return home && work ? [home, work] : null;
    if (part === 'evening') return work && home ? [work, home] : home ? [errand(), home] : null;
    if (part === 'day') { const e = errand(); return home && e ? (Math.random() < 0.5 ? [home, e] : [e, home]) : null; }
    return p.car && home && work ? [work, home] : null;
  },
  spawn() {
    if (!Life.ready || !Life.living.length) return;
    const busy = new Set(this.agents.map(a => a.pid));
    for (let tries = 0; tries < 6; tries++) {
      const p = Life.living[Math.floor(Math.random() * Life.living.length)];
      if (busy.has(p.id) || Life.age(p) < 5) continue;
      const tr = this.trip(p);
      if (!tr || !tr[0] || !tr[1] || tr[0] === tr[1]) continue;
      const car = !!p.car && Life.age(p) >= 18;
      let a = this.accessTile(tr[0], car), b = this.accessTile(tr[1], car), path = a && b ? this.bfs(a, b, car) : null, mode = car ? 'car' : 'walk';
      if (!path && car) { a = this.accessTile(tr[0], false); b = this.accessTile(tr[1], false); path = a && b ? this.bfs(a, b, false) : null; mode = 'walk'; }
      if (!path || path.length < 2) continue;
      this.agents.push(this.makeAgent(p, path, mode, tr[1]));
      return;
    }
    // fallback: a stroll along the nearest road
    const roads = Game.s.buildings.filter(b => b.type === 'road' || b.type === 'path');
    if (!roads.length) return;
    const p = Life.living.filter(x => !busy.has(x.id) && Life.age(x) >= 5)[0];
    if (!p) return;
    const r = roads[Math.floor(Math.random() * roads.length)];
    const path = [[r.gx, r.gy]];
    let cx = r.gx, cy = r.gy;
    for (let i = 0; i < 8; i++) {
      const n = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < MAP && y < MAP && this.walk[y * MAP + x]);
      if (!n.length) break;
      [cx, cy] = n[Math.floor(Math.random() * n.length)]; path.push([cx, cy]);
    }
    if (path.length > 1) this.agents.push(this.makeAgent(p, path, 'walk', null));
  },
  makeAgent(p, path, mode, dest) {
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      pid: p.id, path, i: 0, x: path[0][0] + 0.5, y: path[0][1] + 0.5, mode, dest: dest ? dest.id : null,
      speed: mode === 'car' ? 2.2 + Math.random() * 0.6 : 0.75 + Math.random() * 0.35, side, ph: Math.random() * 6, dir: [1, 0],
      kid: Life.age(p) < 13, old: Life.age(p) >= 65, fem: p.g === 'f', look: p.look, car: p.car, student: !!Life.isStudent(p), wait: 0,
    };
  },
  sync() { this.ensure(); },
  update(dt) {
    if (!Life.ready) return;
    this.ensure();
    if (this.agents.length < this.target() && Math.random() < dt * 3) this.spawn();
    for (const a of this.agents) {
      const nxt = a.path[a.i + 1];
      if (!nxt) { a.done = true; continue; }
      const tx = nxt[0] + 0.5, ty = nxt[1] + 0.5;
      const dx = tx - a.x, dy = ty - a.y, d = Math.hypot(dx, dy);
      if (d < 0.02) { a.i++; continue; }
      a.dir = [Math.sign(Math.round(dx * 10)), Math.sign(Math.round(dy * 10))];
      const step = Math.min(d, a.speed * dt);
      a.x += dx / d * step; a.y += dy / d * step;
    }
    this.agents = this.agents.filter(a => !a.done && Life.alive(Life.get(a.pid)));
    if (this.agents.length > this.target() + 6) this.agents.splice(0, this.agents.length - this.target() - 6);
  },
  pos(a) {
    // pedestrians use the sidewalk, cars keep to the right-hand lane
    const off = a.mode === 'car' ? 0.17 : 0.34 * a.side;
    const [dx, dy] = a.dir;
    return [a.x + dy * off, a.y - dx * off];
  },

  /* ---------- drawing people & vehicles ---------- */
  drawAgent(ctx, a) {
    const [gx, gy] = this.pos(a);
    if (a.mode === 'car') { this.drawVehicle(ctx, a, gx, gy); return; }
    const w = Render.tileToWorld(gx, gy);
    const t = Render.t * 8 + a.ph;
    const swing = Math.sin(t);
    const s = a.kid ? 0.7 : 1;
    const look = a.look || [0, 0, 0];
    const skin = LOOK.skin[look[0] % 5], hair = a.old ? '#d6d6d6' : LOOK.hair[look[1] % 5], shirt = LOOK.shirt[look[2] % 8];
    const scrDx = (a.dir[0] - a.dir[1]);
    ctx.save();
    ctx.translate(w[0], w[1] - Math.abs(swing) * 0.8);
    ctx.scale(s * (scrDx < 0 ? -1 : 1), s);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 0.8, 4.5, 1.9, 0, 0, 7); ctx.fill();
    // legs
    ctx.strokeStyle = a.fem && !a.kid ? skin : PANTS[look[1] % PANTS.length]; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-0.8, -6); ctx.lineTo(-0.8 + swing * 1.6, 0); ctx.moveTo(0.9, -6); ctx.lineTo(0.9 - swing * 1.6, 0); ctx.stroke();
    ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-1.6 + swing * 1.6, -0.6, 2, 1.2); ctx.fillRect(0.1 - swing * 1.6, -0.6, 2, 1.2);
    // back hair for women
    if (a.fem) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(-0.6, -14.5, 3.3, 4.6, 0, 0, 7); ctx.fill(); }
    // body / dress
    if (a.fem && !a.kid) {
      ctx.fillStyle = DRESS[look[2] % DRESS.length];
      ctx.beginPath(); ctx.moveTo(-2.6, -12.5); ctx.lineTo(2.6, -12.5); ctx.lineTo(3.6, -4.5); ctx.lineTo(-3.6, -4.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-3.3, -6.2, 6.6, 0.9);
    } else {
      ctx.fillStyle = shirt; ctx.beginPath(); ctx.moveTo(-2.5, -12.5); ctx.lineTo(2.5, -12.5); ctx.lineTo(2.4, -6); ctx.lineTo(-2.4, -6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PANTS[look[1] % PANTS.length]; ctx.fillRect(-2.4, -6.5, 4.8, 1.2);
    }
    if (a.student) { ctx.fillStyle = '#c0392b'; ctx.fillRect(-4.2, -12, 2.2, 5); }
    // arms
    ctx.strokeStyle = a.fem && !a.kid ? DRESS[look[2] % DRESS.length] : shirt; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-2.8 - swing * 1.4, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(2.8 + swing * 1.4, -7.4); ctx.stroke();
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(-2.8 - swing * 1.4, -7.2, 0.8, 0, 7); ctx.arc(2.8 + swing * 1.4, -7.2, 0.8, 0, 7); ctx.fill();
    // head
    ctx.fillStyle = skin; ctx.fillRect(-0.7, -13.8, 1.4, 1.5);
    ctx.beginPath(); ctx.arc(0, -15.8, 2.7, 0, 7); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -16.4, 2.8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    if (!a.fem) ctx.fillRect(-2.8, -17, 1.1, 2.2);
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(1.1, -16.1, 0.7, 0.7);
    if (a.old) { ctx.strokeStyle = '#7a5537'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(3.4 + swing, -7); ctx.lineTo(4, 0); ctx.stroke(); }
    ctx.restore();
  },
  drawVehicle(ctx, a, gx, gy) {
    const m = a.car ? a.car.m : 'city';
    const axis = a.dir[0] ? 'x' : 'y';
    const sign = (a.dir[0] || a.dir[1]) >= 0 ? 1 : -1;
    const spr = this.vehicleSprite(m, a.car ? a.car.c : '#3f7fd0', axis, sign);
    Render.drawSprite(ctx, spr, gx - 0.5, gy - 0.5);
    const dk = World.darkness();
    if (dk > 0.3) {
      const w = Render.tileToWorld(gx + a.dir[0] * 0.45, gy + a.dir[1] * 0.45);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(w[0], w[1] - 4, 0, w[0], w[1] - 4, 18);
      g.addColorStop(0, `rgba(255,240,180,${0.55 * dk})`); g.addColorStop(1, 'rgba(255,240,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w[0], w[1] - 4, 18, 0, 7); ctx.fill(); ctx.restore();
    }
  },
  vehicleSprite(model, col, axis, sign) {
    return Sprites.make(`veh:${model}:${col}:${axis}:${sign}`, 1, 1, 40, ctx => {
      const S = Sprites, ax = axis === 'x';
      const dims = { scooter: [0.2, 0.05, 6], city: [0.27, 0.13, 9], sedan: [0.33, 0.14, 9], suv: [0.34, 0.15, 12], luxury: [0.38, 0.14, 8] }[model];
      const [L, W, H] = dims;
      const [x0, y0, x1, y1] = ax ? [0.5 - L, 0.5 - W, 0.5 + L, 0.5 + W] : [0.5 - W, 0.5 - L, 0.5 + W, 0.5 + L];
      const p = S.P(0.5, 0.5, 0);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 1, ax ? 17 : 15, 7, 0, 0, 7); ctx.fill();
      if (model === 'scooter') {
        S.box(ctx, x0, y0, x1, y1, 3, 7, col, { noAO: true });
        const q = S.P(0.5, 0.5, 7);
        ctx.fillStyle = '#2c3e50'; ctx.fillRect(q[0] - 2, q[1] - 7, 4, 7);
        ctx.fillStyle = '#f5d0a9'; ctx.beginPath(); ctx.arc(q[0], q[1] - 9, 2.6, 0, 7); ctx.fill();
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1] - 10, 2.9, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#222';
        for (const t of [-1, 1]) { const w = ax ? S.P(0.5 + t * L * 0.8, 0.5 + W, 2) : S.P(0.5 + W, 0.5 + t * L * 0.8, 2); ctx.beginPath(); ctx.arc(w[0], w[1], 2.2, 0, 7); ctx.fill(); }
        return;
      }
      S.box(ctx, x0, y0, x1, y1, 2.5, 2.5 + H * 0.55, col, { noAO: true, line: 'rgba(0,0,0,.35)' });
      // cabin with windows
      const cf = model === 'suv' ? 0.08 : 0.16, cb = model === 'luxury' ? 0.2 : 0.1;
      const [c0, c1, c2, c3] = ax ? (sign > 0 ? [x0 + cb, y0 + 0.015, x1 - cf, y1 - 0.015] : [x0 + cf, y0 + 0.015, x1 - cb, y1 - 0.015])
        : (sign > 0 ? [x0 + 0.015, y0 + cb, x1 - 0.015, y1 - cf] : [x0 + 0.015, y0 + cf, x1 - 0.015, y1 - cb]);
      S.box(ctx, c0, c1, c2, c3, 2.5 + H * 0.55, 2.5 + H, '#9fd3f2', { noAO: true, top: S.shade(col, 0.15), line: 'rgba(0,0,0,.3)' });
      // lights at front & back
      const front = ax ? (sign > 0 ? x1 : x0) : (sign > 0 ? y1 : y0);
      const back = ax ? (sign > 0 ? x0 : x1) : (sign > 0 ? y0 : y1);
      for (const [pos, c] of [[front, '#fff7c2'], [back, '#e53935']]) {
        for (const t of [-0.6, 0.6]) {
          const q = ax ? S.P(pos, 0.5 + t * W, 4.5) : S.P(0.5 + t * W, pos, 4.5);
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(q[0], q[1], 1.2, 0, 7); ctx.fill();
        }
      }
      ctx.fillStyle = '#1d1d1d';
      for (const t of [-0.65, 0.65]) {
        const q = ax ? S.P(0.5 + t * L, y1, 2.2) : S.P(x1, 0.5 + t * L, 2.2);
        ctx.beginPath(); ctx.ellipse(q[0], q[1], 2.8, 2.3, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#9aa3ab'; ctx.beginPath(); ctx.arc(q[0], q[1], 1, 0, 7); ctx.fill(); ctx.fillStyle = '#1d1d1d';
      }
      if (model === 'luxury') { const q = S.P(0.5, 0.5, 2.5 + H); ctx.fillStyle = '#ffd23f'; ctx.fillRect(q[0] - 1, q[1] - 1, 2, 2); }
    });
  },
};

/* ---------- roads that connect, with markings and sidewalks ---------- */
Sprites.roadTile = function (mask) {
  return this.make('road:' + mask, 1, 1, 4, ctx => {
    const P = this.P.bind(this);
    const N = mask & 1, E = mask & 2, S = mask & 4, W = mask & 8; // N=-y E=+x S=+y W=-x
    this.poly(ctx, [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], '#c9ccd1');       // sidewalk base
    const i = 0.16;
    const x0 = W ? 0 : i, x1 = E ? 1 : 1 - i, y0 = N ? 0 : i, y1 = S ? 1 : 1 - i;
    this.poly(ctx, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], '#5d636b'); // asphalt
    // kerb lines
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 0.8;
    const line = (a, b) => { ctx.beginPath(); ctx.moveTo(...P(...a)); ctx.lineTo(...P(...b)); ctx.stroke(); };
    if (!W) line([i, y0], [i, y1]); if (!E) line([1 - i, y0], [1 - i, y1]);
    if (!N) line([x0, i], [x1, i]); if (!S) line([x0, 1 - i], [x1, 1 - i]);
    const xs = (E || W) && !(N || S), ys = (N || S) && !(E || W);
    ctx.strokeStyle = '#f5d76e'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
    if (xs) line([0, 0.5], [1, 0.5]);
    else if (ys) line([0.5, 0], [0.5, 1]);
    ctx.setLineDash([]);
    const n = (N ? 1 : 0) + (E ? 1 : 0) + (S ? 1 : 0) + (W ? 1 : 0);
    if (n >= 3) {
      // zebra crossings
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      for (let k = 0; k < 4; k++) {
        const t = 0.24 + k * 0.15;
        if (E) this.poly(ctx, [P(0.86, t), P(0.96, t), P(0.96, t + 0.07), P(0.86, t + 0.07)], 'rgba(255,255,255,.75)');
        if (S) this.poly(ctx, [P(t, 0.86), P(t + 0.07, 0.86), P(t + 0.07, 0.96), P(t, 0.96)], 'rgba(255,255,255,.75)');
      }
    } else if (n <= 1) {
      ctx.fillStyle = 'rgba(0,0,0,.12)'; const c = P(0.5, 0.5); ctx.beginPath(); ctx.ellipse(c[0], c[1], 4, 2, 0, 0, 7); ctx.fill();
    }
  });
};

Sprites.art.farmplot = function (ctx, w, h) {
  const P = this.P.bind(this);
  this.poly(ctx, [P(0.04, 0.04), P(w - 0.04, 0.04), P(w - 0.04, h - 0.04), P(0.04, h - 0.04)], '#8a5a2e', 'rgba(70,40,15,.5)', 1.2);
  ctx.strokeStyle = 'rgba(60,32,10,.45)'; ctx.lineWidth = 1.5;
  for (let k = 1; k < 8; k++) { const a = P(0.12, k / 4), b = P(w - 0.12, k / 4); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  this.art._fence.call(this, ctx, w, h, true);
  // scarecrow
  const s = P(0.35, 0.35, 0);
  ctx.strokeStyle = '#7a4e2d'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0], s[1] - 18); ctx.moveTo(s[0] - 6, s[1] - 13); ctx.lineTo(s[0] + 6, s[1] - 13); ctx.stroke();
  ctx.fillStyle = '#e0b04a'; ctx.beginPath(); ctx.arc(s[0], s[1] - 20, 3, 0, 7); ctx.fill();
  ctx.fillStyle = '#c0392b'; ctx.fillRect(s[0] - 3, s[1] - 16, 6, 5);
};

/* ---------- renderer integration ---------- */
(function patchRender() {
  Render.syncCitizens = function () { Commute.sync(); this.citizens = Commute.agents; };
  Render.updateCitizens = function (dt) { Commute.update(dt); this.citizens = Commute.agents; };
  Render.drawCitizen = function (ctx, a) { Commute.drawAgent(ctx, a); };
  World.updateCars = function () { this.cars = []; };   // cars now belong to citizens (see Commute)

  Render.roadMask = function (b) {
    const r = (x, y) => { const o = Game.at(x, y); return o && o.type === 'road'; };
    return (r(b.gx, b.gy - 1) ? 1 : 0) | (r(b.gx + 1, b.gy) ? 2 : 0) | (r(b.gx, b.gy + 1) ? 4 : 0) | (r(b.gx - 1, b.gy) ? 8 : 0);
  };
  Render.drawFlat = function (ctx, view) {
    this.drawZones(ctx, view);
    const mv = this.ghost && this.ghost.moving;
    for (const b of Game.s.buildings) {
      if (b === mv) continue;
      if (b.type !== 'road' && b.type !== 'path' && b.type !== 'field' && b.type !== 'farmplot') continue;
      const w = this.tileToWorld(b.gx, b.gy);
      if (!this.inView(w[0], w[1], view)) continue;
      if (b.type === 'road') this.drawSprite(ctx, Sprites.roadTile(this.roadMask(b)), b.gx, b.gy);
      else this.drawSprite(ctx, Sprites.building(b.type), b.gx, b.gy);
    }
  };

  const baseDrawBuilding = Render.drawBuilding;
  Render.drawBuilding = function (ctx, b) {
    const d = BUILDINGS[b.type];
    if (b.type === 'farmplot') { if (b.cons === undefined) this.drawFarmCrops(ctx, b); else this.drawConstruction(ctx, b); this.drawPrivateFlag(ctx, b); return; }
    if (b.type !== 'field' && d.cat !== 'decor' && b.cons === undefined) this.drawCastShadow(ctx, b);
    baseDrawBuilding.call(this, ctx, b);
    if (b.priv) this.drawPrivateFlag(ctx, b);
  };
  Render.drawCastShadow = function (ctx, b) {
    const d = BUILDINGS[b.type];
    if (d.animal) return;
    const spr = Sprites.forB(b);
    const H = Math.min(120, spr.oy) * 0.42;
    const dk = World.darkness();
    if (dk > 0.7) return;
    const P = (a, c) => { const w = this.tileToWorld(b.gx + a, b.gy + c); return w; };
    const L = P(0.15, d.h - 0.15), T = P(0.15, 0.15), Rr = P(d.w - 0.15, 0.15), B = P(d.w - 0.15, d.h - 0.15);
    const sh = (q) => [q[0] + H * 0.9, q[1] + H * 0.12];
    ctx.fillStyle = `rgba(25,45,25,${0.16 * (1 - dk)})`;
    ctx.beginPath(); ctx.moveTo(...T); ctx.lineTo(...sh(T)); ctx.lineTo(...sh(Rr)); ctx.lineTo(...sh(B)); ctx.lineTo(...B); ctx.lineTo(...Rr); ctx.closePath(); ctx.fill();
    void L;
  };
  Render.drawPrivateFlag = function (ctx, b) {
    const d = BUILDINGS[b.type];
    const o = Life.get(b.owner);
    const w = this.tileToWorld(b.gx + 0.15, b.gy + d.h - 0.1);
    const col = o ? LOOK.shirt[o.look[2] % 8] : '#ff8c42';
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[1] - 26); ctx.stroke();
    const wave = Math.sin(this.t * 3 + b.id) * 1.5;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(w[0], w[1] - 26); ctx.lineTo(w[0] + 12, w[1] - 23 + wave); ctx.lineTo(w[0], w[1] - 19); ctx.closePath(); ctx.fill();
    if (this.cam.zoom > 0.85 && b.ent) {
      const z = this.cam.zoom;
      ctx.save(); ctx.translate(w[0], w[1] + 6); ctx.scale(1 / z, 1 / z);
      ctx.font = '600 10px Fredoka, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const txt = '🏢 ' + b.ent.name, tw = ctx.measureText(txt).width + 10;
      this.roundRect(ctx, -4, -8, tw, 16, 7, 'rgba(255,250,240,.92)', 'rgba(150,110,60,.6)');
      ctx.fillStyle = '#5a3b22'; ctx.fillText(txt, 1, 0.5);
      ctx.restore();
    }
  };
  Render.drawFarmCrops = function (ctx, b) {
    const crop = (b.ent && b.ent.crop) || 'wheat';
    const cycle = ((Life.month() % 3) + (Date.now() - Game.s.life.lastReal) / LIFE.MONTH_MS) / 3;
    const ready = cycle > 0.85;
    const icon = cycle < 0.3 ? '🌱' : ITEMS[crop].icon;
    const img = Sprites.emoji(icon, 32);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      if (x === 0 && y === 0) continue;
      const w = this.tileToWorld(b.gx + 0.25 + x * 0.45, b.gy + 0.25 + y * 0.45);
      const s = (cycle < 0.3 ? 8 + cycle * 20 : 10 + Math.min(1, cycle) * 8) * (ready ? 1.1 : 1);
      ctx.drawImage(img, w[0] - s / 2, w[1] - s * 0.95, s, s);
    }
  };
  // private buildings never show the Mayor's production bubbles
  const baseStatus = Render.bubbleStatus;
  Render.bubbleStatus = function (b) {
    if (b.priv && b.cons === undefined) return { icon: null, ring: null, dim: false };
    return baseStatus.call(this, b);
  };
  const basePickC = Render.pickCitizen;
  Render.pickCitizen = function (sx, sy) {
    let best = null, bd = Math.max(16, 18 * this.cam.zoom);
    for (const a of Commute.agents) {
      const [gx, gy] = Commute.pos(a);
      const s = this.tileToScreen(gx, gy);
      const d = Math.hypot(sx - s[0], sy - (s[1] - (a.mode === 'car' ? 5 : 10) * this.cam.zoom));
      if (d < bd) { bd = d; best = a.pid; }
    }
    return best;
    void basePickC;
  };
})();
