/* MRB World — upgraded art: gradient-shaded walls, Town Hall stages and the
   art for every expansion building. Extends Sprites. */
'use strict';

Object.assign(Sprites, {
  /* upgraded box: walls lit with vertical gradients, ambient occlusion at the
     base and a soft highlight on the top edges */
  box(ctx, x0, y0, x1, y1, z0, z1, col, opts = {}) {
    const P = this.P.bind(this);
    const line = opts.line === undefined ? 'rgba(60,40,30,0.32)' : opts.line;
    const vgrad = (xa, ya, top, bottom) => {
      const a = P(xa, ya, z1), b = P(xa, ya, z0);
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, top); g.addColorStop(1, bottom);
      return g;
    };
    const left = opts.left || vgrad((x0 + x1) / 2, y1, this.shade(col, 0.18), this.shade(col, -0.05));
    const right = opts.right || vgrad(x1, (y0 + y1) / 2, this.shade(col, -0.06), this.shade(col, -0.28));
    const top = opts.top || this.shade(col, 0.28);
    this.poly(ctx, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], left, line);
    this.poly(ctx, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], right, line);
    if (z1 - z0 > 10 && !opts.noAO) {
      const ao = Math.min(6, (z1 - z0) * 0.25);
      this.poly(ctx, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z0 + ao), P(x0, y1, z0 + ao)], 'rgba(40,25,10,0.13)');
      this.poly(ctx, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z0 + ao), P(x1, y0, z0 + ao)], 'rgba(40,25,10,0.16)');
    }
    if (!opts.noTop) {
      this.poly(ctx, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top, line);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
      const a = P(x0, y1, z1), b = P(x1, y1, z1), c = P(x1, y0, z1);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
    }
  },

  building(type, lv) {
    const d = BUILDINGS[type];
    const fn = this.art[type] || this.art._generic;
    const key = 'b:' + type + (lv ? ':' + lv : '');
    return this.make(key, d.w, d.h, 240, ctx => fn.call(this, ctx, d.w, d.h, type, lv));
  },
  forB(b) {
    if (b.type === 'townhall') return this.building('townhall', (Game.s && Game.s.th) ? Game.s.th.lv : 1);
    return this.building(b.type);
  },
  forget(type) {
    for (const k in this.cache) if (k.indexOf('b:' + type) === 0) delete this.cache[k];
    if ((typeof UI !== 'undefined') && UI.thumbs) delete UI.thumbs[type];
  },

  /* ---- shape helpers ---- */
  hip(ctx, x0, y0, x1, y1, z, rh, col, o = 0.1) {
    const P = this.P.bind(this);
    x0 -= o; y0 -= o; x1 += o; y1 += o;
    const inset = Math.min(x1 - x0, y1 - y0) * 0.32;
    const a = P(x0 + inset, y0 + inset, z + rh), b = P(x1 - inset, y0 + inset, z + rh), c = P(x1 - inset, y1 - inset, z + rh), d = P(x0 + inset, y1 - inset, z + rh);
    const line = 'rgba(50,30,20,0.35)';
    this.poly(ctx, [P(x0, y0, z), P(x1, y0, z), b, a], this.shade(col, -0.25), line);
    this.poly(ctx, [P(x0, y0, z), P(x0, y1, z), d, a], this.shade(col, -0.15), line);
    this.poly(ctx, [P(x1, y0, z), P(x1, y1, z), c, b], this.shade(col, -0.1), line);
    this.poly(ctx, [P(x0, y1, z), P(x1, y1, z), c, d], this.shade(col, 0.12), line);
    this.poly(ctx, [a, b, c, d], this.shade(col, 0.2), line);
  },
  pyramid(ctx, x0, y0, x1, y1, z, h, col) {
    const P = this.P.bind(this);
    const t = P((x0 + x1) / 2, (y0 + y1) / 2, z + h);
    this.poly(ctx, [P(x0, y1, z), P(x1, y1, z), t], this.shade(col, 0.1), 'rgba(0,0,0,.25)');
    this.poly(ctx, [P(x1, y0, z), P(x1, y1, z), t], this.shade(col, -0.15), 'rgba(0,0,0,.25)');
  },
  cylinder(ctx, cx, cy, rx, h, col) {
    const ry = rx / 2;
    const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
    g.addColorStop(0, this.shade(col, 0.1)); g.addColorStop(0.35, this.shade(col, 0.3)); g.addColorStop(1, this.shade(col, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx - rx, cy - h); ctx.lineTo(cx - rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true); ctx.lineTo(cx + rx, cy - h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = this.shade(col, 0.2); ctx.beginPath(); ctx.ellipse(cx, cy - h, rx, ry, 0, 0, 7); ctx.fill(); ctx.stroke();
  },
  dome(ctx, cx, cy, rx, col, gold) {
    const ry = rx / 2;
    const g = ctx.createRadialGradient(cx - rx * 0.35, cy - rx * 0.7, 2, cx, cy - rx * 0.3, rx * 1.2);
    g.addColorStop(0, gold ? '#fff4b8' : this.shade(col, 0.5)); g.addColorStop(0.5, col); g.addColorStop(1, this.shade(col, -0.35));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * 0.95, 0, Math.PI, 0); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(i) * rx / 3 + 0.1, rx * 0.95, 0, Math.PI, 0); ctx.stroke(); }
  },
  flag(ctx, x, y, z, h, col, w = 14) {
    const p = this.P(x, y, z);
    ctx.strokeStyle = '#666'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - h); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p[0], p[1] - h); ctx.quadraticCurveTo(p[0] + w * 0.5, p[1] - h - 3, p[0] + w, p[1] - h + 2); ctx.lineTo(p[0] + w, p[1] - h + 10); ctx.quadraticCurveTo(p[0] + w * 0.5, p[1] - h + 6, p[0], p[1] - h + 9); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(p[0], p[1] - h - 1, 1.8, 0, 7); ctx.fill();
  },
  columnsY(ctx, y, xa, xb, n, h, col = '#ffffff') {
    for (let i = 0; i < n; i++) {
      const x = xa + (xb - xa) * (i + 0.5) / n;
      this.box(ctx, x - 0.05, y, x + 0.05, y + 0.1, 0, h, col, { noAO: true });
    }
  },
  pedimentY(ctx, y, xa, xb, z, h, col) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(xa, y, z), P(xb, y, z), P((xa + xb) / 2, y, z + h)], col, 'rgba(0,0,0,.25)');
    this.poly(ctx, [P(xa + 0.12, y, z + 2), P(xb - 0.12, y, z + 2), P((xa + xb) / 2, y, z + h - 3)], this.shade(col, -0.08));
  },
  steps(ctx, xa, xb, y, n, col = '#e2dccf') {
    for (let i = 0; i < n; i++) this.box(ctx, xa + i * 0.04, y + (n - 1 - i) * 0.08, xb - i * 0.04, y + (n - i) * 0.08, 0, (i + 1) * 2, col, { noAO: true, line: 'rgba(0,0,0,.15)' });
  },
  planter(ctx, x, y, col = '#4fae3b') {
    const p = this.P(x, y, 0);
    ctx.fillStyle = '#9b6a43'; ctx.fillRect(p[0] - 5, p[1] - 5, 10, 5);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p[0], p[1] - 9, 6, 0, 7); ctx.fill();
  },
  umbrellaTable(ctx, x, y, c1, c2) {
    const p = this.P(x, y, 0);
    ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 9, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 7, 6, 3, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#777'; ctx.fillRect(p[0] - 0.7, p[1] - 22, 1.4, 22);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? c1 : c2;
      ctx.beginPath(); ctx.moveTo(p[0], p[1] - 26);
      ctx.ellipse(p[0], p[1] - 19, 13, 5, 0, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6);
      ctx.closePath(); ctx.fill();
    }
  },
  logLines(ctx, x0, y0, x1, y1, z1) {
    const P = this.P.bind(this);
    ctx.strokeStyle = 'rgba(60,30,10,0.35)'; ctx.lineWidth = 1;
    for (let z = 4; z < z1; z += 4.5) {
      let a = P(x0, y1, z), b = P(x1, y1, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      a = P(x1, y0, z); b = P(x1, y1, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
  },
  glassGridX(ctx, x, ya, yb, za, zb, step = 11) {
    const P = this.P.bind(this);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    for (let z = za + step; z < zb; z += step) { const a = P(x, ya, z), b = P(x, yb, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  },
  glassGridY(ctx, y, xa, xb, za, zb, step = 11) {
    const P = this.P.bind(this);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    for (let z = za + step; z < zb; z += step) { const a = P(xa, y, z), b = P(xb, y, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  },
});

Object.assign(Sprites.art, {
  /* ================= Town Hall: 5 stages ================= */
  townhall(ctx, w, h, type, lv = 1) {
    this.shadow(ctx, w, h);
    const P = this.P.bind(this);
    const pad = ['#d8cfbb', '#ddd6c6', '#e4ded2', '#e8e3da', '#efe9de'][lv - 1];
    this.pad(ctx, w, h, pad);
    // paving pattern
    ctx.strokeStyle = 'rgba(120,100,70,0.15)'; ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const a = P(i / 2, 0.05), b = P(i / 2, 2.95); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (lv === 1) {
      const wall = '#f6e7c8';
      this.box(ctx, 0.45, 0.55, 2.55, 2.45, 0, 30, wall);
      this.doorY(ctx, 2.45, 1.5, 0.45, 20, '#7a4b2a');
      this.windowY(ctx, 2.45, 0.85, 15, 0.36, 13); this.windowY(ctx, 2.45, 2.15, 15, 0.36, 13);
      this.windowX(ctx, 2.55, 1.0, 15, 0.36, 13); this.windowX(ctx, 2.55, 2.0, 15, 0.36, 13);
      this.gable(ctx, 0.45, 0.55, 2.55, 2.45, 30, 20, '#c94f3d', wall, 'x');
      this.box(ctx, 1.3, 1.3, 1.7, 1.7, 40, 56, '#f6e7c8');
      this.pyramid(ctx, 1.25, 1.25, 1.75, 1.75, 56, 16, '#c94f3d');
      this.flag(ctx, 1.5, 1.5, 72, 16, '#3f7fd0');
      this.planter(ctx, 0.95, 2.75); this.planter(ctx, 2.05, 2.75);
      this.sign(ctx, 1.5, 2.45, 36, '🏛️', 10);
      return;
    }
    if (lv === 2) {
      const wall = '#f4f1ea';
      this.box(ctx, 0.25, 0.4, 2.75, 2.6, 0, 36, wall);
      this.columnsY(ctx, 2.6, 0.45, 2.55, 5, 32);
      this.box(ctx, 0.35, 2.55, 2.65, 2.8, 32, 38, '#e9e3d6');
      this.doorY(ctx, 2.6, 1.5, 0.5, 22, '#6b4a2f');
      this.windowX(ctx, 2.75, 0.9, 18); this.windowX(ctx, 2.75, 1.5, 18); this.windowX(ctx, 2.75, 2.1, 18);
      this.gable(ctx, 0.25, 0.4, 2.75, 2.6, 36, 18, '#3f7fd0', wall, 'x');
      this.box(ctx, 1.15, 1.15, 1.85, 1.85, 40, 82, '#f4f1ea');
      this.art._clock.call(this, ctx, 1.5, 1.85, 66);
      this.pyramid(ctx, 1.1, 1.1, 1.9, 1.9, 82, 22, '#2f69b3');
      this.flag(ctx, 1.5, 1.5, 104, 18, '#ff4d5e');
      this.steps(ctx, 1.0, 2.0, 2.8, 2);
      return;
    }
    if (lv === 3) {
      const wall = '#f7f3ea';
      // wings
      this.box(ctx, 0.15, 0.3, 0.85, 2.7, 0, 30, '#efe9dc');
      this.gable(ctx, 0.15, 0.3, 0.85, 2.7, 30, 12, '#3767b8', '#efe9dc', 'y', 0.06);
      this.box(ctx, 0.85, 0.35, 2.85, 2.6, 0, 42, wall);
      this.columnsY(ctx, 2.6, 1.0, 2.7, 5, 38);
      this.box(ctx, 0.95, 2.55, 2.75, 2.82, 38, 44, '#e9e3d6');
      this.pedimentY(ctx, 2.82, 0.95, 2.75, 44, 14, '#f4efe4');
      this.doorY(ctx, 2.6, 1.85, 0.5, 24, '#5a3b22');
      this.windowX(ctx, 2.85, 0.9, 20); this.windowX(ctx, 2.85, 1.5, 20); this.windowX(ctx, 2.85, 2.1, 20);
      this.windowY(ctx, 2.7, 0.5, 15, 0.3, 12);
      this.gable(ctx, 0.85, 0.35, 2.85, 2.6, 44, 16, '#3767b8', wall, 'x');
      this.box(ctx, 1.5, 1.1, 2.2, 1.8, 50, 96, '#f7f3ea');
      this.art._clock.call(this, ctx, 1.85, 1.8, 80);
      this.box(ctx, 1.45, 1.05, 2.25, 1.85, 96, 100, '#e0d6c2');
      this.pyramid(ctx, 1.5, 1.1, 2.2, 1.8, 100, 26, '#2b5aa6');
      this.flag(ctx, 1.85, 1.45, 126, 18, '#ff4d5e');
      this.flag(ctx, 0.5, 2.85, 0, 46, '#4caf50', 12); this.flag(ctx, 2.8, 2.9, 0, 46, '#ffc531', 12);
      this.steps(ctx, 1.4, 2.3, 2.82, 3);
      return;
    }
    // lv 4 (City Hall) and lv 5 (Capitol Palace)
    const cap = lv === 5;
    const wall = cap ? '#fbf8f1' : '#f2efe8';
    const roof = cap ? '#9e2f3c' : '#3d7a6e';
    if (cap) {
      // side towers
      for (const [x, y] of [[0.15, 0.15], [2.25, 0.15]]) {
        this.box(ctx, x, y, x + 0.6, y + 0.6, 0, 74, wall);
        this.windowY(ctx, y + 0.6, x + 0.3, 50, 0.22, 12);
        this.pyramid(ctx, x - 0.04, y - 0.04, x + 0.64, y + 0.64, 74, 30, roof);
        this.flag(ctx, x + 0.3, y + 0.3, 104, 14, '#ffd23f', 12);
      }
    }
    this.box(ctx, 0.2, 0.55, 2.8, 2.6, 0, 46, wall);
    this.columnsY(ctx, 2.6, 0.75, 2.25, 6, 42);
    this.box(ctx, 0.7, 2.55, 2.3, 2.85, 42, 49, '#ece5d6');
    this.pedimentY(ctx, 2.85, 0.7, 2.3, 49, 18, '#f6f1e6');
    this.doorY(ctx, 2.6, 1.5, 0.5, 26, '#4a2f1a');
    this.windowY(ctx, 2.6, 0.45, 18, 0.26, 14); this.windowY(ctx, 2.6, 2.55, 18, 0.26, 14);
    this.windowY(ctx, 2.6, 0.45, 36, 0.26, 10); this.windowY(ctx, 2.6, 2.55, 36, 0.26, 10);
    for (const y of [0.85, 1.35, 1.85, 2.35]) { this.windowX(ctx, 2.8, y, 18, 0.28, 14); this.windowX(ctx, 2.8, y, 36, 0.28, 10); }
    this.box(ctx, 0.15, 0.5, 2.85, 2.65, 46, 51, '#e3dccd');
    // drum + dome
    const c = P(1.5, 1.5, 51);
    this.cylinder(ctx, c[0], c[1], cap ? 34 : 30, cap ? 26 : 22, wall);
    ctx.fillStyle = '#9fc9e6';
    for (let i = -2; i <= 2; i++) ctx.fillRect(c[0] + i * 11 - 2, c[1] - (cap ? 22 : 18), 4, 10);
    const dc = c[1] - (cap ? 26 : 22);
    this.dome(ctx, c[0], dc, cap ? 32 : 28, cap ? '#e8b931' : '#5fae9c', cap);
    ctx.fillStyle = wall; ctx.fillRect(c[0] - 4, dc - (cap ? 40 : 36), 8, 10);
    ctx.fillStyle = cap ? '#e8b931' : '#5fae9c'; ctx.beginPath(); ctx.arc(c[0], dc - (cap ? 40 : 36), 5, Math.PI, 0); ctx.fill();
    this.flag(ctx, 1.5, 1.5, (cap ? 51 + 26 + 46 : 51 + 22 + 42), 18, '#ff4d5e');
    this.steps(ctx, 1.0, 2.0, 2.85, 3);
    if (cap) {
      // red carpet & banners
      this.poly(ctx, [P(1.38, 2.85), P(1.62, 2.85), P(1.62, 3.0), P(1.38, 3.0)], '#c62f3b');
      for (const x of [0.95, 2.05]) { this.rectY(ctx, 2.85, x - 0.08, x + 0.08, 24, 40, '#c62f3b', 'rgba(0,0,0,.2)'); this.rectY(ctx, 2.85, x - 0.05, x + 0.05, 30, 36, '#ffd23f', 'transparent'); }
      this.art._miniFountain.call(this, ctx, 0.45, 2.85); this.art._miniFountain.call(this, ctx, 2.6, 2.85);
    } else {
      this.planter(ctx, 0.5, 2.85); this.planter(ctx, 2.6, 2.85);
    }
  },
  _clock(ctx, x, y, z) {
    const c = this.P(x, y, z);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b4a77'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(c[0] - 4, c[1] - 2, 6, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c[0] - 4, c[1] - 2); ctx.lineTo(c[0] - 4, c[1] - 7); ctx.moveTo(c[0] - 4, c[1] - 2); ctx.lineTo(c[0] - 1, c[1] - 1); ctx.stroke();
  },
  _miniFountain(ctx, x, y) {
    const p = this.P(x, y, 0);
    ctx.fillStyle = '#d6cfc0'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 12, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5bbbe8'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 2, 9, 4.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d6cfc0'; ctx.fillRect(p[0] - 1.5, p[1] - 12, 3, 10);
  },

  /* ================= houses ================= */
  cabin(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#a5d884');
    const wall = '#a8703f';
    this.box(ctx, 0.3, 0.35, 1.7, 1.6, 0, 26, wall);
    this.art.logs.call(this, ctx, 0.3, 0.35, 1.7, 1.6, 26);
    this.doorY(ctx, 1.6, 0.75, 0.34, 17, '#5c3a20');
    this.windowY(ctx, 1.6, 1.3, 13); this.windowX(ctx, 1.7, 0.95, 13);
    this.box(ctx, 1.3, 0.5, 1.55, 0.75, 20, 54, '#9a9a9a');
    this.gable(ctx, 0.3, 0.35, 1.7, 1.6, 26, 20, '#3f8a4a', wall, 'x');
    // porch & firewood
    this.box(ctx, 0.35, 1.6, 1.1, 1.85, 0, 3, '#8a5a32', { noAO: true });
    this.box(ctx, 1.75, 1.1, 1.95, 1.5, 0, 8, '#b5793f');
  },
  logs(ctx, x0, y0, x1, y1, z1) { this.logLines(ctx, x0, y0, x1, y1, z1); },
  townhouse(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#cfd6dc');
    const wall = '#7cc6c1';
    this.box(ctx, 0.35, 0.25, 1.65, 1.75, 0, 54, wall);
    for (const z of [14, 38]) { this.windowY(ctx, 1.75, 0.65, z, 0.3, 13); this.windowY(ctx, 1.75, 1.35, z, 0.3, 13); this.windowX(ctx, 1.65, 0.6, z, 0.3, 13); this.windowX(ctx, 1.65, 1.4, z, 0.3, 13); }
    this.doorY(ctx, 1.75, 1.0, 0.3, 18, '#2f4f6b');
    this.box(ctx, 0.35, 1.75, 1.65, 1.8, 26, 28, '#ffffff', { noAO: true });
    this.gable(ctx, 0.35, 0.25, 1.65, 1.75, 54, 18, '#4f5b66', wall, 'y');
    this.box(ctx, 0.5, 0.4, 0.68, 0.58, 58, 74, '#b4664a');
    this.steps(ctx, 0.82, 1.18, 1.8, 2);
  },
  modern(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#d9dde0');
    const P = this.P.bind(this);
    // pool
    this.poly(ctx, [P(1.45, 1.2), P(1.92, 1.2), P(1.92, 1.92), P(1.45, 1.92)], '#ffffff');
    this.poly(ctx, [P(1.5, 1.25), P(1.87, 1.25), P(1.87, 1.87), P(1.5, 1.87)], '#4fc3f7');
    this.box(ctx, 0.15, 0.2, 1.4, 1.75, 0, 26, '#f7f7f5');
    this.rectY(ctx, 1.75, 0.3, 1.25, 4, 22, '#6fb6e0');
    this.glassGridY(ctx, 1.75, 0.3, 1.25, 4, 22, 9);
    this.rectX(ctx, 1.4, 0.4, 1.0, 4, 22, '#6fb6e0');
    this.box(ctx, 0.15, 0.2, 1.05, 1.3, 26, 50, '#5b5048');
    this.rectY(ctx, 1.3, 0.25, 0.95, 30, 46, '#8fd0f0');
    this.rectX(ctx, 1.05, 0.35, 1.2, 30, 46, '#8fd0f0');
    this.box(ctx, 0.1, 0.15, 1.1, 1.35, 50, 53, '#eeeeee');
    // solar panels
    for (const [x, y] of [[0.3, 0.35], [0.65, 0.35], [0.3, 0.8], [0.65, 0.8]]) this.poly(ctx, [P(x, y, 54), P(x + 0.3, y, 54), P(x + 0.3, y + 0.38, 58), P(x, y + 0.38, 58)], '#29436b', 'rgba(255,255,255,.4)');
  },
  mansion(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#e5dccb');
    const wall = '#fff3dc';
    this.box(ctx, 0.15, 0.25, 1.85, 1.7, 0, 50, wall);
    this.columnsY(ctx, 1.7, 0.55, 1.45, 4, 46);
    this.box(ctx, 0.5, 1.68, 1.5, 1.92, 46, 51, '#efe4cc');
    this.pedimentY(ctx, 1.92, 0.5, 1.5, 51, 13, '#fff7e8');
    this.doorY(ctx, 1.7, 1.0, 0.3, 22, '#7a5a1a');
    for (const z of [14, 36]) { this.windowY(ctx, 1.7, 0.3, z, 0.18, 12); this.windowY(ctx, 1.7, 1.7, z, 0.18, 12); this.windowX(ctx, 1.85, 0.55, z, 0.3, 12); this.windowX(ctx, 1.85, 1.15, z, 0.3, 12); }
    this.hip(ctx, 0.15, 0.25, 1.85, 1.7, 51, 22, '#6a5a9a');
    this.box(ctx, 0.45, 0.45, 0.6, 0.6, 60, 80, '#b4664a');
    this.planter(ctx, 0.25, 1.95, '#5cb85c'); this.planter(ctx, 1.8, 1.95, '#5cb85c');
  },
  skyscraper(ctx, w, h) {
    this.shadow(ctx, w, h, 0.25);
    this.pad(ctx, w, h, '#bfc6cc');
    const glass = '#5d9ccc';
    this.box(ctx, 0.25, 0.25, 1.75, 1.75, 0, 16, '#3c4650');
    this.rectY(ctx, 1.75, 0.6, 1.4, 0, 12, '#9fd3f2');
    this.box(ctx, 0.3, 0.3, 1.7, 1.7, 16, 176, glass);
    this.glassGridY(ctx, 1.7, 0.3, 1.7, 16, 176, 10);
    this.glassGridX(ctx, 1.7, 0.3, 1.7, 16, 176, 10);
    const P = this.P.bind(this);
    ctx.strokeStyle = 'rgba(255,255,255,.2)';
    for (let i = 1; i < 5; i++) {
      let a = P(0.3 + i * 0.28, 1.7, 16), b = P(0.3 + i * 0.28, 1.7, 176); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      a = P(1.7, 0.3 + i * 0.28, 16); b = P(1.7, 0.3 + i * 0.28, 176); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // reflection streak
    this.poly(ctx, [P(0.5, 1.7, 40), P(0.8, 1.7, 70), P(0.8, 1.7, 150), P(0.5, 1.7, 120)], 'rgba(255,255,255,.18)');
    this.box(ctx, 0.25, 0.25, 1.75, 1.75, 176, 182, '#4a5560');
    this.box(ctx, 0.6, 0.6, 1.4, 1.4, 182, 194, '#6c7883');
    const t = P(1, 1, 194);
    ctx.strokeStyle = '#888'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(t[0], t[1] - 26); ctx.stroke();
    ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(t[0], t[1] - 27, 2.2, 0, 7); ctx.fill();
  },

  /* ================= community ================= */
  library(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#e0d8c8');
    const wall = '#e8dcc4';
    this.box(ctx, 0.3, 0.35, 2.7, 2.55, 0, 40, wall);
    this.columnsY(ctx, 2.55, 0.7, 2.3, 4, 36);
    this.box(ctx, 0.6, 2.5, 2.4, 2.78, 36, 42, '#ddd0b5');
    this.pedimentY(ctx, 2.78, 0.6, 2.4, 42, 16, '#efe5d0');
    this.doorY(ctx, 2.55, 1.5, 0.45, 24, '#5a3b22');
    for (const y of [0.8, 1.45, 2.1]) this.windowX(ctx, 2.7, y, 18, 0.34, 18);
    this.hip(ctx, 0.3, 0.35, 2.7, 2.55, 42, 16, '#7a4b3a');
    this.steps(ctx, 1.0, 2.0, 2.78, 3);
    this.sign(ctx, 1.5, 2.78, 50, '📖', 11);
  },
  museum(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#e7e1d6');
    const wall = '#f1ece2';
    this.box(ctx, 0.2, 0.3, 2.8, 2.6, 0, 40, wall);
    this.columnsY(ctx, 2.6, 0.5, 2.5, 6, 36);
    this.box(ctx, 0.4, 2.55, 2.6, 2.85, 36, 42, '#e3dccd');
    this.pedimentY(ctx, 2.85, 0.4, 2.6, 42, 16, '#f7f2e8');
    this.doorY(ctx, 2.6, 1.5, 0.5, 24, '#3d2a1a');
    this.box(ctx, 0.15, 0.25, 2.85, 2.65, 40, 44, '#ded6c6');
    const c = this.P(1.5, 1.4, 44);
    this.cylinder(ctx, c[0], c[1], 22, 12, wall);
    this.dome(ctx, c[0], c[1] - 12, 20, '#8aa3b8');
    this.steps(ctx, 0.9, 2.1, 2.85, 3);
    this.sign(ctx, 1.5, 2.85, 50, '🏺', 11);
  },
  stadium(ctx, w, h) {
    const P = this.P.bind(this);
    this.shadow(ctx, w, h);
    const c = P(1.5, 1.5, 0);
    const rx = 92, ry = 46, H = 24;
    // outer wall
    const g = ctx.createLinearGradient(c[0] - rx, 0, c[0] + rx, 0);
    g.addColorStop(0, '#d9dde2'); g.addColorStop(0.5, '#f2f4f6'); g.addColorStop(1, '#a9b1ba');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(c[0] - rx, c[1] - H); ctx.lineTo(c[0] - rx, c[1]); ctx.ellipse(c[0], c[1], rx, ry, 0, Math.PI, 0, true); ctx.lineTo(c[0] + rx, c[1] - H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.stroke();
    // arches
    ctx.fillStyle = 'rgba(60,70,80,.35)';
    for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; const x = c[0] - Math.cos(a) * rx * 0.98, y = c[1] + Math.sin(a) * ry * 0.98; ctx.fillRect(x - 3, y - 14, 6, 9); }
    // seating rings
    const rings = ['#d84a3a', '#f2f2f2', '#3a74d8', '#f2f2f2', '#d84a3a'];
    rings.forEach((col, i) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(c[0], c[1] - H + i * 2, rx - i * 8, ry - i * 4, 0, 0, 7); ctx.fill(); });
    // pitch
    ctx.fillStyle = '#4caf50'; ctx.beginPath(); ctx.ellipse(c[0], c[1] - H + 12, rx - 44, ry - 22, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#5cbf60';
    for (let i = -2; i <= 2; i += 2) { ctx.beginPath(); ctx.ellipse(c[0] + i * 9, c[1] - H + 12, 8, ry - 24, 0, 0, 7); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(c[0], c[1] - H + 12, 9, 4.5, 0, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c[0], c[1] - H + 12 - (ry - 22)); ctx.lineTo(c[0], c[1] - H + 12 + (ry - 22)); ctx.stroke();
    // floodlights
    for (const [x, y] of [[2.95, 0.05], [0.05, 2.95]]) {
      const p = P(x, y, 0);
      ctx.fillStyle = '#5a6570'; ctx.fillRect(p[0] - 1.5, p[1] - 62, 3, 62);
      ctx.fillStyle = '#fffbe0'; ctx.fillRect(p[0] - 7, p[1] - 68, 14, 7);
      ctx.strokeStyle = '#5a6570'; ctx.strokeRect(p[0] - 7, p[1] - 68, 14, 7);
    }
  },
  university(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#cfd6c4');
    const wall = '#b8553f';
    this.box(ctx, 0.2, 0.3, 2.8, 2.65, 0, 44, wall);
    for (const z of [14, 32]) for (const x of [0.5, 0.95, 2.05, 2.5]) this.windowY(ctx, 2.65, x, z, 0.26, 11);
    for (const z of [14, 32]) for (const y of [0.7, 1.2, 1.7, 2.2]) this.windowX(ctx, 2.8, y, z, 0.26, 11);
    this.doorY(ctx, 2.65, 1.5, 0.5, 24, '#3a2a1a');
    this.gable(ctx, 0.2, 0.3, 2.8, 2.65, 44, 18, '#3c4a5a', wall, 'x');
    this.box(ctx, 1.2, 2.0, 1.8, 2.7, 0, 96, '#c4614a');
    this.art._clock.call(this, ctx, 1.5, 2.7, 80);
    this.pyramid(ctx, 1.15, 1.95, 1.85, 2.75, 96, 40, '#3c4a5a');
    this.sign(ctx, 1.5, 2.7, 58, '🎓', 11);
    this.steps(ctx, 1.1, 1.9, 2.72, 2);
  },

  /* ================= businesses ================= */
  _shop(ctx, w, h, o) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, o.pad || '#d7d2c8');
    const x1 = w - 0.2, y1 = h - 0.25, hgt = o.height || 32;
    this.box(ctx, 0.2, 0.25, x1, y1, 0, hgt, o.wall);
    // big shop window + door
    this.rectY(ctx, y1, 0.35, x1 - 0.75, 3, 19, '#ffffff');
    this.rectY(ctx, y1, 0.4, x1 - 0.8, 5, 17, '#8fd3f5');
    this.rectY(ctx, y1, 0.42, 0.7, 11, 17, 'rgba(255,255,255,.55)', 'transparent');
    this.doorY(ctx, y1, x1 - 0.45, 0.32, 19, o.door || '#5a3b22');
    this.windowX(ctx, x1, h * 0.35, 14, 0.3, 13); if (h > 2) this.windowX(ctx, x1, h * 0.7, 14, 0.3, 13);
    if (o.awning) this.awningY(ctx, y1, 0.3, x1 - 0.1, 25, 0.25, o.awning[0], o.awning[1]);
    if (o.roof === 'gable') this.gable(ctx, 0.2, 0.25, x1, y1, hgt, o.rh || 16, o.roofCol, o.wall, o.axis || 'x');
    else if (o.roof === 'hip') this.hip(ctx, 0.2, 0.25, x1, y1, hgt, 14, o.roofCol);
    else {
      this.box(ctx, 0.15, 0.2, x1 + 0.05, y1 + 0.05, hgt, hgt + 4, o.roofCol);
      // signboard on roof
      const P = this.P.bind(this);
      this.poly(ctx, [P(0.5, y1 - 0.3, hgt + 4), P(x1 - 0.3, y1 - 0.3, hgt + 4), P(x1 - 0.3, y1 - 0.3, hgt + 16), P(0.5, y1 - 0.3, hgt + 16)], o.board || '#fff6e0', 'rgba(0,0,0,.3)');
    }
    if (o.extra) o.extra.call(this, ctx, x1, y1, hgt);
    this.sign(ctx, (0.2 + x1) / 2, y1, hgt + (o.roof === 'gable' || o.roof === 'hip' ? 8 : 12), o.emoji, 11);
  },
  cafe(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#e9c9a0', roofCol: '#6b4630', roof: 'gable', awning: ['#ffffff', '#2e8b57'], emoji: '☕',
      extra(c, x1, y1) { this.umbrellaTable(c, x1 + 0.12, 0.55, '#2e8b57', '#ffffff'); } });
  },
  grocery(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#d4ecc4', roofCol: '#4b7f3a', awning: ['#ffffff', '#4caf50'], emoji: '🛒', board: '#eaf7df',
      extra(c, x1, y1) {
        const cols = ['#e74c3c', '#f39c12', '#f1c40f', '#27ae60'];
        for (let i = 0; i < 4; i++) {
          const x = 0.4 + i * 0.3;
          this.box(c, x, y1 + 0.05, x + 0.25, y1 + 0.25, 0, 6, '#b5793f', { noAO: true });
          const p = this.P(x + 0.12, y1 + 0.15, 7); c.fillStyle = cols[i];
          for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(p[0] - 3 + k * 3, p[1] - (k % 2) * 2, 2.2, 0, 7); c.fill(); }
        }
      } });
  },
  boutique(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#fbe3ee', roofCol: '#2b2b2b', awning: ['#ffffff', '#222222'], emoji: '👗', board: '#ffffff', door: '#222',
      extra(c, x1, y1) {
        for (const x of [0.6, 0.95]) { const p = this.P(x, y1, 6); c.fillStyle = 'rgba(80,40,60,.55)'; c.beginPath(); c.arc(p[0], p[1] - 8, 2, 0, 7); c.fill(); c.beginPath(); c.moveTo(p[0] - 3, p[1]); c.lineTo(p[0], p[1] - 6); c.lineTo(p[0] + 3, p[1]); c.fill(); }
      } });
  },
  restaurant(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#b5523f', roofCol: '#3d3d3d', roof: 'hip', awning: ['#f6e7c8', '#1f5e3a'], emoji: '🍽️', height: 36,
      extra(c, x1, y1) {
        this.box(c, 0.6, 0.6, 0.85, 0.85, 30, 70, '#8a3b2c');
        this.umbrellaTable(c, x1 + 0.1, 0.7, '#c0392b', '#ffffff'); this.umbrellaTable(c, x1 + 0.1, 1.7, '#c0392b', '#ffffff');
      } });
  },
  hotel(ctx, w, h) {
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#e2dccf');
    const wall = '#f3e6cc';
    this.box(ctx, 0.3, 0.35, 2.7, 2.55, 0, 96, wall);
    for (let f = 0; f < 5; f++) {
      const z = 18 + f * 16;
      for (const x of [0.6, 1.05, 1.95, 2.4]) this.windowY(ctx, 2.55, x, z, 0.24, 10);
      for (const y of [0.7, 1.15, 1.6, 2.05]) this.windowX(ctx, 2.7, y, z, 0.24, 10);
    }
    this.rectY(ctx, 2.55, 1.2, 1.8, 0, 16, '#b88a3a');
    this.rectY(ctx, 2.55, 1.28, 1.72, 0, 13, '#9fd3f2');
    this.box(ctx, 1.1, 2.55, 1.9, 2.95, 18, 21, '#b8312f');
    this.box(ctx, 1.12, 2.9, 1.18, 2.96, 0, 18, '#c9a64b', { noAO: true }); this.box(ctx, 1.82, 2.9, 1.88, 2.96, 0, 18, '#c9a64b', { noAO: true });
    this.box(ctx, 0.25, 0.3, 2.75, 2.6, 96, 101, '#c9a64b');
    this.box(ctx, 1.0, 1.2, 2.0, 1.4, 101, 116, '#b8312f');
    this.flag(ctx, 0.4, 2.5, 101, 16, '#4caf50'); this.flag(ctx, 2.6, 2.5, 101, 16, '#3f7fd0');
    this.sign(ctx, 1.5, 2.55, 88, '🏨', 11);
  },
  spa(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#e2d6f3', roofCol: '#7b5fa8', roof: 'gable', axis: 'y', awning: ['#ffffff', '#9b7fd1'], emoji: '💆',
      extra(c, x1) { this.planter(c, x1 + 0.12, 0.5, '#7ccf7a'); this.planter(c, x1 + 0.12, 1.0, '#7ccf7a'); } });
  },
  toystore(ctx, w, h) {
    this.art._shop.call(this, ctx, w, h, { wall: '#ffe066', roofCol: '#e74c3c', roof: 'gable', awning: ['#3f7fd0', '#ff6fae'], emoji: '🧸',
      extra(c, x1, y1, hgt) {
        const p = this.P(x1 - 0.1, 0.4, hgt + 10);
        const cols = ['#ff5d8f', '#3ec1d3', '#ffd23f'];
        cols.forEach((col, i) => {
          c.strokeStyle = '#888'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] - 8 + i * 8, p[1] - 22 - (i % 2) * 6); c.stroke();
          c.fillStyle = col; c.beginPath(); c.ellipse(p[0] - 8 + i * 8, p[1] - 27 - (i % 2) * 6, 5, 6, 0, 0, 7); c.fill();
        });
      } });
  },

  /* ================= factories ================= */
  mine(ctx, w, h) {
    const P = this.P.bind(this);
    this.shadow(ctx, w, h);
    this.pad(ctx, w, h, '#c7b08a');
    // rocky hill
    const base = P(1.2, 1.2, 0);
    const g = ctx.createLinearGradient(base[0] - 60, base[1] - 70, base[0] + 60, base[1]);
    g.addColorStop(0, '#b6aa98'); g.addColorStop(1, '#6f655a');
    ctx.fillStyle = g;
    ctx.beginPath();
    const pts = [P(0.1, 2.2), P(0.1, 0.9, 30), P(0.5, 0.3, 58), P(1.2, 0.1, 66), P(1.9, 0.3, 50), P(2.6, 0.6, 26), P(2.9, 1.4), P(2.0, 2.2), P(1.0, 2.6)];
    ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.15)';
    ctx.beginPath(); ctx.moveTo(...P(0.5, 0.3, 58)); ctx.lineTo(...P(1.2, 0.1, 66)); ctx.lineTo(...P(1.0, 0.8, 36)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5aa83f'; ctx.beginPath(); ctx.ellipse(...P(1.6, 0.5, 52), 10, 4, 0, 0, 7); ctx.fill();
    // tunnel entrance
    const t = P(1.2, 1.9, 0);
    ctx.fillStyle = '#2a211a'; ctx.beginPath(); ctx.moveTo(t[0] - 14, t[1]); ctx.lineTo(t[0] - 14, t[1] - 18); ctx.quadraticCurveTo(t[0], t[1] - 30, t[0] + 14, t[1] - 18); ctx.lineTo(t[0] + 14, t[1]); ctx.fill();
    ctx.fillStyle = '#8a5a32'; ctx.fillRect(t[0] - 17, t[1] - 24, 4, 24); ctx.fillRect(t[0] + 13, t[1] - 24, 4, 24); ctx.fillRect(t[0] - 18, t[1] - 27, 36, 5);
    // rails
    ctx.strokeStyle = '#6d6d6d'; ctx.lineWidth = 1.5;
    for (const off of [-0.12, 0.12]) { ctx.beginPath(); ctx.moveTo(...P(1.2 + off, 1.9)); ctx.lineTo(...P(1.2 + off, 2.95)); ctx.stroke(); }
    ctx.strokeStyle = '#8a5a32';
    for (let i = 0; i < 5; i++) { const y = 2.0 + i * 0.22; ctx.beginPath(); ctx.moveTo(...P(1.0, y)); ctx.lineTo(...P(1.4, y)); ctx.stroke(); }
    // cart
    this.box(ctx, 1.02, 2.3, 1.38, 2.62, 3, 13, '#7d8790');
    const ore = P(1.2, 2.46, 13);
    for (const [dx, dy, col] of [[-4, 0, '#c0392b'], [3, -1, '#f1c40f'], [0, -3, '#95a5a6'], [5, 2, '#3498db']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(ore[0] + dx, ore[1] + dy, 3, 0, 7); ctx.fill(); }
    // shed
    this.box(ctx, 2.1, 1.8, 2.8, 2.6, 0, 20, '#c8a26b');
    this.gable(ctx, 2.1, 1.8, 2.8, 2.6, 20, 10, '#7d4f31', '#c8a26b', 'y', 0.06);
    this.sign(ctx, 1.2, 1.9, 40, '⛏️', 11);
  },
  grill(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#7d3b2f', roofCol: '#2f2f2f', roof: 'flat', awning: ['#ffd23f', '#2f2f2f'], chimney: '#5a5a5a', emoji: '🌭', door: '#2f2f2f', sx: 1.5, sy: 2.65, sz: 46 }); },
  soapworks(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, {
      wall: '#cfe9f5', roofCol: '#5b8db5', emoji: '🧼', axis: 'y', sx: 1.5, sy: 2.65, sz: 44,
      extra(c) {
        for (const [x, y] of [[0.55, 0.6], [1.1, 0.4]]) { const p = this.P(x, y, 0); this.cylinder(c, p[0], p[1], 11, 56, '#e9eef2'); }
        const p = this.P(0.8, 0.5, 52); c.strokeStyle = '#8aa'; c.lineWidth = 2; c.beginPath(); c.moveTo(p[0] - 14, p[1]); c.lineTo(p[0] + 10, p[1] - 4); c.stroke();
      },
    });
  },
  toyfactory(ctx, w, h) {
    this.art._factory.call(this, ctx, w, h, {
      wall: '#ffe9a8', roofCol: '#e74c3c', roof: 'flat', emoji: '🧸', door: '#3f7fd0', height: 36, sx: 1.5, sy: 2.65, sz: 48,
      extra(c) {
        const P = this.P.bind(this);
        const cols = ['#e74c3c', '#3f7fd0', '#4caf50'];
        for (let i = 0; i < 3; i++) {
          const x0 = 0.45 + i * 0.75;
          this.poly(c, [P(x0, 0.4, 41), P(x0, 2.6, 41), P(x0 + 0.1, 2.6, 56), P(x0 + 0.1, 0.4, 56)], '#bfe6ff', 'rgba(0,0,0,.2)');
          this.poly(c, [P(x0 + 0.1, 0.4, 56), P(x0 + 0.1, 2.6, 56), P(x0 + 0.7, 2.6, 41), P(x0 + 0.7, 0.4, 41)], cols[i], 'rgba(0,0,0,.2)');
        }
      },
    });
  },

  /* ================= animal farms ================= */
  pigsty(ctx, w, h) {
    this.art._pen.call(this, ctx, w, h, { ground: '#a07a4f', shed: '#f2c6c2', roof: '#8e3b2f', troughFill: '#7cc576' });
    const P = this.P.bind(this);
    ctx.fillStyle = 'rgba(90,60,30,.45)'; ctx.beginPath(); ctx.ellipse(...P(2.0, 2.0), 22, 9, 0, 0, 7); ctx.fill();
    this.art._fence.call(this, ctx, w, h, true);
  },
  apiary(ctx, w, h) {
    this.art._pen.call(this, ctx, w, h, { ground: '#9fd67e', shed: '#f4e2b8', roof: '#c79a2a', troughFill: '#ffd23f' });
    const P = this.P.bind(this);
    const cols = ['#ff5d8f', '#ffd23f', '#c77dff', '#ffffff'];
    for (let i = 0; i < 14; i++) { const p = P(0.3 + (i * 0.37) % 2.4, 1.2 + (i * 0.53) % 1.6); ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(p[0], p[1] - 2, 2.2, 0, 7); ctx.fill(); }
    for (const [x, y] of [[1.6, 0.4], [2.15, 0.9], [1.4, 2.3]]) {
      this.box(ctx, x, y, x + 0.35, y + 0.35, 0, 8, '#f4f1ea');
      this.box(ctx, x, y, x + 0.35, y + 0.35, 8, 16, '#ffe28a');
      this.box(ctx, x - 0.03, y - 0.03, x + 0.38, y + 0.38, 16, 19, '#c79a2a');
    }
    this.art._fence.call(this, ctx, w, h, true);
  },

  /* ================= decorations ================= */
  flagpole(ctx) {
    const p = this.P(0.5, 0.5, 0);
    ctx.fillStyle = '#d6cfc0'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 8, 4, 0, 0, 7); ctx.fill();
    this.flag(ctx, 0.5, 0.5, 0, 56, '#3f7fd0', 20);
    const f = this.P(0.5, 0.5, 52); ctx.fillStyle = '#ffd23f'; ctx.font = '7px sans-serif'; ctx.fillText('★', f[0] + 6, f[1] + 3);
  },
  cherry(ctx) {
    this.treeArt(ctx, 0.5, 0.5, 1, '#f39cc3');
    const p = this.P(0.5, 0.5, 0);
    ctx.fillStyle = '#ffd1e6';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(p[0] - 14 + (i * 7) % 28, p[1] - 30 + (i * 11) % 20, 2, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,170,200,.7)';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(p[0] - 12 + i * 6, p[1] + (i % 2) * 3 - 1, 1.8, 1, 0.5, 0, 7); ctx.fill(); }
  },
  palm(ctx) {
    const p = this.P(0.5, 0.5, 0);
    ctx.fillStyle = 'rgba(20,60,10,.2)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 14, 6, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      ctx.fillStyle = i % 2 ? '#a0703f' : '#8a5f33';
      ctx.beginPath(); ctx.ellipse(p[0] + Math.sin(t * 1.5) * 8, p[1] - i * 5.5, 3.6 - t, 3, 0, 0, 7); ctx.fill();
    }
    const top = [p[0] + Math.sin(1.4) * 8, p[1] - 50];
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI + i * Math.PI / 6 + 0.05;
      ctx.fillStyle = i % 2 ? '#3fa34d' : '#2f8a3f';
      ctx.save(); ctx.translate(top[0], top[1]); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(13, 3, 15, 4, 0.25, 0, 7); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = '#7a4e2d'; for (const dx of [-3, 2]) { ctx.beginPath(); ctx.arc(top[0] + dx, top[1] + 3, 2.6, 0, 7); ctx.fill(); }
  },
  playground(ctx, w, h) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(0.08, 0.08), P(1.92, 0.08), P(1.92, 1.92), P(0.08, 1.92)], '#f0d9a0', 'rgba(0,0,0,.12)');
    // slide
    this.box(ctx, 0.3, 0.3, 0.7, 0.7, 0, 24, '#3f7fd0');
    this.box(ctx, 0.25, 0.25, 0.75, 0.75, 24, 27, '#e74c3c');
    this.poly(ctx, [P(0.7, 0.35, 24), P(0.7, 0.65, 24), P(1.4, 0.65, 2), P(1.4, 0.35, 2)], '#ffd23f', 'rgba(0,0,0,.2)');
    // swing
    ctx.strokeStyle = '#e74c3c'; ctx.lineWidth = 2;
    const a = P(0.5, 1.2, 0), b = P(0.5, 1.2, 30), c2 = P(1.5, 1.2, 30), d = P(1.5, 1.2, 0);
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.lineTo(...c2); ctx.lineTo(...d); ctx.stroke();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 0.8;
    for (const x of [0.8, 1.2]) { const t = P(x, 1.2, 30), s = P(x, 1.2, 8); ctx.beginPath(); ctx.moveTo(...t); ctx.lineTo(...s); ctx.stroke(); ctx.fillStyle = '#4caf50'; ctx.fillRect(s[0] - 3, s[1] - 1, 6, 2.5); }
    // spring rider
    const r = P(1.45, 1.6, 0);
    ctx.fillStyle = '#ff6fae'; ctx.beginPath(); ctx.ellipse(r[0], r[1] - 10, 7, 5, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(r[0] + 6, r[1] - 15, 3.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#777'; ctx.beginPath(); ctx.moveTo(r[0], r[1]); ctx.lineTo(r[0], r[1] - 6); ctx.stroke();
  },
  icecart(ctx) {
    const P = this.P.bind(this);
    this.box(ctx, 0.25, 0.35, 0.8, 0.7, 6, 18, '#ffffff', { noAO: true });
    this.rectY(ctx, 0.7, 0.3, 0.75, 9, 15, '#ff9ecb', 'transparent');
    for (const x of [0.35, 0.7]) { const p = P(x, 0.7, 5); ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, 7); ctx.fill(); }
    this.umbrellaTable(ctx, 0.55, 0.5, '#ff6fae', '#ffffff');
    const p = P(0.45, 0.5, 18); ctx.font = `10px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.fillText('🍦', p[0], p[1] + 2);
  },
  clocktower(ctx, w, h) {
    this.pad(ctx, w, h, '#d8d2c4');
    this.shadow(ctx, w, h);
    this.box(ctx, 0.45, 0.45, 1.55, 1.55, 0, 14, '#b9b2a3');
    this.box(ctx, 0.6, 0.6, 1.4, 1.4, 14, 110, '#c4614a');
    for (const z of [40, 70]) { this.windowY(ctx, 1.4, 1.0, z, 0.2, 12); this.windowX(ctx, 1.4, 1.0, z, 0.2, 12); }
    this.box(ctx, 0.55, 0.55, 1.45, 1.45, 110, 114, '#e9e4d8');
    const c1 = this.P(1.0, 1.45, 98), c2 = this.P(1.45, 1.0, 98);
    for (const c of [c1, c2]) { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(c[0], c[1] - 2, 8, 9, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(c[0], c[1] - 2); ctx.lineTo(c[0], c[1] - 8); ctx.moveTo(c[0], c[1] - 2); ctx.lineTo(c[0] + 4, c[1]); ctx.stroke(); }
    this.pyramid(ctx, 0.5, 0.5, 1.5, 1.5, 114, 40, '#3c4a5a');
    this.flag(ctx, 1.0, 1.0, 154, 12, '#ffd23f', 10);
  },
});
