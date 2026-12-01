/* MRB World — procedural sprite art (isometric). All art is drawn in code. */
'use strict';

const SPR_SCALE = 2; // sprites are pre-rendered at 2x for crisp zoom
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Android Emoji",sans-serif';

const Sprites = {
  cache: {},
  emojiCache: {},

  /* iso projection in local tile units; z in px */
  P(x, y, z = 0) { return [(x - y) * TW / 2, (x + y) * TH / 2 - z]; },

  poly(ctx, pts, fill, stroke, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  },

  shade(hex, amt) { // amt -1..1
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(ch => ch + ch).join('');
    let r = parseInt(c.substr(0, 2), 16), g = parseInt(c.substr(2, 2), 16), b = parseInt(c.substr(4, 2), 16);
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  },

  /* box from (x0,y0) to (x1,y1) tile units, z0..z1 px */
  box(ctx, x0, y0, x1, y1, z0, z1, col, opts = {}) {
    const P = this.P.bind(this);
    const left = opts.left || this.shade(col, 0.08);
    const right = opts.right || this.shade(col, -0.18);
    const top = opts.top || this.shade(col, 0.25);
    const line = opts.line === undefined ? 'rgba(60,40,30,0.35)' : opts.line;
    this.poly(ctx, [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], left, line);
    this.poly(ctx, [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], right, line);
    if (!opts.noTop) this.poly(ctx, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top, line);
  },

  /* gable roof over box; axis 'x' => ridge runs along x */
  gable(ctx, x0, y0, x1, y1, z, rh, col, wallCol, axis = 'x', o = 0.12) {
    const P = this.P.bind(this);
    const line = 'rgba(50,30,20,0.4)';
    const dark = this.shade(col, -0.22), light = this.shade(col, 0.12);
    if (axis === 'x') {
      const ym = (y0 + y1) / 2;
      x0 -= o; x1 += o; y0 -= o; y1 += o;
      this.poly(ctx, [P(x0, y0, z), P(x1, y0, z), P(x1, ym, z + rh), P(x0, ym, z + rh)], dark, line);
      this.poly(ctx, [P(x1 - o, y0 + o, z), P(x1 - o, y1 - o, z), P(x1 - o, ym, z + rh)], this.shade(wallCol, -0.12), line);
      this.poly(ctx, [P(x0, y1, z), P(x1, y1, z), P(x1, ym, z + rh), P(x0, ym, z + rh)], light, line);
      // shingle lines
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const t = i / 4, yy = y1 + (ym - y1) * t, zz = z + rh * t;
        const a = P(x0, yy, zz), b = P(x1, yy, zz);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    } else {
      const xm = (x0 + x1) / 2;
      x0 -= o; x1 += o; y0 -= o; y1 += o;
      this.poly(ctx, [P(x0, y0, z), P(x0, y1, z), P(xm, y1, z + rh), P(xm, y0, z + rh)], dark, line);
      this.poly(ctx, [P(x0 + o, y1 - o, z), P(x1 - o, y1 - o, z), P(xm, y1 - o, z + rh)], this.shade(wallCol, 0.05), line);
      this.poly(ctx, [P(x1, y0, z), P(x1, y1, z), P(xm, y1, z + rh), P(xm, y0, z + rh)], this.shade(col, -0.05), line);
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const t = i / 4, xx = x1 + (xm - x1) * t, zz = z + rh * t;
        const a = P(xx, y0, zz), b = P(xx, y1, zz);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    }
  },

  /* rectangle on the front-left face (y = const), u along x, v = z */
  rectY(ctx, y, xa, xb, za, zb, fill, stroke) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(xa, y, za), P(xb, y, za), P(xb, y, zb), P(xa, y, zb)], fill, stroke || 'rgba(0,0,0,0.25)');
  },
  /* rectangle on the front-right face (x = const), u along y */
  rectX(ctx, x, ya, yb, za, zb, fill, stroke) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(x, ya, za), P(x, yb, za), P(x, yb, zb), P(x, ya, zb)], fill, stroke || 'rgba(0,0,0,0.25)');
  },
  windowY(ctx, y, xc, zc, w = 0.32, h = 12) {
    this.rectY(ctx, y, xc - w / 2 - 0.04, xc + w / 2 + 0.04, zc - h / 2 - 2, zc + h / 2 + 2, '#fff');
    this.rectY(ctx, y, xc - w / 2, xc + w / 2, zc - h / 2, zc + h / 2, '#7cc4ef');
    this.rectY(ctx, y, xc - w / 2, xc - w / 2 + w * 0.4, zc, zc + h / 2, 'rgba(255,255,255,0.55)', 'transparent');
  },
  windowX(ctx, x, yc, zc, w = 0.32, h = 12) {
    this.rectX(ctx, x, yc - w / 2 - 0.04, yc + w / 2 + 0.04, zc - h / 2 - 2, zc + h / 2 + 2, '#fff');
    this.rectX(ctx, x, yc - w / 2, yc + w / 2, zc - h / 2, zc + h / 2, '#5aa6d6');
  },
  doorY(ctx, y, xc, w = 0.36, h = 18, col = '#8a5a3c') {
    this.rectY(ctx, y, xc - w / 2 - 0.04, xc + w / 2 + 0.04, 0, h + 2, '#f4efe6');
    this.rectY(ctx, y, xc - w / 2, xc + w / 2, 0, h, col);
    const P = this.P(xc + w / 4, y, h / 2);
    ctx.fillStyle = '#ffd34d'; ctx.beginPath(); ctx.arc(P[0], P[1], 1.5, 0, 7); ctx.fill();
  },
  awningY(ctx, y, xa, xb, z, depth, c1, c2) {
    const n = Math.max(3, Math.round((xb - xa) / 0.25));
    const P = this.P.bind(this);
    for (let i = 0; i < n; i++) {
      const a = xa + (xb - xa) * i / n, b = xa + (xb - xa) * (i + 1) / n;
      this.poly(ctx, [P(a, y, z), P(b, y, z), P(b, y + depth, z - 8), P(a, y + depth, z - 8)], i % 2 ? c1 : c2, 'rgba(0,0,0,0.15)');
    }
    // scallops
    for (let i = 0; i < n; i++) {
      const a = xa + (xb - xa) * (i + 0.5) / n;
      const p = P(a, y + depth, z - 8);
      ctx.fillStyle = i % 2 ? c1 : c2;
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.2, 0, Math.PI); ctx.fill();
    }
  },
  sign(ctx, x, y, z, emoji, r = 11) {
    const p = this.P(x, y, z);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#c9a26b'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7); ctx.stroke();
    ctx.font = `${Math.round(r * 1.25)}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, p[0], p[1] + 1);
  },
  shadow(ctx, w, h, a = 0.18) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(-0.05, -0.05), P(w + 0.12, -0.05), P(w + 0.12, h + 0.12), P(-0.05, h + 0.12)], `rgba(30,60,20,${a})`);
  },
  pad(ctx, w, h, col, inset = 0.04) {
    const P = this.P.bind(this);
    this.poly(ctx, [P(inset, inset), P(w - inset, inset), P(w - inset, h - inset), P(inset, h - inset)], col, 'rgba(0,0,0,0.12)');
  },

  /* ----------- sprite factory ----------- */
  make(key, w, h, height, draw) {
    if (this.cache[key]) return this.cache[key];
    const pad = 8;
    const left = -h * TW / 2 - pad, right = w * TW / 2 + pad;
    const top = -height - pad, bottom = (w + h) * TH / 2 + pad;
    const c = document.createElement('canvas');
    c.width = Math.ceil((right - left) * SPR_SCALE);
    c.height = Math.ceil((bottom - top) * SPR_SCALE);
    const ctx = c.getContext('2d');
    ctx.scale(SPR_SCALE, SPR_SCALE);
    ctx.translate(-left, -top);
    ctx.lineJoin = 'round';
    draw(ctx);
    // trim transparent margins so drawing touches as few pixels as possible
    let tx0 = 0, ty0 = 0, out = c;
    try {
      const data = ctx.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let y = 0; y < c.height; y++) {
        const row = y * c.width * 4;
        for (let x = 0; x < c.width; x++) {
          if (data[row + x * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
      }
      if (x1 >= x0) {
        x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2);
        x1 = Math.min(c.width - 1, x1 + 2); y1 = Math.min(c.height - 1, y1 + 2);
        out = document.createElement('canvas');
        out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
        out.getContext('2d').drawImage(c, -x0, -y0);
        tx0 = x0; ty0 = y0;
      }
    } catch (e) { /* tainted or unavailable: keep untrimmed */ }
    const s = { canvas: out, ox: -left - tx0 / SPR_SCALE, oy: -top - ty0 / SPR_SCALE, w: out.width / SPR_SCALE, h: out.height / SPR_SCALE };
    this.cache[key] = s;
    return s;
  },

  emoji(e, px) {
    const key = e + '|' + px;
    let c = this.emojiCache[key];
    if (c) return c;
    c = document.createElement('canvas');
    const s = Math.ceil(px * 1.3);
    c.width = c.height = s;
    const ctx = c.getContext('2d');
    ctx.font = `${px}px ${EMOJI_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(e, s / 2, s / 2 + px * 0.06);
    this.emojiCache[key] = c;
    return c;
  },

  /* ----------- building art ----------- */
  building(type) {
    const d = BUILDINGS[type];
    const fn = this.art[type] || this.art._generic;
    return this.make('b:' + type, d.w, d.h, 130, ctx => fn.call(this, ctx, d.w, d.h, type));
  },

  art: {
    _generic(ctx, w, h) { this.shadow(ctx, w, h); this.box(ctx, 0.3, 0.3, w - 0.3, h - 0.3, 0, 30, '#ccc'); },

    field(ctx) {
      const P = this.P.bind(this);
      this.poly(ctx, [P(0.04, 0.04), P(0.96, 0.04), P(0.96, 0.96), P(0.04, 0.96)], '#a8703f', 'rgba(70,40,15,0.5)', 1.2);
      this.poly(ctx, [P(0.1, 0.1), P(0.9, 0.1), P(0.9, 0.9), P(0.1, 0.9)], '#8d5a2e');
      ctx.strokeStyle = 'rgba(60,32,10,0.45)'; ctx.lineWidth = 1.5;
      for (let i = 1; i < 5; i++) {
        const a = P(0.12, i / 5), b = P(0.88, i / 5);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    },

    road(ctx) {
      const P = this.P.bind(this);
      this.poly(ctx, [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], '#a7a9ad');
      this.poly(ctx, [P(0.06, 0.06), P(0.94, 0.06), P(0.94, 0.94), P(0.06, 0.94)], '#b9bbbf');
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      for (let i = 0; i < 6; i++) { const p = P(0.2 + (i * 0.37) % 0.6, 0.2 + (i * 0.53) % 0.6); ctx.fillRect(p[0], p[1], 2, 1); }
    },
    path(ctx) {
      const P = this.P.bind(this);
      this.poly(ctx, [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], '#cdb89a');
      const cols = ['#e2d2b8', '#d6c3a3', '#efe3cf', '#c9b291'];
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
        const x0 = x / 3 + 0.03 + (y % 2) * 0.02, y0 = y / 3 + 0.03;
        this.poly(ctx, [P(x0, y0), P(x0 + 0.28, y0), P(x0 + 0.28, y0 + 0.28), P(x0, y0 + 0.28)], cols[(x + y * 2) % 4], 'rgba(120,95,60,0.35)');
      }
    },

    cottage(ctx, w, h) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, '#9bd77a');
      const wall = '#f7e6c4';
      this.box(ctx, 0.35, 0.35, 1.75, 1.65, 0, 26, wall);
      this.doorY(ctx, 1.65, 0.8);
      this.windowY(ctx, 1.65, 1.35, 13);
      this.windowX(ctx, 1.75, 0.95, 13);
      this.box(ctx, 1.2, 0.55, 1.42, 0.77, 30, 58, '#b45a44');
      this.gable(ctx, 0.35, 0.35, 1.75, 1.65, 26, 22, '#e0574c', wall, 'x');
      // flowers by the door
      ctx.fillStyle = '#ff7eb6'; const p = this.P(0.45, 1.85); ctx.beginPath(); ctx.arc(p[0], p[1], 2.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd34d'; const q = this.P(1.2, 1.85); ctx.beginPath(); ctx.arc(q[0], q[1], 2.5, 0, 7); ctx.fill();
    },
    bungalow(ctx, w, h) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, '#9bd77a');
      const wall = '#cfe8f7';
      this.box(ctx, 0.2, 0.3, 1.8, 1.7, 0, 28, wall);
      this.doorY(ctx, 1.7, 1.0, 0.36, 18, '#3e6c8f');
      this.windowY(ctx, 1.7, 0.5, 14); this.windowY(ctx, 1.7, 1.45, 14);
      this.windowX(ctx, 1.8, 0.75, 14); this.windowX(ctx, 1.8, 1.3, 14);
      this.gable(ctx, 0.2, 0.3, 1.8, 1.7, 28, 20, '#4a5d7a', wall, 'y');
      this.box(ctx, 0.5, 0.45, 0.7, 0.65, 34, 54, '#a3a3a3');
    },
    villa(ctx, w, h) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, '#a5dd84');
      const wall = '#fde3ea';
      this.box(ctx, 0.25, 0.25, 1.75, 1.75, 0, 48, wall);
      this.doorY(ctx, 1.75, 1.0, 0.4, 19, '#7a3d57');
      this.windowY(ctx, 1.75, 0.5, 12); this.windowY(ctx, 1.75, 1.5, 12);
      this.windowY(ctx, 1.75, 0.6, 36); this.windowY(ctx, 1.75, 1.4, 36);
      this.windowX(ctx, 1.75, 0.6, 12); this.windowX(ctx, 1.75, 1.3, 12);
      this.windowX(ctx, 1.75, 0.6, 36); this.windowX(ctx, 1.75, 1.3, 36);
      // balcony
      this.box(ctx, 0.7, 1.75, 1.3, 2.0, 24, 27, '#ffffff');
      this.gable(ctx, 0.25, 0.25, 1.75, 1.75, 48, 20, '#e8823a', wall, 'x');
    },
    tower(ctx, w, h) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, '#b9c0c7');
      const wall = '#e8c9a0';
      this.box(ctx, 0.25, 0.25, 1.75, 1.75, 0, 92, wall);
      for (let f = 0; f < 4; f++) {
        const z = 14 + f * 21;
        this.windowY(ctx, 1.75, 0.55, z, 0.3, 11); this.windowY(ctx, 1.75, 1.0, z, 0.3, 11); this.windowY(ctx, 1.75, 1.45, z, 0.3, 11);
        this.windowX(ctx, 1.75, 0.55, z, 0.3, 11); this.windowX(ctx, 1.75, 1.0, z, 0.3, 11); this.windowX(ctx, 1.75, 1.45, z, 0.3, 11);
      }
      this.doorY(ctx, 1.75, 1.0, 0.4, 0.1);
      this.rectY(ctx, 1.75, 0.8, 1.2, 0, 10, '#5a3d2b');
      this.box(ctx, 0.2, 0.2, 1.8, 1.8, 92, 97, '#9a7b5c');
      this.box(ctx, 0.6, 0.6, 1.0, 1.0, 97, 108, '#7f8c96');
    },

    townhall(ctx, w, h) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, '#d9d2c2');
      const wall = '#f4f1ea';
      this.box(ctx, 0.25, 0.4, 2.75, 2.6, 0, 36, wall);
      // columns
      for (let i = 0; i < 5; i++) this.box(ctx, 0.55 + i * 0.45, 2.6, 0.67 + i * 0.45, 2.72, 0, 32, '#ffffff');
      this.box(ctx, 0.35, 2.55, 2.65, 2.8, 32, 38, '#e9e3d6');
      this.doorY(ctx, 2.6, 1.5, 0.5, 22, '#6b4a2f');
      this.windowX(ctx, 2.75, 0.9, 18); this.windowX(ctx, 2.75, 1.5, 18); this.windowX(ctx, 2.75, 2.1, 18);
      this.gable(ctx, 0.25, 0.4, 2.75, 2.6, 36, 18, '#3f7fd0', wall, 'x');
      // clock tower
      this.box(ctx, 1.15, 1.15, 1.85, 1.85, 40, 82, '#f4f1ea');
      const c = this.P(1.5, 1.85, 66);
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b4a77'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(c[0] - 4, c[1] - 2, 6, 7, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[0] - 4, c[1] - 2); ctx.lineTo(c[0] - 4, c[1] - 7); ctx.moveTo(c[0] - 4, c[1] - 2); ctx.lineTo(c[0] - 1, c[1] - 1); ctx.stroke();
      const P = this.P.bind(this);
      this.poly(ctx, [P(1.1, 1.1, 82), P(1.9, 1.1, 82), P(1.5, 1.5, 104)], '#2f69b3', 'rgba(0,0,0,.3)');
      this.poly(ctx, [P(1.9, 1.1, 82), P(1.9, 1.9, 82), P(1.5, 1.5, 104)], '#2a5c9e', 'rgba(0,0,0,.3)');
      this.poly(ctx, [P(1.1, 1.9, 82), P(1.9, 1.9, 82), P(1.5, 1.5, 104)], '#3f7fd0', 'rgba(0,0,0,.3)');
      const f = P(1.5, 1.5, 104);
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(f[0], f[1] - 18); ctx.stroke();
      ctx.fillStyle = '#ff4d5e'; ctx.beginPath(); ctx.moveTo(f[0], f[1] - 18); ctx.lineTo(f[0] + 12, f[1] - 14); ctx.lineTo(f[0], f[1] - 10); ctx.fill();
    },

    barn(ctx, w, h) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, '#c8a871');
      const wall = '#c8413a';
      this.box(ctx, 0.3, 0.3, 2.7, 2.7, 0, 38, wall);
      // big door on left face
      this.rectY(ctx, 2.7, 0.95, 2.05, 0, 28, '#8e2a25', '#fff');
      const P = this.P.bind(this);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      let a = P(0.95, 2.7, 0), b = P(2.05, 2.7, 28); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      a = P(2.05, 2.7, 0); b = P(0.95, 2.7, 28); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      this.rectX(ctx, 2.7, 1.2, 1.8, 18, 30, '#fff');
      this.rectX(ctx, 2.7, 1.28, 1.72, 20, 28, '#7a2420');
      this.gable(ctx, 0.3, 0.3, 2.7, 2.7, 38, 30, '#7d3b2a', wall, 'y');
      // hay bales
      this.box(ctx, 0.2, 2.75, 0.6, 3.0, 0, 9, '#f2cf5b');
      this.box(ctx, 2.75, 0.4, 3.0, 0.8, 0, 9, '#f2cf5b');
      this.sign(ctx, 2.7, 2.7, 58, '🌾', 10);
    },

    orders(ctx, w, h) {
      this.shadow(ctx, w, h, 0.12);
      this.pad(ctx, w, h, '#c9c0ad');
      const P = this.P.bind(this);
      // posts
      this.box(ctx, 0.5, 0.9, 0.62, 1.02, 0, 44, '#8a5a3c');
      this.box(ctx, 2.0, 0.9, 2.12, 1.02, 0, 44, '#8a5a3c');
      // board
      this.box(ctx, 0.4, 0.95, 2.25, 1.05, 18, 50, '#b27a4f');
      this.rectY(ctx, 1.05, 0.48, 2.17, 21, 47, '#d8a874');
      const notes = ['#fffbe6', '#e6f7ff', '#fff0f5', '#f0ffe6', '#fffbe6', '#e6f7ff'];
      for (let i = 0; i < 6; i++) {
        const x = 0.58 + (i % 3) * 0.52, z = 24 + Math.floor(i / 3) * 12;
        this.rectY(ctx, 1.05, x, x + 0.4, z, z + 9, notes[i], 'rgba(0,0,0,0.2)');
        const pin = P(x + 0.2, 1.05, z + 8); ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(pin[0], pin[1], 1.3, 0, 7); ctx.fill();
      }
      this.box(ctx, 0.35, 0.85, 2.3, 1.1, 50, 54, '#7d4f31');
      // truck
      this.box(ctx, 0.6, 1.45, 1.75, 1.85, 4, 22, '#2f80ed', { line: 'rgba(0,0,0,.3)' });
      this.box(ctx, 1.8, 1.45, 2.3, 1.85, 4, 18, '#f2c94c');
      this.rectX(ctx, 2.3, 1.5, 1.8, 10, 16, '#bfe6ff');
      for (const [x, y] of [[0.85, 1.85], [1.55, 1.85], [2.1, 1.85]]) {
        const p = P(x, y, 4); ctx.fillStyle = '#333'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 4, 3.4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#bbb'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 1.6, 1.4, 0, 0, 7); ctx.fill();
      }
      this.sign(ctx, 1.32, 1.0, 64, '📋', 10);
    },

    _factory(ctx, w, h, o) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, o.pad || '#d6cdbb');
      this.box(ctx, 0.3, 0.35, 2.7, 2.65, 0, o.height || 34, o.wall);
      this.doorY(ctx, 2.65, 1.5, 0.55, 20, o.door || '#7a4b2a');
      this.windowY(ctx, 2.65, 0.75, 15, 0.4, 14); this.windowY(ctx, 2.65, 2.25, 15, 0.4, 14);
      this.windowX(ctx, 2.7, 1.0, 16, 0.4, 14); this.windowX(ctx, 2.7, 2.0, 16, 0.4, 14);
      if (o.awning) this.awningY(ctx, 2.65, 0.45, 2.55, 27, 0.25, o.awning[0], o.awning[1]);
      if (o.chimney) this.box(ctx, 0.6, 0.6, 0.9, 0.9, 30, (o.height || 34) + 42, o.chimney);
      if (o.roof === 'flat') {
        this.box(ctx, 0.25, 0.3, 2.75, 2.7, o.height || 34, (o.height || 34) + 5, o.roofCol);
      } else {
        this.gable(ctx, 0.3, 0.35, 2.7, 2.65, o.height || 34, o.rh || 22, o.roofCol, o.wall, o.axis || 'x');
      }
      if (o.extra) o.extra.call(this, ctx);
      this.sign(ctx, o.sx || 2.7, o.sy || 2.65, o.sz || (o.height || 34) + 8, o.emoji, 12);
    },
    bakery(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#ffd9b0', roofCol: '#c0563b', awning: ['#ffffff', '#e74c3c'], chimney: '#9b6a50', emoji: '🍞', sx: 1.5, sy: 2.65, sz: 44 }); },
    feedmill(ctx, w, h) {
      this.art._factory.call(this, ctx, w, h, {
        wall: '#e7c48d', roofCol: '#8b5e34', emoji: '🌰', axis: 'y', sx: 2.7, sy: 1.5, sz: 30,
        extra(c) {
          // silo
          const P = this.P.bind(this);
          const base = P(0.75, 0.75, 0);
          const g = c.createLinearGradient(base[0] - 16, 0, base[0] + 16, 0);
          g.addColorStop(0, '#c9ced6'); g.addColorStop(0.5, '#f1f3f6'); g.addColorStop(1, '#9aa3ad');
          c.fillStyle = g; c.fillRect(base[0] - 15, base[1] - 74, 30, 74);
          c.beginPath(); c.ellipse(base[0], base[1], 15, 7.5, 0, 0, Math.PI); c.fill();
          c.fillStyle = '#d64d3f'; c.beginPath(); c.ellipse(base[0], base[1] - 74, 15, 7.5, 0, 0, 7); c.fill();
          c.beginPath(); c.moveTo(base[0] - 15, base[1] - 74); c.quadraticCurveTo(base[0], base[1] - 100, base[0] + 15, base[1] - 74); c.fill();
          c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 1;
          for (let i = 1; i < 5; i++) { c.beginPath(); c.ellipse(base[0], base[1] - i * 15, 15, 7.5, 0, 0, Math.PI); c.stroke(); }
        },
      });
    },
    dairy(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#ffffff', roofCol: '#4f8fd8', awning: ['#ffffff', '#4f8fd8'], emoji: '🧀', sx: 1.5, sy: 2.65, sz: 44 }); },
    sweets(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#ffd1e6', roofCol: '#e95ba0', awning: ['#ffffff', '#ff6fae'], chimney: '#c7699a', emoji: '🍭', sx: 1.5, sy: 2.65, sz: 44 }); },
    textile(ctx, w, h) {
      this.art._factory.call(this, ctx, w, h, {
        wall: '#c86b4c', roofCol: '#6c7a89', roof: 'flat', chimney: '#8a4b36', emoji: '🧵', door: '#4a3a33', height: 38, sx: 1.5, sy: 2.65, sz: 50,
        extra(c) {
          const P = this.P.bind(this);
          for (let i = 0; i < 3; i++) {
            const x0 = 0.45 + i * 0.75;
            this.poly(c, [P(x0, 0.4, 43), P(x0 + 0.7, 0.4, 43), P(x0 + 0.7, 2.6, 43), P(x0, 2.6, 58)].map((p, k) => k === 3 ? P(x0, 2.6, 43) : p), '#7e8c9b');
            this.poly(c, [P(x0, 0.4, 43), P(x0, 2.6, 43), P(x0 + 0.1, 2.6, 58), P(x0 + 0.1, 0.4, 58)], '#a9d4f5', 'rgba(0,0,0,.2)');
            this.poly(c, [P(x0 + 0.1, 0.4, 58), P(x0 + 0.1, 2.6, 58), P(x0 + 0.7, 2.6, 43), P(x0 + 0.7, 0.4, 43)], '#8695a5', 'rgba(0,0,0,.2)');
          }
        },
      });
    },
    juicebar(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#ffe28a', roofCol: '#f08a24', awning: ['#ffffff', '#4caf50'], emoji: '🧃', sx: 1.5, sy: 2.65, sz: 44 }); },
    fastfood(ctx, w, h) { this.art._factory.call(this, ctx, w, h, { wall: '#ffefc7', roofCol: '#d93a2f', roof: 'flat', awning: ['#ffd23f', '#d93a2f'], emoji: '🍔', sx: 1.5, sy: 2.65, sz: 48 }); },

    _civic(ctx, w, h, o) {
      this.shadow(ctx, w, h);
      this.pad(ctx, w, h, o.pad || '#cfd6dc');
      const hgt = o.height || 40;
      this.box(ctx, 0.3, 0.3, 2.7, 2.7, 0, hgt, o.wall);
      if (o.garage) {
        for (const x of [0.6, 1.5]) {
          this.rectY(ctx, 2.7, x, x + 0.75, 0, 24, '#f2f2f2');
          this.rectY(ctx, 2.7, x + 0.05, x + 0.7, 0, 22, o.garage);
          for (let z = 5; z < 22; z += 5) this.rectY(ctx, 2.7, x + 0.05, x + 0.7, z, z + 0.6, 'rgba(0,0,0,.2)', 'transparent');
        }
      } else {
        this.doorY(ctx, 2.7, 1.5, 0.5, 20, o.door || '#6b4a2f');
        this.windowY(ctx, 2.7, 0.75, 14, 0.4, 13); this.windowY(ctx, 2.7, 2.25, 14, 0.4, 13);
      }
      for (const z of hgt > 50 ? [14, 40] : [16]) {
        this.windowX(ctx, 2.7, 0.8, z, 0.38, 13); this.windowX(ctx, 2.7, 1.5, z, 0.38, 13); this.windowX(ctx, 2.7, 2.2, z, 0.38, 13);
      }
      if (hgt > 50) { this.windowY(ctx, 2.7, 0.75, 40, 0.4, 13); this.windowY(ctx, 2.7, 1.5, 40, 0.4, 13); this.windowY(ctx, 2.7, 2.25, 40, 0.4, 13); }
      if (o.roof === 'flat') this.box(ctx, 0.25, 0.25, 2.75, 2.75, hgt, hgt + 5, o.roofCol);
      else this.gable(ctx, 0.3, 0.3, 2.7, 2.7, hgt, o.rh || 20, o.roofCol, o.wall, o.axis || 'x');
      if (o.extra) o.extra.call(this, ctx, hgt);
      this.sign(ctx, o.sx || 1.5, o.sy || 2.7, o.sz || hgt - 8, o.emoji, 12);
    },
    school(ctx, w, h) {
      this.art._civic.call(this, ctx, w, h, {
        wall: '#d9694f', roofCol: '#5b6b7a', emoji: '📚', door: '#3f2a1f', sz: 34,
        extra(c, hgt) {
          this.box(c, 1.25, 1.25, 1.75, 1.75, hgt + 6, hgt + 34, '#f1e3c8');
          const P = this.P.bind(this);
          const t = P(1.5, 1.5, hgt + 52);
          this.poly(c, [P(1.2, 1.75, hgt + 34), P(1.8, 1.75, hgt + 34), t], '#5b6b7a');
          this.poly(c, [P(1.8, 1.2, hgt + 34), P(1.8, 1.75, hgt + 34), t], '#4a5866');
          const bell = P(1.5, 1.75, hgt + 22); c.fillStyle = '#f2c94c'; c.beginPath(); c.arc(bell[0], bell[1], 4, Math.PI, 0); c.lineTo(bell[0] + 5, bell[1] + 3); c.lineTo(bell[0] - 5, bell[1] + 3); c.fill();
        },
      });
    },
    firehouse(ctx, w, h) { this.art._civic.call(this, ctx, w, h, { wall: '#e4473c', roofCol: '#5a5a5a', roof: 'flat', garage: '#f6f6f6', emoji: '🚒', sz: 34, height: 44 }); },
    police(ctx, w, h) { this.art._civic.call(this, ctx, w, h, { wall: '#7fa7d9', roofCol: '#2d4f80', emoji: '👮', sz: 32, door: '#2d4f80' }); },
    hospital(ctx, w, h) {
      this.art._civic.call(this, ctx, w, h, {
        wall: '#f7fbff', roofCol: '#9fb7c9', roof: 'flat', height: 62, emoji: '🏥', sz: 56,
        extra(c, hgt) {
          const p = this.P(2.7, 1.5, hgt - 10);
          c.fillStyle = '#e53935'; c.fillRect(p[0] - 3, p[1] - 9, 6, 18); c.fillRect(p[0] - 9, p[1] - 3, 18, 6);
        },
      });
    },
    cinema(ctx, w, h) {
      this.art._civic.call(this, ctx, w, h, {
        wall: '#6c4bb6', roofCol: '#3e2a73', roof: 'flat', height: 50, emoji: '🎬', sz: 64, door: '#2b1d52',
        extra(c, hgt) {
          this.box(c, 0.6, 2.7, 2.4, 2.95, 28, 38, '#ffcf40');
          c.fillStyle = '#fff';
          for (let i = 0; i < 9; i++) { const p = this.P(0.7 + i * 0.2, 2.95, 33); c.beginPath(); c.arc(p[0], p[1], 1.5, 0, 7); c.fill(); }
        },
      });
    },

    _pen(ctx, w, h, o) {
      const P = this.P.bind(this);
      this.poly(ctx, [P(0.05, 0.05), P(w - 0.05, 0.05), P(w - 0.05, h - 0.05), P(0.05, h - 0.05)], o.ground, 'rgba(0,0,0,.12)');
      // patches
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 6; i++) { const p = P(0.4 + (i * 0.71) % 2.2, 0.5 + (i * 1.13) % 2.0); ctx.beginPath(); ctx.ellipse(p[0], p[1], 5, 2.5, 0, 0, 7); ctx.fill(); }
      // shed at back corner
      this.box(ctx, 0.15, 0.15, 1.15, 1.0, 0, 20, o.shed);
      this.rectY(ctx, 1.0, 0.45, 0.85, 0, 13, '#5c3a22');
      this.gable(ctx, 0.15, 0.15, 1.15, 1.0, 20, 13, o.roof, o.shed, 'x', 0.08);
      // trough
      this.box(ctx, 2.2, 0.3, 2.75, 0.55, 0, 6, '#9b6a43');
      this.poly(ctx, [P(2.25, 0.34, 6), P(2.7, 0.34, 6), P(2.7, 0.5, 6), P(2.25, 0.5, 6)], o.troughFill);
    },
    _fence(ctx, w, h, back) {
      const P = this.P.bind(this);
      const col = '#f4f1ea', dark = '#c9c2b2';
      const rails = (a, b) => {
        for (const z of [5, 10]) {
          ctx.strokeStyle = dark; ctx.lineWidth = 2.2;
          ctx.beginPath(); const p = P(a[0], a[1], z), q = P(b[0], b[1], z); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
          ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
        }
      };
      const post = (x, y) => { const p = P(x, y, 0); ctx.fillStyle = dark; ctx.fillRect(p[0] - 1.6, p[1] - 13, 3.2, 13); ctx.fillStyle = col; ctx.fillRect(p[0] - 1.2, p[1] - 13, 2, 12); };
      const e = 0.05;
      if (back) {
        rails([e, e], [w - e, e]); rails([e, e], [e, h - e]);
        for (let i = 0; i <= w * 2; i++) post(e + (w - 2 * e) * i / (w * 2), e);
        for (let i = 1; i <= h * 2; i++) post(e, e + (h - 2 * e) * i / (h * 2));
      } else {
        rails([e, h - e], [w - e, h - e]); rails([w - e, e], [w - e, h - e]);
        for (let i = 0; i <= w * 2; i++) post(e + (w - 2 * e) * i / (w * 2), h - e);
        for (let i = 0; i < h * 2; i++) post(w - e, e + (h - 2 * e) * i / (h * 2));
      }
    },
    coop(ctx, w, h) { this.art._pen.call(this, ctx, w, h, { ground: '#d9c08a', shed: '#f2d7a0', roof: '#c0563b', troughFill: '#f2cf5b' }); this.art._fence.call(this, ctx, w, h, true); },
    cowshed(ctx, w, h) { this.art._pen.call(this, ctx, w, h, { ground: '#86c96a', shed: '#e8e2d3', roof: '#8e3b2f', troughFill: '#7cc576' }); this.art._fence.call(this, ctx, w, h, true); },
    sheepfold(ctx, w, h) { this.art._pen.call(this, ctx, w, h, { ground: '#9fd67e', shed: '#c7a67f', roof: '#5d6c7b', troughFill: '#a7e3a0' }); this.art._fence.call(this, ctx, w, h, true); },

    tree(ctx) { this.treeArt(ctx, 0.5, 0.5, 1, '#4fae3b'); },
    pine(ctx) { this.pineArt(ctx, 0.5, 0.5, 1); },
    bush(ctx) {
      this.shadow(ctx, 1, 1, 0.12);
      const p = this.P(0.5, 0.5, 0);
      const g = ctx.createRadialGradient(p[0] - 5, p[1] - 14, 2, p[0], p[1] - 8, 20);
      g.addColorStop(0, '#7fd46a'); g.addColorStop(1, '#2f8a2b');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(p[0], p[1] - 8, 20, 13, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(0,60,0,.3)'; ctx.stroke();
    },
    flowers(ctx) {
      const P = this.P.bind(this);
      this.poly(ctx, [P(0.08, 0.08), P(0.92, 0.08), P(0.92, 0.92), P(0.08, 0.92)], '#7a5230');
      this.poly(ctx, [P(0.14, 0.14), P(0.86, 0.14), P(0.86, 0.86), P(0.14, 0.86)], '#5d3c22');
      const cols = ['#ff5d8f', '#ffd23f', '#ff8c42', '#c77dff', '#ff4d6d', '#ffffff'];
      for (let i = 0; i < 9; i++) {
        const x = 0.25 + (i % 3) * 0.25, y = 0.25 + Math.floor(i / 3) * 0.25;
        const p = P(x, y, 0);
        ctx.strokeStyle = '#2e8b2e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 7); ctx.stroke();
        ctx.fillStyle = cols[i % cols.length]; ctx.beginPath(); ctx.arc(p[0], p[1] - 8, 3.2, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.arc(p[0] - 1, p[1] - 9, 1, 0, 7); ctx.fill();
      }
    },
    lamp(ctx) {
      const p = this.P(0.5, 0.5, 0);
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 7, 3.5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#39424e'; ctx.fillRect(p[0] - 1.5, p[1] - 44, 3, 44); ctx.fillRect(p[0] - 4, p[1] - 4, 8, 4);
      ctx.fillStyle = '#39424e'; ctx.beginPath(); ctx.moveTo(p[0] - 6, p[1] - 44); ctx.lineTo(p[0] + 6, p[1] - 44); ctx.lineTo(p[0] + 3, p[1] - 54); ctx.lineTo(p[0] - 3, p[1] - 54); ctx.fill();
      ctx.fillStyle = '#ffe58a'; ctx.fillRect(p[0] - 4, p[1] - 52, 8, 7);
    },
    bench(ctx) {
      this.box(ctx, 0.2, 0.45, 0.8, 0.65, 6, 9, '#b07a4a');
      this.box(ctx, 0.2, 0.3, 0.8, 0.38, 9, 20, '#b07a4a');
      this.box(ctx, 0.22, 0.47, 0.28, 0.62, 0, 6, '#3d3d3d');
      this.box(ctx, 0.72, 0.47, 0.78, 0.62, 0, 6, '#3d3d3d');
    },
    fountain(ctx, w, h) {
      this.pad(ctx, w, h, '#d8d2c4');
      const p = this.P(1, 1, 0);
      ctx.fillStyle = '#b9b2a3'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 46, 23, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e9e4d8'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 8, 46, 23, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#d1cabb'; ctx.fillRect(p[0] - 46, p[1] - 8, 92, 8);
      ctx.fillStyle = '#e9e4d8'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 8, 46, 23, 0, 0, Math.PI); ctx.fill();
      const g = ctx.createRadialGradient(p[0], p[1] - 10, 4, p[0], p[1] - 10, 40);
      g.addColorStop(0, '#9be3ff'); g.addColorStop(1, '#3aa3e0');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 9, 39, 19, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#e9e4d8'; ctx.fillRect(p[0] - 4, p[1] - 34, 8, 26);
      ctx.beginPath(); ctx.ellipse(p[0], p[1] - 34, 13, 6, 0, 0, 7); ctx.fill();
    },
    pond(ctx, w, h) {
      const p = this.P(1, 1, 0);
      ctx.fillStyle = '#7fbf5a'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 56, 27, 0, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(p[0] - 10, p[1] - 4, 4, p[0], p[1], 50);
      g.addColorStop(0, '#8fdcff'); g.addColorStop(1, '#2f8fd0');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1], 48, 22, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#4caf50';
      for (const [dx, dy] of [[-30, -6], [26, 8], [10, -12]]) { ctx.beginPath(); ctx.ellipse(p[0] + dx, p[1] + dy, 7, 3.5, 0.3, 0, 6); ctx.fill(); }
      ctx.strokeStyle = '#3b7d2a'; ctx.lineWidth = 1.5;
      for (let i = 0; i < 5; i++) { const x = p[0] + 36 + i * 3, y = p[1] - 6 + i * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 1, y - 16); ctx.stroke(); }
    },
    statue(ctx, w, h) {
      this.pad(ctx, w, h, '#d8d2c4');
      this.box(ctx, 0.55, 0.55, 1.45, 1.45, 0, 18, '#c7c0b2');
      this.box(ctx, 0.7, 0.7, 1.3, 1.3, 18, 24, '#ddd6c8');
      const p = this.P(1, 1, 24);
      const g = ctx.createLinearGradient(p[0] - 10, 0, p[0] + 10, 0);
      g.addColorStop(0, '#f7d774'); g.addColorStop(1, '#c79a2a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(p[0] - 9, p[1]); ctx.lineTo(p[0] - 6, p[1] - 30); ctx.lineTo(p[0] + 6, p[1] - 30); ctx.lineTo(p[0] + 9, p[1]); ctx.fill();
      ctx.beginPath(); ctx.arc(p[0], p[1] - 36, 6, 0, 7); ctx.fill();
      ctx.fillRect(p[0] + 5, p[1] - 44, 3, 16);
      ctx.fillRect(p[0] - 8, p[1] - 47, 16, 4); ctx.fillRect(p[0] - 5, p[1] - 55, 10, 9);
    },
    windmill(ctx, w, h) {
      this.pad(ctx, w, h, '#9bd77a');
      const p = this.P(1, 1, 0);
      ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 30, 14, 0, 0, 7); ctx.fill();
      const g = ctx.createLinearGradient(p[0] - 22, 0, p[0] + 22, 0);
      g.addColorStop(0, '#fff8ea'); g.addColorStop(1, '#d9ccb2');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(p[0] - 22, p[1]); ctx.lineTo(p[0] - 14, p[1] - 70); ctx.lineTo(p[0] + 14, p[1] - 70); ctx.lineTo(p[0] + 22, p[1]); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p[0], p[1], 22, 9, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#a94438'; ctx.beginPath(); ctx.moveTo(p[0] - 18, p[1] - 68); ctx.lineTo(p[0], p[1] - 92); ctx.lineTo(p[0] + 18, p[1] - 68); ctx.fill();
      ctx.fillStyle = '#6b4a2f'; ctx.fillRect(p[0] - 6, p[1] - 16, 12, 16);
      ctx.fillStyle = '#7cc4ef'; ctx.fillRect(p[0] - 4, p[1] - 48, 8, 8);
    },
    gazebo(ctx, w, h) {
      this.pad(ctx, w, h, '#e6dccb');
      const P = this.P.bind(this);
      for (const [x, y] of [[0.4, 0.4], [1.6, 0.4], [1.6, 1.6], [0.4, 1.6]]) this.box(ctx, x - 0.05, y - 0.05, x + 0.05, y + 0.05, 0, 36, '#ffffff');
      this.box(ctx, 0.3, 0.3, 1.7, 1.7, 0, 4, '#d2b48c', { noTop: false });
      const t = P(1, 1, 64);
      this.poly(ctx, [P(0.2, 1.8, 36), P(1.8, 1.8, 36), t], '#4fa36b', 'rgba(0,0,0,.25)');
      this.poly(ctx, [P(1.8, 0.2, 36), P(1.8, 1.8, 36), t], '#3c8656', 'rgba(0,0,0,.25)');
      ctx.fillStyle = '#f2c94c'; ctx.beginPath(); ctx.arc(t[0], t[1] - 2, 3, 0, 7); ctx.fill();
    },
  },

  treeArt(ctx, x, y, s, col, seed = 0) {
    const p = this.P(x, y, 0);
    ctx.fillStyle = 'rgba(20,60,10,.2)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 16 * s, 8 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#7a4e2d'; ctx.fillRect(p[0] - 2.5 * s, p[1] - 16 * s, 5 * s, 16 * s);
    const blobs = [[0, -30, 15], [-9, -22, 11], [9, -22, 11], [0, -40, 10]];
    for (const [dx, dy, r] of blobs) {
      const cx = p[0] + dx * s, cy = p[1] + dy * s;
      const g = ctx.createRadialGradient(cx - r * s * 0.4, cy - r * s * 0.4, 1, cx, cy, r * s);
      g.addColorStop(0, this.shade(col, 0.3)); g.addColorStop(1, this.shade(col, -0.25 - seed * 0.1));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, 7); ctx.fill();
    }
  },
  pineArt(ctx, x, y, s, col = '#2f8f4e') {
    const p = this.P(x, y, 0);
    ctx.fillStyle = 'rgba(20,60,10,.2)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 13 * s, 6.5 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b4226'; ctx.fillRect(p[0] - 2 * s, p[1] - 10 * s, 4 * s, 10 * s);
    for (let i = 0; i < 3; i++) {
      const by = p[1] - (8 + i * 12) * s, hw = (16 - i * 4) * s;
      ctx.fillStyle = this.shade(col, -0.1 + i * 0.08);
      ctx.beginPath(); ctx.moveTo(p[0] - hw, by); ctx.lineTo(p[0], by - 20 * s); ctx.lineTo(p[0] + hw, by); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath(); ctx.moveTo(p[0] - hw, by); ctx.lineTo(p[0], by - 20 * s); ctx.lineTo(p[0] - hw * 0.2, by); ctx.closePath(); ctx.fill();
    }
  },

  obstacle(type) {
    return this.make('o:' + type, 1, 1, 70, ctx => {
      const p = this.P(0.5, 0.5, 0);
      if (type === 'oldtree') this.treeArt(ctx, 0.5, 0.5, 1.15, '#3f8f35', 1);
      else if (type === 'rock') {
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 20, 9, 0, 0, 7); ctx.fill();
        const g = ctx.createLinearGradient(p[0] - 18, p[1] - 26, p[0] + 18, p[1]);
        g.addColorStop(0, '#c4c8cc'); g.addColorStop(1, '#7b8288');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(p[0] - 19, p[1] - 2); ctx.lineTo(p[0] - 14, p[1] - 18); ctx.lineTo(p[0] - 2, p[1] - 26); ctx.lineTo(p[0] + 12, p[1] - 20); ctx.lineTo(p[0] + 19, p[1] - 4); ctx.lineTo(p[0] + 4, p[1] + 4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.moveTo(p[0] - 12, p[1] - 17); ctx.lineTo(p[0] - 2, p[1] - 24); ctx.lineTo(p[0] - 4, p[1] - 14); ctx.fill();
        ctx.fillStyle = '#62a83f'; ctx.beginPath(); ctx.ellipse(p[0] + 10, p[1] - 1, 6, 3, 0, 0, 7); ctx.fill();
      } else if (type === 'stump') {
        ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 14, 6, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#7a4e2d'; ctx.fillRect(p[0] - 10, p[1] - 12, 20, 12);
        ctx.beginPath(); ctx.ellipse(p[0], p[1], 10, 4.5, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#d4a373'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 12, 10, 4.5, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#a97142'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 12, 5, 2.2, 0, 0, 7); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 16, 7, 0, 0, 7); ctx.fill();
        for (const [dx, dy, r, c] of [[-7, -8, 9, '#5aa83f'], [7, -8, 9, '#4f9a37'], [0, -14, 10, '#6cbc4c']]) {
          ctx.fillStyle = c; ctx.beginPath(); ctx.arc(p[0] + dx, p[1] + dy, r, 0, 7); ctx.fill();
        }
        ctx.fillStyle = '#e74c3c'; for (const [dx, dy] of [[-6, -12], [5, -16], [8, -7]]) { ctx.beginPath(); ctx.arc(p[0] + dx, p[1] + dy, 1.8, 0, 7); ctx.fill(); }
      }
    });
  },

  forestTree(v) {
    return this.make('ft:' + v, 1, 1, 80, ctx => {
      if (v % 3 === 0) this.pineArt(ctx, 0.5, 0.5, 1.2, '#2a7a45');
      else this.treeArt(ctx, 0.5, 0.5, 1.1 + (v % 2) * 0.15, v % 2 ? '#3d8b32' : '#47993a', 1);
    });
  },

  /* animal drawn small, facing direction */
  animal(type) {
    return this.emoji(ANIMALS[type].icon, 40);
  },
};
