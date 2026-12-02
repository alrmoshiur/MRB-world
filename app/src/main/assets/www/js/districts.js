/* MRB World — the right building in the right place.
   Citizens (and the state) look at the neighbourhood before they choose a plot:
   • homes go where other homes, schools and shops are, away from factories;
   • factories and mines cluster in an industrial area, away from homes;
   • farms go to the edge of town, next to other farms;
   • shops, offices and services go where the customers live, near the centre;
   • schools, clinics and places of worship go into the residential areas.
   The government can also paint zones: 🏘️ homes, 🏭 industry, 🏪 shops &
   offices. Where zones are painted, citizens follow them. */
'use strict';

const ZONE_KIND = { 1: 'home', 2: 'industry', 3: 'shops' };
const ZONE_STYLE = {
  1: { icon: '🏘️', name: 'Homes', fill: '90,200,255' },
  2: { icon: '🏭', name: 'Industry', fill: '255,150,60' },
  3: { icon: '🏪', name: 'Shops & offices', fill: '190,110,255' },
};

const Districts = {
  /** what kind of neighbour a building is */
  kind(type) {
    const d = BUILDINGS[type];
    if (!d) return null;
    if (d.cat === 'house') return 'house';
    if (d.cat === 'factory' || ['mine', 'brickfield', 'cementplant'].includes(type)) return 'industry';
    if (d.cat === 'farm' || d.animal || type === 'farmplot' || type === 'field' || type === 'apiary') return 'farm';
    if (d.cat === 'business') return 'shop';
    if (d.cat === 'community' || ['school', 'hospital', 'library', 'clinic', 'mosque'].includes(type)) return 'civic';
    if (d.cat === 'decor') return 'park';
    return null;
  },
  /** how much of each kind is nearby, for every tile (cached for the month) */
  map() {
    const key = Life.month() + ':' + Game.s.buildings.length;
    if (this._m && this._key === key) return this._m;
    const R = 6, N = MAP * MAP;
    const m = { house: new Float32Array(N), industry: new Float32Array(N), farm: new Float32Array(N), shop: new Float32Array(N), civic: new Float32Array(N), park: new Float32Array(N) };
    for (const b of Game.s.buildings) {
      const k = this.kind(b.type);
      if (!k) continue;
      const d = BUILDINGS[b.type], arr = m[k];
      const cx = b.gx + d.w / 2, cy = b.gy + d.h / 2, wgt = k === 'farm' && b.type === 'field' ? 0.3 : Math.min(9, d.w * d.h) / 4;
      for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(MAP, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(MAP, cx + R); x++) {
        const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (dist < R) arr[y * MAP + x] += wgt * (1 - dist / R);
      }
    }
    this._m = m; this._key = key;
    return m;
  },
  zones() {
    const z = Game.s.zones || {};
    // counting the zones is slow: do it at most twice a second
    const now = Date.now();
    if (this._zk !== z || now - (this._zt || 0) > 500) {
      this._zt = now;
      const has = { 1: false, 2: false, 3: false };
      for (const k in z) has[z[k]] = true;
      this._zk = z; this._zn = Object.keys(z).length; this._has = has;
    }
    return { z, has: this._has };
  },
  /** may this kind of building stand on this tile, given the painted zones? */
  allowed(type, i) {
    const { z, has } = this.zones();
    if (!this._zn) return true;
    const v = z[i] || 0, k = this.kind(type);
    if (k === 'house') return has[1] ? v === 1 : v !== 2;
    if (k === 'industry') return has[2] ? v === 2 : v !== 1 && v !== 3;
    if (k === 'shop') return has[3] ? v === 3 || v === 1 : v !== 2;
    if (k === 'farm') return v !== 1 && v !== 3;
    if (k === 'civic') return v !== 2;
    return true;
  },
  /** extra "cost" of a site for this kind of building (negative = a good place) */
  score(type, gx, gy, w, h) {
    const k = this.kind(type);
    if (!k || k === 'park') return 0;
    const m = this.map();
    const i = Math.min(MAP - 1, Math.floor(gy + h / 2)) * MAP + Math.min(MAP - 1, Math.floor(gx + w / 2));
    const n = a => Math.min(3, m[a][i] / 1.5);
    const H = n('house'), I = n('industry'), F = n('farm'), S = n('shop'), C = n('civic'), P = n('park');
    const th = Game.townHall();
    const dc = th ? Math.hypot(gx - th.gx, gy - th.gy) : 0;
    let s = 0;
    if (k === 'house') s = -0.5 * H - 0.3 * C - 0.2 * S - 0.25 * P + 2.2 * I + 0.2 * F;
    // the first factory goes to the edge of town; the next ones join it in an industrial area
    else if (k === 'industry') s = -1.8 * I + 1.0 * H + 0.4 * S + 0.3 * C - (this.anyIndustry() ? 0.003 : 0.012) * dc;
    else if (k === 'farm') s = -0.5 * F + 0.6 * H + 0.6 * S + 0.3 * I - 0.02 * dc;
    else if (k === 'shop') s = -0.6 * H - 0.25 * S + 0.8 * I + 0.3 * F + 0.012 * dc;
    else if (k === 'civic') s = -0.6 * H + 0.8 * I + 0.4 * F + 0.5 * C;
    // zoned land fits best
    const { z } = this.zones();
    const v = z[i] || 0;
    if (v && ZONE_KIND[v] === ({ house: 'home', industry: 'industry', shop: 'shops', civic: 'home' })[k]) s -= 0.8;
    return s * Life.landPrice() * w * h * 1.1;
  },
  anyIndustry() { return Game.s.buildings.some(b => this.kind(b.type) === 'industry' && b.type !== 'townhall'); },
  /** a short name for the area around a tile, for the land popover */
  areaName(x, y) {
    const { z } = this.zones();
    const v = z[y * MAP + x];
    if (v) return `${ZONE_STYLE[v].icon} ${ZONE_STYLE[v].name} zone`;
    const m = this.map(), i = y * MAP + x;
    const best = ['house', 'industry', 'farm', 'shop'].map(k => [k, m[k][i]]).sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < 1.5) return '🌱 Open land';
    return { house: '🏘️ Residential area', industry: '🏭 Industrial area', farm: '🌾 Farming area', shop: '🏪 Market area' }[best[0]];
  },
};
window.Districts = Districts;

/* ---------- zone painting: three kinds ---------- */
Object.assign(UI, {
  updateZoneBar() {
    const k = this.zoneKind || 1, st = ZONE_STYLE[k];
    this.setModebar(`<div class="lbl">${em(this.zoneErase ? '🧽' : st.icon)}<span>${this.zoneErase ? 'Erase zones' : `Paint ${st.name.toLowerCase()} zone`} · 2 fingers to move</span></div>
      <button class="rnd alt" data-act="zoneKind" title="Next zone kind">${ZONE_STYLE[k % 3 + 1].icon}</button>
      <button class="rnd alt" data-act="zoneToggle">${this.zoneErase ? '🖌️' : '🧽'}</button><button class="rnd ok" data-act="exitMode">✓</button>`);
  },
  paintZone(gx, gy) {
    if (!Game.isUnlocked(gx, gy)) return;
    const z = Game.s.zones || (Game.s.zones = {});
    const k = gy * MAP + gx;
    if (this.zoneErase) delete z[k]; else z[k] = this.zoneKind || 1;
  },
});
Object.assign(UI.acts, {
  zoneKind() { UI.zoneKind = (UI.zoneKind || 1) % 3 + 1; UI.zoneErase = false; UI.updateZoneBar(); Audio2.play('click'); },
});
(function wireDistricts() {
  // zones drawn in their own colours
  Render.drawZones = function (ctx, view) {
    const z = Game.s.zones;
    if (!z) return;
    const strong = UI.mode === 'zone';
    ctx.lineWidth = 1;
    const P = (a, b) => this.tileToWorld(a, b);
    for (const k in z) {
      const gx = k % MAP, gy = Math.floor(k / MAP);
      const w = this.tileToWorld(gx + 0.5, gy + 0.5);
      if (!this.inView(w[0], w[1], view)) continue;
      const o = Game.at(gx, gy);
      if (o && !strong) continue;
      const c = (ZONE_STYLE[z[k]] || ZONE_STYLE[1]).fill;
      ctx.fillStyle = `rgba(${c},${strong ? 0.38 : 0.16})`;
      ctx.strokeStyle = strong ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)';
      ctx.beginPath(); ctx.moveTo(...P(gx + 0.06, gy + 0.06)); ctx.lineTo(...P(gx + 0.94, gy + 0.06)); ctx.lineTo(...P(gx + 0.94, gy + 0.94)); ctx.lineTo(...P(gx + 0.06, gy + 0.94)); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  };
  // the land popover names the area
  const baseLand = UI.landPopover;
  UI.landPopover = function (gx, gy, sx, sy) {
    baseLand.call(this, gx, gy, sx, sy);
    const pop = document.getElementById('popover');
    const h = pop && pop.querySelector('h4');
    if (h && Game.isUnlocked(gx, gy)) h.insertAdjacentHTML('afterend', `<div class="muted" style="font-size:12px;margin-bottom:4px">${Districts.areaName(gx, gy)}</div>`);
  };
})();
