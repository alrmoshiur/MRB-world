/* MRB World — renderer: camera, terrain, objects, effects, citizens. */
'use strict';

const Render = {
  canvas: null, ctx: null, W: 0, H: 0, dpr: 1,
  cam: { x: 0, y: 0, zoom: 1 },
  t: 0, last: 0,
  particles: [], floats: [], citizens: [], clouds: [], waves: [],
  drawList: [],
  ghost: null,        // {type, gx, gy, ok}
  selected: null,     // building highlighted
  grassTex: null, lockedTex: null,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    const c = this.tileToWorld(24, 24);
    this.cam.x = c[0]; this.cam.y = c[1];
    this.cam.zoom = Math.min(1.3, Math.max(0.75, Math.min(this.W, this.H) / 480));
    this.makeTextures();
    for (let i = 0; i < 7; i++) this.clouds.push(this.newCloud(true));
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.55 + Math.random() * 0.9;
      const gx = MAP / 2 + Math.cos(a) * MAP * r, gy = MAP / 2 + Math.sin(a) * MAP * r;
      const w = this.tileToWorld(gx, gy);
      this.waves.push({ x: w[0], y: w[1], ph: Math.random() * 6.28, s: 0.6 + Math.random() * 0.8 });
    }
  },

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap || 2);
    this.W = window.innerWidth; this.H = window.innerHeight;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.canvas.style.width = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
  },

  /* ---------- coordinates ---------- */
  tileToWorld(gx, gy) { return [(gx - gy) * TW / 2, (gx + gy) * TH / 2]; },
  worldToScreen(wx, wy) { return [(wx - this.cam.x) * this.cam.zoom + this.W / 2, (wy - this.cam.y) * this.cam.zoom + this.H / 2]; },
  screenToWorld(sx, sy) { return [(sx - this.W / 2) / this.cam.zoom + this.cam.x, (sy - this.H / 2) / this.cam.zoom + this.cam.y]; },
  worldToTile(wx, wy) { const a = wx / (TW / 2), b = wy / (TH / 2); return [(a + b) / 2, (b - a) / 2]; },
  screenToTile(sx, sy) { const w = this.screenToWorld(sx, sy); return this.worldToTile(w[0], w[1]); },
  tileToScreen(gx, gy) { const w = this.tileToWorld(gx, gy); return this.worldToScreen(w[0], w[1]); },

  clampCam() {
    const z = this.cam.zoom;
    const minZ = 0.35, maxZ = 2.4;
    this.cam.zoom = Math.max(minZ, Math.min(maxZ, z));
    const half = MAP * TW / 2;
    this.cam.x = Math.max(-half, Math.min(half, this.cam.x));
    this.cam.y = Math.max(-40, Math.min(MAP * TH + 40, this.cam.y));
  },
  zoomAt(sx, sy, factor) {
    const before = this.screenToWorld(sx, sy);
    this.cam.zoom *= factor;
    this.clampCam();
    const after = this.screenToWorld(sx, sy);
    this.cam.x += before[0] - after[0];
    this.cam.y += before[1] - after[1];
    this.clampCam();
  },
  centerOn(gx, gy, smooth = true) {
    const w = this.tileToWorld(gx, gy);
    if (!smooth) { this.cam.x = w[0]; this.cam.y = w[1]; return; }
    this.camTarget = { x: w[0], y: w[1] };
  },

  /* ---------- textures ---------- */
  makeTextures() {
    const S = 1.5;
    const mk = (cols, tuft, flowers) => {
      const c = document.createElement('canvas');
      c.width = CHUNK * TW * S; c.height = CHUNK * TH * S;
      const ctx = c.getContext('2d');
      ctx.scale(S, S);
      ctx.translate(CHUNK * TW / 2, 0);
      for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
        const P = (a, b) => [(a - b) * TW / 2, (a + b) * TH / 2];
        const pts = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)];
        ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < 4; i++) ctx.lineTo(...pts[i]); ctx.closePath();
        ctx.fillStyle = cols[(x + y) % 2]; ctx.fill();
        ctx.strokeStyle = cols[2]; ctx.lineWidth = 0.6; ctx.stroke();
        for (let k = 0; k < 3; k++) {
          const r = hash2(x, y, k + 7);
          if (r < 0.55) {
            const p = P(x + 0.15 + hash2(x, y, k) * 0.7, y + 0.15 + hash2(y, x, k) * 0.7);
            ctx.strokeStyle = tuft; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p[0] - 2, p[1]); ctx.lineTo(p[0] - 3, p[1] - 4); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 5); ctx.moveTo(p[0] + 2, p[1]); ctx.lineTo(p[0] + 3, p[1] - 4); ctx.stroke();
          }
        }
        if (flowers && hash2(x, y, 99) < 0.12) {
          const p = P(x + 0.5, y + 0.5);
          ctx.fillStyle = ['#fff', '#ffe066', '#ff9ecb'][Math.floor(hash2(x, y, 5) * 3)];
          ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, 7); ctx.fill();
        }
      }
      return c;
    };
    this.grassTex = mk(['#8fd16b', '#86c963', 'rgba(70,120,40,0.10)'], 'rgba(60,120,40,0.45)', true);
    this.lockedTex = mk(['#5f9c49', '#5a9545', 'rgba(20,50,10,0.15)'], 'rgba(20,60,15,0.5)', false);
  },

  newCloud(anywhere) {
    const half = MAP * TW / 2;
    return {
      x: anywhere ? -half + Math.random() * half * 2 : -half - 300,
      y: -100 + Math.random() * (MAP * TH + 200),
      s: 0.7 + Math.random() * 0.9,
      v: 6 + Math.random() * 8,
      blobs: Array.from({ length: 5 }, (_, i) => [(i - 2) * 26 + Math.random() * 10, Math.random() * 12 - 6, 24 + Math.random() * 16]),
    };
  },

  /* ---------- citizens ---------- */
  syncCitizens() {
    const pop = Game.population();
    const want = Math.min(28, Life.ready ? Math.ceil(pop * 0.75) : Math.floor(pop / 4) + 2);
    // drop walkers whose citizen died, then top up
    this.citizens = this.citizens.filter(c => !c.pid || Life.alive(Life.get(c.pid)));
    while (this.citizens.length < want) this.citizens.push(this.newCitizen());
    while (this.citizens.length > want) this.citizens.pop();
  },
  newCitizen() {
    const roads = Game.s.buildings.filter(b => b.type === 'road' || b.type === 'path');
    const r = roads.length ? roads[Math.floor(Math.random() * roads.length)] : { gx: 24, gy: 24 };
    const out = new Set(this.citizens.map(c => c.pid));
    const pool = Life.ready ? Life.living.filter(p => !out.has(p.id) && Life.age(p) >= 3) : [];
    const p = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
    const look = p ? p.look : [Math.floor(Math.random() * 5), Math.floor(Math.random() * 5), Math.floor(Math.random() * 8)];
    return {
      x: r.gx + 0.5, y: r.gy + 0.5, tx: r.gx + 0.5, ty: r.gy + 0.5,
      v: 0.6 + Math.random() * 0.5, wait: Math.random() * 2,
      shirt: LOOK.shirt[look[2] % 8], skin: LOOK.skin[look[0] % 5], hair: LOOK.hair[look[1] % 5],
      pid: p ? p.id : null, kid: p ? Life.age(p) < 13 : false, old: p ? Life.age(p) >= 65 : false, fem: p ? p.g === 'f' : false,
      ph: Math.random() * 6,
    };
  },
  pickCitizen(sx, sy) {
    let best = null, bd = Math.max(14, 16 * this.cam.zoom);
    for (const c of this.citizens) {
      if (!c.pid) continue;
      const s = this.tileToScreen(c.x, c.y);
      const d = Math.hypot(sx - s[0], sy - (s[1] - 9 * this.cam.zoom));
      if (d < bd) { bd = d; best = c.pid; }
    }
    return best;
  },
  isWalk(gx, gy) {
    const o = Game.at(gx, gy);
    return o && (o.type === 'road' || o.type === 'path');
  },
  updateCitizens(dt) {
    for (const c of this.citizens) {
      if (c.wait > 0) { c.wait -= dt; continue; }
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      if (d < 0.03) {
        const cx = Math.floor(c.x), cy = Math.floor(c.y);
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ox, oy]) => this.isWalk(cx + ox, cy + oy));
        if (!this.isWalk(cx, cy)) { // relocate to a road or wander on grass
          const n = this.newCitizen(); Object.assign(c, { x: n.x, y: n.y, tx: n.tx, ty: n.ty });
          continue;
        }
        if (opts.length) {
          // prefer continuing straight
          let pick = opts[Math.floor(Math.random() * opts.length)];
          if (c.dir && Math.random() < 0.7) { const s = opts.find(o => o[0] === c.dir[0] && o[1] === c.dir[1]); if (s) pick = s; }
          c.dir = pick;
          c.tx = cx + pick[0] + 0.5 + (Math.random() - 0.5) * 0.3; c.ty = cy + pick[1] + 0.5 + (Math.random() - 0.5) * 0.3;
        }
        if (Math.random() < 0.15) c.wait = 1 + Math.random() * 3;
      } else {
        const step = Math.min(d, c.v * dt);
        c.x += dx / d * step; c.y += dy / d * step;
      }
    }
  },
  drawCitizen(ctx, c) {
    const w = this.tileToWorld(c.x, c.y);
    const moving = c.wait <= 0;
    const bob = moving ? Math.abs(Math.sin(this.t * 9 + c.ph)) * 1.6 : 0;
    const x = w[0], y = w[1] - bob;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(w[0], w[1], 4, 2, 0, 0, 7); ctx.fill();
    if (c.kid) { ctx.save(); ctx.translate(x, y); ctx.scale(0.7, 0.7); ctx.translate(-x, -y); }
    // legs
    ctx.strokeStyle = '#34495e'; ctx.lineWidth = 1.6;
    const sw = moving ? Math.sin(this.t * 9 + c.ph) * 1.5 : 0;
    ctx.beginPath(); ctx.moveTo(x - 1, y - 5); ctx.lineTo(x - 1 + sw, y); ctx.moveTo(x + 1, y - 5); ctx.lineTo(x + 1 - sw, y); ctx.stroke();
    ctx.fillStyle = c.shirt; ctx.beginPath(); ctx.ellipse(x, y - 8, 3.2, 4.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = c.skin; ctx.beginPath(); ctx.arc(x, y - 14.5, 3, 0, 7); ctx.fill();
    ctx.fillStyle = c.old ? '#d9d9d9' : c.hair; ctx.beginPath(); ctx.arc(x, y - 15.5, 3, Math.PI, 0); ctx.fill();
    if (c.fem) { ctx.fillRect(x - 3, y - 15.5, 1.4, 4); ctx.fillRect(x + 1.6, y - 15.5, 1.4, 4); }
    if (c.kid) ctx.restore();
  },

  /* ---------- effects ---------- */
  floatText(gx, gy, text, color = '#fff') {
    const w = this.tileToWorld(gx, gy);
    this.floats.push({ x: w[0], y: w[1] - 30, text, color, life: 0, max: 1.4 });
  },
  burst(gx, gy, kind = 'spark', n = 12) {
    const w = this.tileToWorld(gx, gy);
    const colors = kind === 'confetti' ? ['#ff5d8f', '#ffd23f', '#3ec1d3', '#7bd389', '#c77dff'] : kind === 'dust' ? ['#d9c6a5', '#bfa57e', '#efe3cf'] : ['#fff7b0', '#ffe066', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 70;
      this.particles.push({ x: w[0], y: w[1] - 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - 50, g: kind === 'dust' ? 40 : 120, life: 0, max: 0.6 + Math.random() * 0.6, c: colors[i % colors.length], s: kind === 'dust' ? 4 + Math.random() * 4 : 2 + Math.random() * 2.5, kind });
    }
  },
  smoke(wx, wy) {
    this.particles.push({ x: wx + (Math.random() - 0.5) * 4, y: wy, vx: 6 + Math.random() * 6, vy: -18 - Math.random() * 10, g: 0, life: 0, max: 2.2, c: '#ffffff', s: 4, kind: 'smoke' });
  },
  updateFx(dt) {
    for (const p of this.particles) { p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.kind === 'smoke') p.s += dt * 5; }
    this.particles = this.particles.filter(p => p.life < p.max);
    for (const f of this.floats) { f.life += dt; f.y -= 28 * dt; }
    this.floats = this.floats.filter(f => f.life < f.max);
    for (const c of this.clouds) c.x += c.v * dt;
    const half = MAP * TW / 2;
    this.clouds = this.clouds.map(c => c.x > half + 400 ? this.newCloud(false) : c);
  },

  /* ---------- main draw ---------- */
  frame(ts) {
    const dt = Math.min(0.12, (ts - (this.last || ts)) / 1000);   // up to 0.12 s: walkers keep their speed at a lower picture rate
    this.last = ts; this.t += dt;
    // adaptive quality: if frames are consistently slow, render at a lower resolution
    this.ema = this.ema === undefined ? dt : this.ema * 0.95 + dt * 0.05;
    this.qTimer = (this.qTimer || 0) + dt;
    if (this.qTimer > 3 && this.ema > 0.028 && (this.dprCap || 2) > 1) {
      this.dprCap = Math.max(1, (this.dprCap || Math.min(window.devicePixelRatio || 1, 2)) - 0.5);
      this.qTimer = 0; this.ema = 1 / 60;
      this.resize();
    }
    if (this.camTarget) {
      const k = Math.min(1, dt * 6);
      this.cam.x += (this.camTarget.x - this.cam.x) * k; this.cam.y += (this.camTarget.y - this.cam.y) * k;
      if (Math.hypot(this.camTarget.x - this.cam.x, this.camTarget.y - this.cam.y) < 1) this.camTarget = null;
    }
    if (Input && Input.inertia) Input.applyInertia(dt);
    this.updateCitizens(dt);
    World.update(dt);
    this.updateFx(dt);
    this.draw();
  },

  draw() {
    const ctx = this.ctx, z = this.cam.zoom, dpr = this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // water background
    const g = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    g.addColorStop(0, '#5cc3ec'); g.addColorStop(1, '#3a9fd8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (this.W / 2 - this.cam.x * z), dpr * (this.H / 2 - this.cam.y * z));
    ctx.imageSmoothingEnabled = true;

    const vw = this.W / z, vh = this.H / z;
    const view = { x0: this.cam.x - vw / 2 - 80, x1: this.cam.x + vw / 2 + 80, y0: this.cam.y - vh / 2 - 140, y1: this.cam.y + vh / 2 + 60 };
    this.view = view;

    World.drawSea(ctx);
    this.drawWaves(ctx, view);
    this.drawIsland(ctx);
    this.drawGround(ctx, view);
    if (this.ghost || (UI && (UI.mode === 'edit' || UI.mode === 'zone'))) this.drawGrid(ctx, view);
    this.drawFlat(ctx, view);
    this.drawObjects(ctx, view);
    this.drawGhost(ctx);
    World.drawLighting(ctx, view);
    this.drawExpansionSigns(ctx, view);
    this.drawParticles(ctx);
    World.drawBirds(ctx, view);
    this.drawClouds(ctx, view);
    World.drawRainAndRainbow(ctx);
    this.drawBubbles(ctx, view);
    this.drawFloats(ctx);
  },

  drawWaves(ctx, view) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const w of this.waves) {
      if (w.x < view.x0 || w.x > view.x1 || w.y < view.y0 || w.y > view.y1) continue;
      const a = (Math.sin(this.t * 1.2 + w.ph) + 1) / 2;
      ctx.globalAlpha = 0.15 + a * 0.5;
      const len = 10 * w.s, off = Math.sin(this.t * 0.8 + w.ph) * 4;
      ctx.beginPath(); ctx.moveTo(w.x - len + off, w.y); ctx.quadraticCurveTo(w.x + off, w.y - 4 * w.s, w.x + len + off, w.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  },

  drawIsland(ctx) {
    const P = (a, b, z = 0) => { const w = this.tileToWorld(a, b); return [w[0], w[1] - z]; };
    const e = 0.9;
    // foam ring
    const foam = 0.35 + Math.sin(this.t * 1.5) * 0.12;
    const poly = (pts, fill) => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    poly([P(-e - foam, -e - foam), P(MAP + e + foam, -e - foam), P(MAP + e + foam, MAP + e + foam), P(-e - foam, MAP + e + foam)], 'rgba(255,255,255,0.35)');
    // sand sides
    const D = 16;
    poly([P(-e, MAP + e), P(MAP + e, MAP + e), P(MAP + e, MAP + e, -D), P(-e, MAP + e, -D)], '#c9a66b');
    poly([P(MAP + e, -e), P(MAP + e, MAP + e), P(MAP + e, MAP + e, -D), P(MAP + e, -e, -D)], '#b48f55');
    poly([P(-e, -e), P(MAP + e, -e), P(MAP + e, MAP + e), P(-e, MAP + e)], '#f1d79b');
    // wet sand line
    ctx.strokeStyle = 'rgba(200,160,100,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(...P(-e + 0.25, -e + 0.25)); ctx.lineTo(...P(MAP + e - 0.25, -e + 0.25)); ctx.lineTo(...P(MAP + e - 0.25, MAP + e - 0.25)); ctx.lineTo(...P(-e + 0.25, MAP + e - 0.25)); ctx.closePath(); ctx.stroke();
    // grass edge depth
    poly([P(0, MAP), P(MAP, MAP), P(MAP, MAP, -6), P(0, MAP, -6)], '#6a9c3f');
    poly([P(MAP, 0), P(MAP, MAP), P(MAP, MAP, -6), P(MAP, 0, -6)], '#5c8a35');
  },

  drawGround(ctx, view) {
    const S = 1.5;
    for (let cy = 0; cy < CHUNKS; cy++) for (let cx = 0; cx < CHUNKS; cx++) {
      const w = this.tileToWorld(cx * CHUNK, cy * CHUNK);
      const x = w[0] - CHUNK * TW / 2, y = w[1];
      if (x > view.x1 || x + CHUNK * TW < view.x0 || y > view.y1 || y + CHUNK * TH < view.y0) continue;
      const tex = Game.chunkUnlocked(cx, cy) ? this.grassTex : this.lockedTex;
      ctx.drawImage(tex, x, y, tex.width / S, tex.height / S);
    }
  },

  drawGrid(ctx, view) {
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1 / this.cam.zoom;
    ctx.beginPath();
    for (let i = 0; i <= MAP; i++) {
      let a = this.tileToWorld(i, 0), b = this.tileToWorld(i, MAP);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      a = this.tileToWorld(0, i); b = this.tileToWorld(MAP, i);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    ctx.stroke();
  },

  inView(wx, wy, view, padX = 120, padY = 160) {
    return wx > view.x0 - padX && wx < view.x1 + padX && wy > view.y0 - 20 && wy < view.y1 + padY;
  },

  drawSprite(ctx, spr, gx, gy, alpha = 1) {
    const w = this.tileToWorld(gx, gy);
    if (alpha !== 1) ctx.globalAlpha = alpha;
    // use a half-resolution copy when zoomed out (less filtering work)
    let img = spr.canvas;
    if (this.cam.zoom * this.dpr < 0.8) {   // only when zoomed far out: closer up it looked blurry
      if (!spr.half) {
        const h = document.createElement('canvas');
        h.width = Math.max(1, Math.ceil(spr.canvas.width / 2)); h.height = Math.max(1, Math.ceil(spr.canvas.height / 2));
        h.getContext('2d').drawImage(spr.canvas, 0, 0, h.width, h.height);
        spr.half = h;
      }
      img = spr.half;
    }
    ctx.drawImage(img, w[0] - spr.ox, w[1] - spr.oy, spr.w, spr.h);
    if (alpha !== 1) ctx.globalAlpha = 1;
  },

  drawZones(ctx, view) {
    const z = Game.s.zones;
    if (!z) return;
    const strong = UI.mode === 'zone';
    ctx.fillStyle = strong ? 'rgba(90,200,255,0.38)' : 'rgba(90,200,255,0.16)';
    ctx.strokeStyle = strong ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    for (const k in z) {
      const gx = k % MAP, gy = Math.floor(k / MAP);
      const w = this.tileToWorld(gx + 0.5, gy + 0.5);
      if (!this.inView(w[0], w[1], view)) continue;
      const o = Game.at(gx, gy);
      if (o && !strong) continue;
      const P = (a, b) => this.tileToWorld(a, b);
      ctx.beginPath(); ctx.moveTo(...P(gx + 0.06, gy + 0.06)); ctx.lineTo(...P(gx + 0.94, gy + 0.06)); ctx.lineTo(...P(gx + 0.94, gy + 0.94)); ctx.lineTo(...P(gx + 0.06, gy + 0.94)); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  },
  drawFlat(ctx, view) {
    this.drawZones(ctx, view);
    for (const b of Game.s.buildings) {
      if (b === (this.ghost && this.ghost.moving)) continue;
      if (b.type !== 'road' && b.type !== 'path' && b.type !== 'field') continue;
      const w = this.tileToWorld(b.gx, b.gy);
      if (!this.inView(w[0], w[1], view)) continue;
      this.drawSprite(ctx, Sprites.building(b.type), b.gx, b.gy);
    }
  },

  drawObjects(ctx, view) {
    const list = [];
    const mv = this.ghost && this.ghost.moving;
    for (const b of Game.s.buildings) {
      if (b === mv || b.type === 'road' || b.type === 'path') continue;
      const d = BUILDINGS[b.type];
      const w = this.tileToWorld(b.gx + d.w / 2, b.gy + d.h / 2);
      if (!this.inView(w[0], w[1], view, 140, 200)) continue;
      list.push({ k: b.gx + d.w / 2 + b.gy + d.h / 2, b });
    }
    for (const o of Game.s.obstacles) {
      const w = this.tileToWorld(o.gx + 0.5, o.gy + 0.5);
      if (!this.inView(w[0], w[1], view)) continue;
      list.push({ k: o.gx + o.gy + 1, o });
    }
    // forest on locked land
    for (let cy = 0; cy < CHUNKS; cy++) for (let cx = 0; cx < CHUNKS; cx++) {
      if (Game.chunkUnlocked(cx, cy)) continue;
      const cw = this.tileToWorld(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2);
      if (!this.inView(cw[0], cw[1], view, CHUNK * TW / 2 + 60, CHUNK * TH / 2 + 100)) continue;
      for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
        const gx = cx * CHUNK + x, gy = cy * CHUNK + y;
        const h = hash2(gx, gy, 3);
        if (h > 0.29) continue;
        const w = this.tileToWorld(gx + 0.5, gy + 0.5);
        if (!this.inView(w[0], w[1], view)) continue;
        list.push({ k: gx + gy + 1, f: Math.floor(h * 100) % 6, gx, gy });
      }
    }
    if (this.cam.zoom > 0.45) for (const c of this.citizens) {
      const w = this.tileToWorld(c.x, c.y);
      if (!this.inView(w[0], w[1], view)) continue;
      list.push({ k: c.x + c.y + 0.2, c });
    }
    World.addDrawables(list, view);
    list.sort((a, b) => a.k - b.k);
    this.drawList = list;
    // layer 'base': only what stands still (see power.js); 'moving' things are drawn on top each frame
    const layer = this.layer;
    for (const it of list) {
      if (layer === 'base' && (it.c || (it.fn && !it.st))) continue;
      if (it.b) this.drawBuilding(ctx, it.b);
      else if (it.o) this.drawSprite(ctx, Sprites.obstacle(it.o.type), it.o.gx, it.o.gy);
      else if (it.c) this.drawCitizen(ctx, it.c);
      else if (it.fn) it.fn(ctx);
      else this.drawSprite(ctx, Sprites.forestTree(it.f), it.gx, it.gy);
    }
  },

  drawBuilding(ctx, b) {
    const d = BUILDINGS[b.type];
    if (b.type === 'field') { this.drawCrop(ctx, b); return; }
    if (b.cons !== undefined) { this.drawConstruction(ctx, b); return; }
    const spr = Sprites.forB(b);
    this.drawSprite(ctx, spr, b.gx, b.gy);
    if (b.type === 'townhall' && Game.s.th.upEnd) this.drawScaffold(ctx, b, Game.thUpgradeState() === 'ready');
    if (d.animal) this.drawPen(ctx, b);
    if (b.type === 'windmill') this.drawWindmillBlades(ctx, b);
    if (b.type === 'fountain') this.drawFountainWater(ctx, b);
    if (b.type === 'pond') this.drawDuck(ctx, b);
    if (b.type === 'lamp') this.drawLampGlow(ctx, b);
    if (d.cat === 'factory' && b.queue.length && Math.random() < 0.08) {
      const w = this.tileToWorld(b.gx + 0.75, b.gy + 0.75);
      this.smoke(w[0], w[1] - (b.type === 'mine' ? 20 : 78));
    }
    if (d.biz && b.stock && b.stock.length && Math.random() < 0.012 && this.cam.zoom > 0.6) {
      // happy customers: little coin sparkles at the door
      const w = this.tileToWorld(b.gx + d.w / 2, b.gy + d.h);
      this.particles.push({ x: w[0], y: w[1] - 14, vx: 0, vy: -16, g: 0, life: 0, max: 1, c: '#ffd23f', s: 2.2, kind: 'spark' });
    }
    if (this.selected === b) this.drawFootprint(ctx, b.gx, b.gy, d.w, d.h, 'rgba(255,230,80,0.9)', true);
  },

  drawFootprint(ctx, gx, gy, w, h, color, outline) {
    const P = (a, b) => this.tileToWorld(a, b);
    ctx.beginPath(); ctx.moveTo(...P(gx, gy)); ctx.lineTo(...P(gx + w, gy)); ctx.lineTo(...P(gx + w, gy + h)); ctx.lineTo(...P(gx, gy + h)); ctx.closePath();
    if (outline) { ctx.strokeStyle = color; ctx.lineWidth = 3 / this.cam.zoom + 1; ctx.setLineDash([6, 4]); ctx.lineDashOffset = -this.t * 20; ctx.stroke(); ctx.setLineDash([]); }
    else { ctx.fillStyle = color; ctx.fill(); }
  },

  drawCrop(ctx, b) {
    if (!b.crop) return;
    const st = Game.fieldState(b);
    const c = CROPS[b.crop];
    const p = st === 'ready' ? 1 : Math.max(0, Math.min(1, 1 - (b.end - Date.now()) / (c.time * 1000)));
    const spots = [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7], [0.5, 0.5]];
    for (let i = 0; i < spots.length; i++) {
      const [ox, oy] = spots[i];
      const w = this.tileToWorld(b.gx + ox, b.gy + oy);
      if (p < 0.35) {
        const img = Sprites.emoji('🌱', 24);
        const s = 8 + p * 20;
        ctx.drawImage(img, w[0] - s / 2, w[1] - s * 0.95, s, s);
      } else {
        const img = Sprites.emoji(ITEMS[b.crop].icon, 40);
        const s = (st === 'ready' ? 20 : 10 + p * 9) * (i === 4 ? 1.1 : 1);
        const sway = st === 'ready' ? Math.sin(this.t * 2.5 + b.gx + b.gy + i) * 0.08 : 0;
        ctx.save(); ctx.translate(w[0], w[1]); ctx.rotate(sway);
        ctx.drawImage(img, -s / 2, -s * 0.95, s, s);
        ctx.restore();
      }
    }
    if (st === 'ready' && Math.random() < 0.01) {
      const w = this.tileToWorld(b.gx + Math.random(), b.gy + Math.random());
      this.particles.push({ x: w[0], y: w[1] - 14, vx: 0, vy: -12, g: 0, life: 0, max: 0.8, c: '#fff9c4', s: 2, kind: 'spark' });
    }
  },

  drawPen(ctx, b) {
    const d = BUILDINGS[b.type];
    const A = ANIMALS[d.animal];
    const img = Sprites.emoji(A.icon, 48);
    b.animals.forEach((a, i) => {
      const st = Game.animalState(a);
      const ph = b.id * 1.7 + i * 2.1;
      const mx = st === 'producing' ? Math.sin(this.t * 0.4 + ph) * 0.35 : Math.sin(this.t * 0.15 + ph) * 0.15;
      const my = st === 'producing' ? Math.cos(this.t * 0.33 + ph) * 0.25 : 0;
      const gx = b.gx + 1.2 + (i % 2) * 0.9 + mx, gy = b.gy + 1.4 + i * 0.5 + my;
      const w = this.tileToWorld(gx, gy);
      const s = { chicken: 20, bee: 14, pig: 26 }[d.animal] || 30;
      const hop = st === 'producing' ? Math.abs(Math.sin(this.t * 3 + ph)) * 1.5 : 0;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(w[0], w[1], s * 0.35, s * 0.15, 0, 0, 7); ctx.fill();
      const flip = Math.cos(this.t * 0.4 + ph) > 0;
      ctx.save(); ctx.translate(w[0], w[1] - hop);
      if (flip) ctx.scale(-1, 1);
      if (st === 'hungry') ctx.globalAlpha = 0.85;
      ctx.drawImage(img, -s / 2, -s * 0.9, s, s);
      ctx.restore(); ctx.globalAlpha = 1;
    });
    // front fence
    const fs = Sprites.make('pf:' + b.type, d.w, d.h, 30, c => Sprites.art._fence.call(Sprites, c, d.w, d.h, false));
    this.drawSprite(ctx, fs, b.gx, b.gy);
  },

  drawConstruction(ctx, b) {
    const d = BUILDINGS[b.type];
    const st = Game.consState(b);
    const spr = Sprites.building(b.type);
    const total = (d.build || 1) * 1000;
    const p = st === 'ready' ? 1 : Math.max(0, 1 - (b.cons - Date.now()) / total);
    this.drawSprite(ctx, spr, b.gx, b.gy, 0.25 + p * 0.5);
    // scaffolding
    const P = (a, c, z = 0) => { const w = this.tileToWorld(b.gx + a, b.gy + c); return [w[0], w[1] - z]; };
    ctx.strokeStyle = '#c98b3c'; ctx.lineWidth = 2;
    const H = 46;
    for (const [a, c] of [[0.2, d.h - 0.2], [d.w - 0.2, d.h - 0.2], [d.w - 0.2, 0.2]]) {
      const p0 = P(a, c), p1 = P(a, c, H);
      ctx.beginPath(); ctx.moveTo(...p0); ctx.lineTo(...p1); ctx.stroke();
    }
    for (const z of [14, 30, H]) {
      ctx.beginPath(); ctx.moveTo(...P(0.2, d.h - 0.2, z)); ctx.lineTo(...P(d.w - 0.2, d.h - 0.2, z)); ctx.lineTo(...P(d.w - 0.2, 0.2, z)); ctx.stroke();
    }
    // stripes barrier
    const sign = Sprites.emoji('🚧', 40);
    const sp = P(d.w / 2, d.h, 0);
    ctx.drawImage(sign, sp[0] - 11, sp[1] - 20, 22, 22);
    if (st === 'building' && Math.random() < 0.06) this.burst(b.gx + Math.random() * d.w, b.gy + Math.random() * d.h, 'dust', 2);
  },

  drawWindmillBlades(ctx, b) {
    const w = this.tileToWorld(b.gx + 1, b.gy + 1);
    const cx = w[0] + 2, cy = w[1] - 66;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(this.t * 0.9);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#7a5537'; ctx.fillRect(-1.5, 0, 3, 40);
      ctx.fillStyle = 'rgba(255,250,235,0.95)'; ctx.fillRect(2, 8, 10, 30);
      ctx.strokeStyle = 'rgba(120,85,55,.6)'; ctx.lineWidth = 0.8; ctx.strokeRect(2, 8, 10, 30);
    }
    ctx.restore();
    ctx.fillStyle = '#5a3d27'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.fill();
  },
  drawFountainWater(ctx, b) {
    const w = this.tileToWorld(b.gx + 1, b.gy + 1);
    const x = w[0], y = w[1] - 36;
    ctx.strokeStyle = 'rgba(190,235,255,0.85)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + this.t * 0.6;
      const dx = Math.cos(a) * 20, dy = Math.sin(a) * 9;
      const h = 14 + Math.sin(this.t * 4 + i) * 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dx * 0.5, y - h, x + dx, y + 26 + dy); ctx.stroke();
    }
    if (Math.random() < 0.3) this.particles.push({ x: x + (Math.random() - 0.5) * 30, y: y + 26, vx: 0, vy: -20, g: 60, life: 0, max: 0.5, c: '#d6f3ff', s: 1.6, kind: 'spark' });
  },
  drawDuck(ctx, b) {
    const w = this.tileToWorld(b.gx + 1, b.gy + 1);
    const img = Sprites.emoji('🦆', 32);
    const x = w[0] + Math.cos(this.t * 0.3 + b.id) * 24, y = w[1] + Math.sin(this.t * 0.3 + b.id) * 9;
    ctx.save(); ctx.translate(x, y); if (Math.sin(this.t * 0.3 + b.id) < 0) ctx.scale(-1, 1);
    ctx.drawImage(img, -9, -16, 18, 18); ctx.restore();
  },
  drawLampGlow(ctx, b) {
    const w = this.tileToWorld(b.gx + 0.5, b.gy + 0.5);
    const g = ctx.createRadialGradient(w[0], w[1] - 48, 1, w[0], w[1] - 48, 18);
    g.addColorStop(0, 'rgba(255,240,170,0.55)'); g.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w[0], w[1] - 48, 18, 0, 7); ctx.fill();
  },

  drawGhost(ctx) {
    const g = this.ghost; if (!g) return;
    const d = BUILDINGS[g.type];
    const ok = Game.canPlace(g.type, g.gx, g.gy, g.moving);
    g.ok = ok;
    this.drawFootprint(ctx, g.gx, g.gy, d.w, d.h, ok ? 'rgba(80,230,120,0.45)' : 'rgba(255,70,70,0.45)');
    const bob = Math.sin(this.t * 4) * 2;
    ctx.save(); ctx.translate(0, -6 + bob);
    this.drawSprite(ctx, g.moving ? Sprites.forB(g.moving) : Sprites.building(g.type), g.gx, g.gy, 0.85);
    ctx.restore();
    // arrows hint
    const c = this.tileToWorld(g.gx + d.w / 2, g.gy + d.h / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const r = (d.w + d.h) * TW / 4 + 12;
    for (const [dx, dy, rot] of [[r, 0, 0], [-r, 0, Math.PI], [0, r / 2, Math.PI / 2], [0, -r / 2 - 30, -Math.PI / 2]]) {
      ctx.save(); ctx.translate(c[0] + dx, c[1] + dy); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -7); ctx.lineTo(-4, 7); ctx.closePath();
      ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    }
  },

  drawExpansionSigns(ctx, view) {
    const cost = Game.expandCost();
    for (let cy = 0; cy < CHUNKS; cy++) for (let cx = 0; cx < CHUNKS; cx++) {
      if (!Game.chunkBuyable(cx, cy)) continue;
      const w = this.tileToWorld(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2);
      if (!this.inView(w[0], w[1], view)) continue;
      const s = Math.max(1, 0.9 / this.cam.zoom);
      ctx.save(); ctx.translate(w[0], w[1]); ctx.scale(s, s);
      ctx.fillStyle = '#7a4e2d'; ctx.fillRect(-2.5, -18, 5, 26);
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(0, 8, 10, 4, 0, 0, 7); ctx.fill();
      this.roundRect(ctx, -34, -50, 68, 34, 8, '#f6e2b3', '#a8743f');
      ctx.font = '600 11px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const locked = Game.s.level < cost.level;
      ctx.fillStyle = '#6b4226';
      ctx.fillText(locked ? `🔒 Lv ${cost.level}` : '🔓 Expand', 0, -40);
      ctx.fillStyle = '#b8860b';
      ctx.fillText(`● ${fmt(cost.coins)}`, 0, -26);
      ctx.restore();
    }
  },
  roundRect(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  },

  /* status bubbles over buildings */
  bubbles: [],
  bubbleStatus(b) {
    const d = BUILDINGS[b.type];
    let icon = null, ring = null, dim = false;
    if (b.cons !== undefined) {
      if (Game.consState(b) === 'ready') icon = '🔨';
      else ring = 1 - (b.cons - Date.now()) / ((d.build || 1) * 1000);
    } else if (b.type === 'townhall') {
      const st = Game.thUpgradeState();
      if (st === 'ready') icon = '🔨';
      else if (Game.s.th.treasury >= Math.max(25, Game.thInfo().treasury * 0.25)) icon = '💰';
      else if (st === 'building') ring = 1 - (Game.s.th.upEnd - Date.now()) / (TOWNHALL[Game.s.th.lv].build * 1000);
    } else if (d.cat === 'factory') {
      if (b.done.length) icon = ITEMS[RECIPES[b.type][b.done[0]].out].icon;
      else if (b.queue.length) { const r = RECIPES[b.type][b.queue[0].r]; ring = 1 - (b.queue[0].end - Date.now()) / (r.time * 1000 * Game.factoryMult()); }
    } else if (d.animal) {
      const sts = b.animals.map(a => Game.animalState(a));
      if (sts.includes('ready')) icon = ITEMS[ANIMALS[d.animal].product].icon;
      else if (sts.includes('hungry')) { icon = ITEMS[ANIMALS[d.animal].feed].icon; dim = true; }
    } else if (d.biz) {
      if (b.reg >= Math.max(15, d.biz.cap * 0.15)) icon = '💰';
      else if (!d.biz.tourism && !(b.stock && b.stock.length) && (b.reg || 0) < 1) { icon = '📦'; dim = true; }
    } else if (d.cat === 'house' && Game.rentReady(b) && (!Life.ready || (b.rentPool || 0) >= 15)) icon = '💰';
    else if (d.cat === 'house' && b.forSale && Life.ready && !Life.residentsOf(b).length) { icon = '🏷️'; dim = true; }
    return { icon, ring, dim };
  },
  bubbleBg() {
    if (this._bubbleBg) return this._bubbleBg;
    const c = document.createElement('canvas'); c.width = 96; c.height = 104;
    const x = c.getContext('2d'); x.scale(2, 2);
    x.translate(24, 26);
    x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 6; x.shadowOffsetY = 2;
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(0, -4, 17, 0, 7); x.fill();
    x.beginPath(); x.moveTo(-6, 10); x.lineTo(0, 19); x.lineTo(6, 10); x.fill();
    return (this._bubbleBg = c);
  },
  drawBubbles(ctx, view) {
    this.bubbles = [];
    const s = Math.max(0.8, Math.min(1.6, 1 / Math.sqrt(this.cam.zoom)));
    const bg = this.bubbleBg();
    for (const b of Game.s.buildings) {
      if (b.type === 'field' || b.type === 'road' || b.type === 'path') continue;
      const d = BUILDINGS[b.type];
      if (!d.biz && !d.animal && d.cat !== 'factory' && d.cat !== 'house' && b.cons === undefined && b.type !== 'townhall') continue;
      const { icon, ring, dim } = this.bubbleStatus(b);
      if (!icon && ring === null) continue;
      const spr = b.cons !== undefined ? Sprites.building(b.type) : Sprites.forB(b);
      const w = this.tileToWorld(b.gx, b.gy);
      const c = this.tileToWorld(b.gx + d.w / 2, b.gy + d.h / 2);
      const x = c[0], y = Math.min(w[1] - spr.oy + 6, c[1] - 30) - 14;
      if (!this.inView(x, y, view)) continue;
      const bob = icon ? Math.sin(this.t * 3 + b.id) * 3 : 0;
      ctx.save(); ctx.translate(x, y + bob); ctx.scale(s, s);
      if (icon) {
        if (dim) ctx.globalAlpha = 0.85;
        ctx.drawImage(bg, -24, -26, 48, 52);
        ctx.drawImage(Sprites.emoji(icon, 40), -14, -18, 28, 28);
        ctx.globalAlpha = 1;
        this.bubbles.push({ b, x, y: y - 4 * s, r: 22 * s });
      } else {
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
        ctx.strokeStyle = '#7CFC6A'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, Math.min(1, ring))); ctx.stroke();
      }
      ctx.restore();
    }
  },

  drawScaffold(ctx, b, ready) {
    const P = (a, c, z = 0) => { const w = this.tileToWorld(b.gx + a, b.gy + c); return [w[0], w[1] - z]; };
    ctx.strokeStyle = '#c98b3c'; ctx.lineWidth = 2;
    const H = 70;
    for (const [a, c] of [[0.15, 2.85], [2.85, 2.85], [2.85, 0.15]]) { ctx.beginPath(); ctx.moveTo(...P(a, c)); ctx.lineTo(...P(a, c, H)); ctx.stroke(); }
    for (const z of [20, 45, H]) { ctx.beginPath(); ctx.moveTo(...P(0.15, 2.85, z)); ctx.lineTo(...P(2.85, 2.85, z)); ctx.lineTo(...P(2.85, 0.15, z)); ctx.stroke(); }
    // crane
    const base = P(2.9, 0.4);
    ctx.strokeStyle = '#f2b705'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(base[0], base[1] - 120); ctx.lineTo(base[0] - 70, base[1] - 112); ctx.stroke();
    const sw = Math.sin(this.t) * 6;
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(base[0] - 55, base[1] - 113); ctx.lineTo(base[0] - 55 + sw, base[1] - 80); ctx.stroke();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(base[0] - 60 + sw, base[1] - 80, 10, 6);
    if (!ready && Math.random() < 0.05) this.burst(b.gx + Math.random() * 3, b.gy + Math.random() * 3, 'dust', 2);
  },

  drawParticles(ctx) {
    for (const p of this.particles) {
      const a = 1 - p.life / p.max;
      ctx.globalAlpha = p.kind === 'smoke' ? a * 0.6 : a;
      ctx.fillStyle = p.c;
      if (p.kind === 'confetti') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 8); ctx.fillRect(-p.s, -p.s / 2, p.s * 2, p.s); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  },

  drawClouds(ctx, view) {
    const a = Math.max(0, Math.min(0.5, (0.72 - this.cam.zoom) * 1.6));
    if (a <= 0.02) return;
    for (const c of this.clouds) {
      if (c.x < view.x0 - 300 || c.x > view.x1 + 300 || c.y < view.y0 - 200 || c.y > view.y1 + 200) continue;
      // shadow
      ctx.fillStyle = `rgba(20,60,30,${a * 0.12})`;
      for (const [dx, dy, r] of c.blobs) { ctx.beginPath(); ctx.ellipse(c.x + dx * c.s + 60, c.y + dy * c.s + 120, r * c.s, r * c.s * 0.5, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      for (const [dx, dy, r] of c.blobs) { ctx.beginPath(); ctx.arc(c.x + dx * c.s, c.y + dy * c.s, r * c.s, 0, 7); ctx.fill(); }
    }
  },

  drawFloats(ctx) {
    const s = 1 / this.cam.zoom;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of this.floats) {
      const a = Math.min(1, (f.max - f.life) * 2.5);
      const pop = Math.min(1, f.life * 6);
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(s * (0.6 + 0.4 * pop), s * (0.6 + 0.4 * pop));
      ctx.globalAlpha = a;
      ctx.font = '700 20px Fredoka, sans-serif';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(60,40,20,0.85)'; ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  },

  /* ---------- hit testing ---------- */
  pick(sx, sy) {
    // bubbles first
    const wp = this.screenToWorld(sx, sy);
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const bb = this.bubbles[i];
      if (Math.hypot(wp[0] - bb.x, wp[1] - bb.y) < bb.r + 4) return { obj: bb.b, bubble: true };
    }
    // sprites front-most first (pixel accurate)
    for (let i = this.drawList.length - 1; i >= 0; i--) {
      const it = this.drawList[i];
      const o = it.b || it.o;
      if (!o) continue;
      if (it.b && it.b.type === 'field') {
        const t = this.worldToTile(wp[0], wp[1]);
        if (Math.floor(t[0]) === o.gx && Math.floor(t[1]) === o.gy) return { obj: o };
        continue;
      }
      const spr = it.b ? Sprites.forB(o) : Sprites.obstacle(o.type);
      const w = this.tileToWorld(o.gx, o.gy);
      const lx = wp[0] - (w[0] - spr.ox), ly = wp[1] - (w[1] - spr.oy);
      if (lx < 0 || ly < 0 || lx >= spr.w || ly >= spr.h) continue;
      if (!spr.ctx2) spr.ctx2 = spr.canvas.getContext('2d', { willReadFrequently: true });
      const px = spr.ctx2.getImageData(Math.floor(lx * SPR_SCALE), Math.floor(ly * SPR_SCALE), 1, 1).data;
      if (px[3] > 40) return { obj: o };
    }
    const t = this.worldToTile(wp[0], wp[1]);
    const gx = Math.floor(t[0]), gy = Math.floor(t[1]);
    const o = Game.at(gx, gy);
    return { obj: o, gx, gy, tx: t[0], ty: t[1] };
  },
};

function fmt(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'K';
  return String(Math.floor(n));
}
function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return sec + 's';
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return m + 'm' + (s ? ' ' + s + 's' : '');
  const h = Math.floor(m / 60);
  return h + 'h ' + (m % 60) + 'm';
}
