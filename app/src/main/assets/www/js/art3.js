/* MRB World — premium art pass: detailed windows, doors and tiled roofs, gardens
   around homes, natural grass, textured roads. Overrides helpers so every building benefits. */
'use strict';

(function premiumArt() {
  const S = Sprites;

  /* ---------- windows: frame, sill, mullions and a sky reflection ---------- */
  S.windowY = function (ctx, y, xc, zc, w = 0.32, h = 12) {
    const P = this.P.bind(this);
    const x0 = xc - w / 2, x1 = xc + w / 2, z0 = zc - h / 2, z1 = zc + h / 2;
    this.rectY(ctx, y, x0 - 0.045, x1 + 0.045, z0 - 2.2, z1 + 2.2, '#fbf7ef', 'rgba(0,0,0,.28)');
    const a = P(x0, y, z1), b = P(x0, y, z0);
    const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, '#d8f1ff'); g.addColorStop(0.45, '#7fc3ea'); g.addColorStop(1, '#4b8fc4');
    this.rectY(ctx, y, x0, x1, z0, z1, g, 'rgba(0,0,0,.25)');
    this.poly(ctx, [P(x0, y, z1), P(x0 + w * 0.45, y, z1), P(x0, y, z1 - h * 0.55)], 'rgba(255,255,255,.45)');
    ctx.strokeStyle = '#fbf7ef'; ctx.lineWidth = 1.1;
    let m = P(xc, y, z0), n = P(xc, y, z1); ctx.beginPath(); ctx.moveTo(...m); ctx.lineTo(...n); ctx.stroke();
    m = P(x0, y, zc); n = P(x1, y, zc); ctx.beginPath(); ctx.moveTo(...m); ctx.lineTo(...n); ctx.stroke();
    this.poly(ctx, [P(x0 - 0.06, y, z0 - 2.2), P(x1 + 0.06, y, z0 - 2.2), P(x1 + 0.06, y + 0.06, z0 - 3.2), P(x0 - 0.06, y + 0.06, z0 - 3.2)], '#e9e2d4', 'rgba(0,0,0,.2)');
  };
  S.windowX = function (ctx, x, yc, zc, w = 0.32, h = 12) {
    const P = this.P.bind(this);
    const y0 = yc - w / 2, y1 = yc + w / 2, z0 = zc - h / 2, z1 = zc + h / 2;
    this.rectX(ctx, x, y0 - 0.045, y1 + 0.045, z0 - 2.2, z1 + 2.2, '#efe8dc', 'rgba(0,0,0,.28)');
    const a = P(x, y0, z1), b = P(x, y0, z0);
    const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, '#b9e2f7'); g.addColorStop(0.5, '#5d9fcf'); g.addColorStop(1, '#3d77a8');
    this.rectX(ctx, x, y0, y1, z0, z1, g, 'rgba(0,0,0,.25)');
    ctx.strokeStyle = '#efe8dc'; ctx.lineWidth = 1.1;
    let m = P(x, yc, z0), n = P(x, yc, z1); ctx.beginPath(); ctx.moveTo(...m); ctx.lineTo(...n); ctx.stroke();
    m = P(x, y0, zc); n = P(x, y1, zc); ctx.beginPath(); ctx.moveTo(...m); ctx.lineTo(...n); ctx.stroke();
    this.poly(ctx, [P(x, y0 - 0.06, z0 - 2.2), P(x, y1 + 0.06, z0 - 2.2), P(x + 0.06, y1 + 0.06, z0 - 3.2), P(x + 0.06, y0 - 0.06, z0 - 3.2)], '#ddd5c6', 'rgba(0,0,0,.2)');
  };

  /* ---------- doors: frame, panels, glass, step and lamp ---------- */
  S.doorY = function (ctx, y, xc, w = 0.36, h = 18, col = '#8a5a3c') {
    const P = this.P.bind(this);
    const x0 = xc - w / 2, x1 = xc + w / 2;
    this.box(ctx, x0 - 0.08, y, x1 + 0.08, y + 0.1, 0, 2, '#d9d2c4', { noAO: true, line: 'rgba(0,0,0,.2)' });
    this.rectY(ctx, y, x0 - 0.05, x1 + 0.05, 0, h + 2.6, '#f7f2e8', 'rgba(0,0,0,.3)');
    const a = P(x0, y, h), b = P(x0, y, 0);
    const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
    g.addColorStop(0, this.shade(col, 0.15)); g.addColorStop(1, this.shade(col, -0.2));
    this.rectY(ctx, y, x0, x1, 0, h, g, 'rgba(0,0,0,.35)');
    this.rectY(ctx, y, x0 + w * 0.18, x1 - w * 0.18, h * 0.62, h * 0.9, '#bfe6ff', 'rgba(0,0,0,.25)');
    this.rectY(ctx, y, x0 + w * 0.15, xc - w * 0.05, h * 0.1, h * 0.5, 'rgba(255,255,255,.12)', 'rgba(0,0,0,.18)');
    this.rectY(ctx, y, xc + w * 0.05, x1 - w * 0.15, h * 0.1, h * 0.5, 'rgba(255,255,255,.12)', 'rgba(0,0,0,.18)');
    const k = P(x1 - w * 0.15, y, h * 0.5); ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(k[0], k[1], 1.3, 0, 7); ctx.fill();
    const l = P(x1 + 0.12, y, h + 1); ctx.fillStyle = '#3b3b3b'; ctx.fillRect(l[0] - 1, l[1] - 4, 2, 4);
    ctx.fillStyle = '#ffe58a'; ctx.beginPath(); ctx.arc(l[0], l[1] - 4.5, 1.6, 0, 7); ctx.fill();
  };

  /* ---------- roofs: clay/slate tiles and a ridge cap ---------- */
  const baseGable = S.gable;
  S.gable = function (ctx, x0, y0, x1, y1, z, rh, col, wallCol, axis = 'x', o = 0.12) {
    baseGable.call(this, ctx, x0, y0, x1, y1, z, rh, col, wallCol, axis, o);
    const P = this.P.bind(this);
    const X0 = x0 - o, X1 = x1 + o, Y0 = y0 - o, Y1 = y1 + o;
    ctx.save();
    if (axis === 'x') {
      const ym = (y0 + y1) / 2;
      ctx.beginPath(); ctx.moveTo(...P(X0, Y1, z)); ctx.lineTo(...P(X1, Y1, z)); ctx.lineTo(...P(X1, ym, z + rh)); ctx.lineTo(...P(X0, ym, z + rh)); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 0.8;
      for (let r = 0; r < 7; r++) {
        const t = (r + 0.5) / 7, yy = Y1 + (ym - Y1) * t, zz = z + rh * t;
        for (let c = 0; c < 22; c++) { const xx = X0 + (X1 - X0) * (c + (r % 2) * 0.5) / 22; const a = P(xx, yy, zz), b = P(xx, yy + (ym - Y1) / 7, zz + rh / 7); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      }
      ctx.restore();
      const a = P(X0, ym, z + rh), b = P(X1, ym, z + rh);
      ctx.strokeStyle = this.shade(col, -0.35); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 1); ctx.lineTo(b[0], b[1] - 1); ctx.stroke();
    } else {
      const xm = (x0 + x1) / 2;
      ctx.beginPath(); ctx.moveTo(...P(X1, Y0, z)); ctx.lineTo(...P(X1, Y1, z)); ctx.lineTo(...P(xm, Y1, z + rh)); ctx.lineTo(...P(xm, Y0, z + rh)); ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 0.8;
      for (let r = 0; r < 7; r++) {
        const t = (r + 0.5) / 7, xx = X1 + (xm - X1) * t, zz = z + rh * t;
        for (let c = 0; c < 22; c++) { const yy = Y0 + (Y1 - Y0) * (c + (r % 2) * 0.5) / 22; const a = P(xx, yy, zz), b = P(xx + (xm - X1) / 7, yy, zz + rh / 7); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      }
      ctx.restore();
      const a = P(xm, Y0, z + rh), b = P(xm, Y1, z + rh);
      ctx.strokeStyle = this.shade(col, -0.35); ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
    }
  };

  /* ---------- gardens around family homes ---------- */
  S.yard = function (ctx, w, h) {
    const P = this.P.bind(this);
    const g = ctx.createLinearGradient(...P(0, 0), ...P(w, h));
    g.addColorStop(0, '#a8e08a'); g.addColorStop(1, '#7cc35f');
    this.poly(ctx, [P(0.04, 0.04), P(w - 0.04, 0.04), P(w - 0.04, h - 0.04), P(0.04, h - 0.04)], g, 'rgba(40,90,30,.25)');
    ctx.fillStyle = 'rgba(255,255,255,.12)';
    for (let i = 0; i < 9; i++) { const p = P(0.2 + (i * 0.61) % (w - 0.4), 0.2 + (i * 0.37) % (h - 0.4)); ctx.beginPath(); ctx.ellipse(p[0], p[1], 4, 1.8, 0, 0, 7); ctx.fill(); }
    // stepping-stone path from the front door to the edge of the plot
    for (let i = 0; i < 3; i++) {
      const y = h - 0.32 + i * 0.1;
      this.poly(ctx, [P(w / 2 - 0.12, y), P(w / 2 + 0.12, y), P(w / 2 + 0.12, y + 0.07), P(w / 2 - 0.12, y + 0.07)], '#e6ddcb', 'rgba(0,0,0,.15)');
    }
  };
  S.yardFront = function (ctx, w, h, seed) {
    const P = this.P.bind(this);
    // low hedges along the two front edges, leaving a gap for the path
    const hedge = (a, b) => {
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        const p = P(x, y, 0);
        const gr = ctx.createRadialGradient(p[0] - 1.5, p[1] - 5, 0.5, p[0], p[1] - 3, 5);
        gr.addColorStop(0, '#6fcf5a'); gr.addColorStop(1, '#2f8a2b');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p[0], p[1] - 3, 4, 0, 7); ctx.fill();
      }
    };
    hedge([0.1, h - 0.06], [w / 2 - 0.2, h - 0.06]);
    hedge([w - 0.06, h * 0.25], [w - 0.06, h - 0.15]);
    // flowers
    const cols = ['#ff5d8f', '#ffd23f', '#ffffff', '#c77dff'];
    for (let i = 0; i < 5; i++) {
      const p = P(w / 2 + 0.25 + i * 0.12, h - 0.1, 0);
      ctx.fillStyle = cols[(i + seed) % 4]; ctx.beginPath(); ctx.arc(p[0], p[1] - 2, 1.6, 0, 7); ctx.fill();
    }
    // mailbox
    const m = P(w / 2 - 0.3, h - 0.02, 0);
    ctx.fillStyle = '#5a3b22'; ctx.fillRect(m[0] - 0.6, m[1] - 8, 1.2, 8);
    ctx.fillStyle = seed % 2 ? '#c0392b' : '#2c5aa0'; ctx.fillRect(m[0] - 2.4, m[1] - 11, 4.8, 3.4);
  };
  const HOUSES = { cottage: 1, bungalow: 2, villa: 3, cabin: 4, townhouse: 5, modern: 6, mansion: 7 };
  for (const type in HOUSES) {
    const orig = S.art[type];
    if (!orig) continue;
    S.art[type] = function (ctx, w, h, ...rest) {
      const keepPad = this.pad;
      this.pad = (c, ww, hh) => this.yard(c, ww, hh);
      try { orig.call(this, ctx, w, h, ...rest); } finally { this.pad = keepPad; }
      this.yardFront(ctx, w, h, HOUSES[type]);
    };
  }

  /* ---------- trees with leafy highlights ---------- */
  const baseTree = S.treeArt;
  S.treeArt = function (ctx, x, y, s, col, seed = 0) {
    baseTree.call(this, ctx, x, y, s, col, seed);
    const p = this.P(x, y, 0);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(p[0] - 8 * s + (i * 5.3) % (16 * s), p[1] - 40 * s + (i * 7.1) % (22 * s), 1.6 * s, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,40,0,.12)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(p[0] - 6 * s + (i * 6.7) % (14 * s), p[1] - 22 * s + (i * 3.9) % (10 * s), 2.2 * s, 0, 7); ctx.fill(); }
  };

  /* ---------- roads: textured asphalt, paved sidewalks, kerbs ---------- */
  S.roadTile = function (mask) {
    return this.make('road3:' + mask, 1, 1, 4, ctx => {
      const P = this.P.bind(this);
      const N = mask & 1, E = mask & 2, So = mask & 4, W = mask & 8;
      this.poly(ctx, [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], '#d4d6da');
      // sidewalk paving seams
      ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 0.6;
      for (let k = 1; k < 6; k++) { let a = P(k / 6, 0), b = P(k / 6, 1); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); a = P(0, k / 6); b = P(1, k / 6); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
      const i = 0.17;
      const x0 = W ? 0 : i, x1 = E ? 1 : 1 - i, y0 = N ? 0 : i, y1 = So ? 1 : 1 - i;
      // kerb stones
      this.poly(ctx, [P(x0 - (W ? 0 : 0.03), y0 - (N ? 0 : 0.03)), P(x1 + (E ? 0 : 0.03), y0 - (N ? 0 : 0.03)), P(x1 + (E ? 0 : 0.03), y1 + (So ? 0 : 0.03)), P(x0 - (W ? 0 : 0.03), y1 + (So ? 0 : 0.03))], '#9aa0a8');
      const a = P(x0, y0), b = P(x1, y1);
      const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, '#5f666f'); g.addColorStop(1, '#4f555d');
      this.poly(ctx, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], g);
      // asphalt grain
      for (let k = 0; k < 26; k++) {
        const q = P(x0 + ((k * 0.37) % 1) * (x1 - x0), y0 + ((k * 0.61) % 1) * (y1 - y0));
        ctx.fillStyle = k % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.12)'; ctx.fillRect(q[0], q[1], 1.2, 0.8);
      }
      const line = (p1, p2, col, wd, dash) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(...P(...p1)); ctx.lineTo(...P(...p2)); ctx.stroke(); ctx.setLineDash([]); };
      // white edge lines along kerbs
      if (!W) line([i + 0.04, y0], [i + 0.04, y1], 'rgba(255,255,255,.55)', 0.7);
      if (!E) line([1 - i - 0.04, y0], [1 - i - 0.04, y1], 'rgba(255,255,255,.55)', 0.7);
      if (!N) line([x0, i + 0.04], [x1, i + 0.04], 'rgba(255,255,255,.55)', 0.7);
      if (!So) line([x0, 1 - i - 0.04], [x1, 1 - i - 0.04], 'rgba(255,255,255,.55)', 0.7);
      const xs = (E || W) && !(N || So), ys = (N || So) && !(E || W);
      if (xs) line([0, 0.5], [1, 0.5], '#f2cf55', 1.3, [4, 4]);
      else if (ys) line([0.5, 0], [0.5, 1], '#f2cf55', 1.3, [4, 4]);
      const n = (N ? 1 : 0) + (E ? 1 : 0) + (So ? 1 : 0) + (W ? 1 : 0);
      if (n >= 3) {
        for (let k = 0; k < 4; k++) {
          const t = 0.24 + k * 0.15;
          if (E) this.poly(ctx, [P(0.86, t), P(0.96, t), P(0.96, t + 0.07), P(0.86, t + 0.07)], 'rgba(255,255,255,.8)');
          if (So) this.poly(ctx, [P(t, 0.86), P(t + 0.07, 0.86), P(t + 0.07, 0.96), P(t, 0.96)], 'rgba(255,255,255,.8)');
        }
      }
      // manhole
      if ((mask * 7) % 5 === 1) { const c = P(0.62, 0.38); ctx.fillStyle = '#3f444a'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 3.6, 1.8, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.stroke(); }
    });
  };

  /* ---------- natural grass ---------- */
  Render.makeTextures = function () {
    const Sc = 1.5;
    const mk = (base, dark, light, tuft, flowers) => {
      const c = document.createElement('canvas');
      c.width = CHUNK * TW * Sc; c.height = CHUNK * TH * Sc;
      const ctx = c.getContext('2d');
      ctx.scale(Sc, Sc);
      ctx.translate(CHUNK * TW / 2, 0);
      const P = (a, b) => [(a - b) * TW / 2, (a + b) * TH / 2];
      ctx.beginPath(); ctx.moveTo(...P(0, 0)); ctx.lineTo(...P(CHUNK, 0)); ctx.lineTo(...P(CHUNK, CHUNK)); ctx.lineTo(...P(0, CHUNK)); ctx.closePath();
      ctx.fillStyle = base; ctx.fill();
      ctx.save(); ctx.clip();
      // soft organic patches instead of a checkerboard
      for (let k = 0; k < 40; k++) {
        const p = P(hash2(k, 1, 3) * CHUNK, hash2(k, 2, 5) * CHUNK);
        const r = 14 + hash2(k, 3, 7) * 40;
        const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
        const col = k % 2 ? dark : light;
        g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.5, 0, 0, 7); ctx.fill();
      }
      for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
        for (let k = 0; k < 4; k++) {
          if (hash2(x, y, k + 7) > 0.6) continue;
          const p = P(x + 0.1 + hash2(x, y, k) * 0.8, y + 0.1 + hash2(y, x, k) * 0.8);
          ctx.strokeStyle = tuft; ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(p[0] - 1.5, p[1]); ctx.lineTo(p[0] - 2.5, p[1] - 3.5); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 4.5); ctx.moveTo(p[0] + 1.5, p[1]); ctx.lineTo(p[0] + 2.5, p[1] - 3.5); ctx.stroke();
        }
        if (flowers && hash2(x, y, 99) < 0.1) {
          const p = P(x + 0.5, y + 0.5);
          ctx.fillStyle = ['#fff', '#ffe066', '#ff9ecb', '#c9a7ff'][Math.floor(hash2(x, y, 5) * 4)];
          ctx.beginPath(); ctx.arc(p[0], p[1], 1.5, 0, 7); ctx.fill();
        }
      }
      // very faint tile grid so placement stays readable
      ctx.strokeStyle = 'rgba(40,80,20,0.05)'; ctx.lineWidth = 0.6;
      for (let i = 0; i <= CHUNK; i++) { ctx.beginPath(); ctx.moveTo(...P(i, 0)); ctx.lineTo(...P(i, CHUNK)); ctx.moveTo(...P(0, i)); ctx.lineTo(...P(CHUNK, i)); ctx.stroke(); }
      ctx.restore();
      return c;
    };
    this.grassTex = mk('#8fcf6a', 'rgba(70,140,50,0.35)', 'rgba(190,235,140,0.35)', 'rgba(55,120,40,0.45)', true);
    this.lockedTex = mk('#5e9a48', 'rgba(30,70,20,0.35)', 'rgba(120,170,90,0.25)', 'rgba(20,60,15,0.5)', false);
  };
})();
