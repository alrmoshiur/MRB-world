/* MRB World — the eye switch: hide the buildings to see the ground.
   Tap 👁️ and every house, block of flats, shop, factory and decoration
   disappears: roads, fields, water and land stay. Each hidden building leaves
   a light coloured footprint, so you can see which land is taken. Tap the
   footprint to open the building. Roads and buildings can still be built. */
'use strict';

const XRAY_FLAT = new Set(['road', 'path', 'field', 'farmplot']);

(function wireXray() {
  Render.xray = false;
  const baseDraw = Render.draw;
  Render.draw = function () {
    if (!this.xray || !Game.s) return baseDraw.call(this);
    const all = Game.s.buildings;
    this._xrayAll = all;
    Game.s.buildings = all.filter(b => XRAY_FLAT.has(b.type));
    try { return baseDraw.call(this); } finally { Game.s.buildings = all; this._xrayAll = null; }
  };
  const baseFlat = Render.drawFlat;
  Render.drawFlat = function (ctx, view) {
    baseFlat.call(this, ctx, view);
    if (this.xray && this._xrayAll) this.drawFootprints(ctx, view, this._xrayAll);
  };
  Render.drawFootprints = function (ctx, view, all) {
    const z = this.cam.zoom;
    for (const b of all) {
      if (XRAY_FLAT.has(b.type)) continue;
      const d = BUILDINGS[b.type];
      if (!d) continue;
      const c = this.tileToWorld(b.gx + d.w / 2, b.gy + d.h / 2);
      if (!this.inView(c[0], c[1], view, 80, 80)) continue;
      const cat = d.cat;
      const col = cat === 'house' ? '74,144,226' : cat === 'decor' ? '76,175,80' : b.priv ? '245,166,35' : '142,68,173';
      const P = (x, y) => this.tileToWorld(x, y);
      const i = 0.06;
      const pts = [P(b.gx + i, b.gy + i), P(b.gx + d.w - i, b.gy + i), P(b.gx + d.w - i, b.gy + d.h - i), P(b.gx + i, b.gy + d.h - i)];
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(pts[k][0], pts[k][1]); ctx.closePath();
      ctx.fillStyle = `rgba(${col},${b.cons !== undefined ? 0.18 : 0.3})`; ctx.fill();
      ctx.setLineDash(b.cons !== undefined ? [4, 3] : []);
      ctx.strokeStyle = `rgba(${col},0.85)`; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.setLineDash([]);
      if (z > 0.55 && cat !== 'decor') {
        const icon = b.cons !== undefined ? '🚧' : cat === 'house' ? '🏠' : b.type === 'townhall' ? '🏛️' : b.priv ? '🏪' : '🏢';
        const em = Sprites.emoji(icon, 14);
        const s = em.width / 1.3 * (d.w > 1 ? 1.2 : 0.9) * 1.3;
        ctx.globalAlpha = 0.85; ctx.drawImage(em, c[0] - s / 2, c[1] - s / 2, s, s); ctx.globalAlpha = 1;
      }
    }
  };
})();

Object.assign(UI, {
  setXray(on) {
    Render.xray = !!on;
    const btn = document.getElementById('btn-xray');
    if (btn) {
      btn.classList.toggle('active', Render.xray);
      btn.querySelector('span').textContent = Render.xray ? '🙈' : '👁️';
      btn.querySelector('em').textContent = Render.xray ? 'Show' : 'Hide';
      btn.setAttribute('aria-pressed', Render.xray ? 'true' : 'false');
    }
  },
  toggleXray() {
    this.setXray(!Render.xray);
    Audio2.play('click');
    this.toast(Render.xray ? 'Buildings hidden: roads and land are visible. Tap a footprint to open a building.' : 'Buildings are visible again', Render.xray ? '🙈' : '👁️');
  },
});

(function addXrayButton() {
  const left = document.getElementById('hud-left');
  if (!left || document.getElementById('btn-xray')) return;
  const b = document.createElement('button');
  b.className = 'rbtn small'; b.id = 'btn-xray'; b.setAttribute('aria-label', 'Hide or show buildings'); b.setAttribute('aria-pressed', 'false');
  b.innerHTML = '<span>👁️</span><em>Hide</em>';
  b.onclick = () => UI.toggleXray();
  left.appendChild(b);
})();
