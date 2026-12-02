/* MRB World — supply chains that hold together.
   • Value added at home: when the town's raw materials (grain, milk, sugar,
     fruit, cotton …) are being sold abroad, a business that turns them into
     goods here (a bakery, dairy, sweet shop, juice bar, food plant, mill …)
     looks more attractive to entrepreneurs.
   • No more crowded markets: when far more of something is made than the town
     buys and it can't be sold abroad (haircuts, books …), opening yet another
     such business looks unattractive.
   • Every business panel shows its supply chain: where its inputs come from
     (made here, partly imported, missing) and how much the town buys of what
     it makes. */
'use strict';

const Supply = {
  /** made here and sold abroad: plenty, cheap inputs (0…1) */
  surplus(g) { const x = (Market.m.last || {})[g]; return x && x.exp > 0 ? Math.min(1, x.exp / Math.max(5, x.made || 1)) : 0; },
  /** much more made than bought, and nothing exported (0…2) */
  glut(g) {
    const x = (Market.m.last || {})[g];
    if (!x || !(x.made > 1)) return 0;
    const bought = x.dem || 0, extra = x.made - bought - (x.exp || 0);
    return extra > bought * 0.25 + 2 ? Math.min(2, extra / Math.max(1, bought)) : 0;
  },
  status(g) {
    const x = (Market.m.last || {})[g];
    if (!x || (x.dem < 0.3 && x.made < 0.3)) return ['⚪', 'not traded yet'];
    if (x.made < 0.3 && x.imp > 0) return ['🔴', 'all imported'];
    if (x.short > 0.15) return ['🟠', `${Math.round(x.short * 100)}% imported`];
    if (x.exp > 0) return ['🟢', 'made here, surplus sold abroad'];
    return ['🟢', 'made here'];
  },
};
window.Supply = Supply;

(function wireSupply() {
  const baseOpp = Market.opportunity;
  Market.opportunity = function (type) {
    let o = baseOpp.call(this, type);
    const R0 = RECIPE[type === 'farmplot' ? 'crops' : type];
    if (!R0 || R0.crops || !R0.out) return o;
    let glut = 0, raw = 0;
    for (const g of Object.keys(R0.out)) glut = Math.max(glut, Supply.glut(g));
    for (const g in R0.in || {}) raw = Math.max(raw, Supply.surplus(g));
    return o - glut * 1.2 + raw * 1.2;
  };
  // the supply chain card in every business panel
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt.call(this, b, ...rest);
    if (!this.panel || !b) return;
    const render = this.panel.render;
    this.panel.render = t => render(t) + UI.supplyCard(b);
    this.renderPanel(false);
  };
})();

Object.assign(UI, {
  supplyCard(b) {
    const R0 = RECIPE[b.type === 'farmplot' ? 'crops' : b.type];
    if (!R0 || !Market.m.last) return '';
    const L = Market.m.last;
    const row = (g, extra) => { const [i, t] = Supply.status(g); return `<div class="frow"><span>${GOODS[g].i} ${GOODS[g].n}</span><span>${i} ${t}${extra || ''}</span></div>`; };
    let h = '<div class="section-title">🔗 Supply chain</div><div class="card" style="text-align:left;align-items:stretch">';
    if (R0.crops) h += '<div class="muted" style="font-size:12px">Grows crops on its own land: grain, vegetables, fruit, sugarcane and cotton, sold to the town’s processors and abroad.</div>';
    else {
      const ins = Object.keys(R0.in || {});
      h += `<div class="muted" style="font-size:12px;margin-bottom:4px">${ins.length ? 'Buys its inputs from local producers first; what the town can’t supply is imported while that still pays, otherwise it makes less.' : 'Needs no raw materials: its work is the product.'}</div>`;
      if (ins.length) h += '<div class="nm" style="font-size:13px">Inputs</div>' + ins.map(g => row(g)).join('');
      h += '<div class="nm" style="font-size:13px;margin-top:4px">Makes</div>' + Object.keys(R0.out).map(g => { const x = L[g] || {}; return row(g, x.dem ? ` · town buys ${Math.round(x.dem)}, made ${Math.round(x.made || 0)}` : ''); }).join('');
      const glut = Math.max(...Object.keys(R0.out).map(g => Supply.glut(g)));
      if (glut > 0.3) h += '<div class="muted" style="font-size:12px;color:#c0392b">More is made than the town buys: prices are low and new competitors stay away.</div>';
    }
    return h + '</div>';
  },
});

/* ---------- land for businesses: an offer to an owner who isn't using it ---------- */
Object.assign(Land, {
  /** blocks of unused land that belong to one citizen, beside a road (made once a month) */
  privateCache(w, h) {
    const key = `${Life.month()}|${Game.s.buildings.length}|${Game.s.expansions}`;
    this._prc = this._prc || {};
    const k2 = w + 'x' + h, c = this._prc[k2];
    if (c && c.key === key) return c.list;
    Game.rebuildGrid();
    const g = Game.grid, a = this.arr(), LB = Game.landBox(), list = [];
    const isR = (x, y) => { if (x < 0 || y < 0 || x >= MAP || y >= MAP) return false; const o = g[y * MAP + x]; return !!o && (o.type === 'road' || o.type === 'path'); };
    for (let gy = LB.y0; gy <= LB.y1 - h; gy++) for (let gx = LB.x0; gx <= LB.x1 - w; gx++) {
      const o0 = a[gy * MAP + gx];
      if (!(o0 > 0)) continue;
      let ok = true, clear = 0;
      for (let y = gy; y < gy + h && ok; y++) for (let x = gx; x < gx + w; x++) {
        const i = y * MAP + x, o = g[i];
        if (a[i] !== o0 || (o && !this.isObstacle(o))) { ok = false; break; }
        if (o) clear += OBSTACLES[o.type].cost * 0.5;
      }
      if (!ok) continue;
      let road = false;
      for (let x = gx; x < gx + w && !road; x++) if (isR(x, gy - 1) || isR(x, gy + h)) road = true;
      for (let y = gy; y < gy + h && !road; y++) if (isR(gx - 1, y) || isR(gx + w, y)) road = true;
      if (road) list.push({ gx, gy, owner: o0, clear });
    }
    this._prc[k2] = { key, list };
    return list;
  },
  /** ask an owner to sell: investors and big land holders say yes more often */
  privatePlot(p, type) {
    const d = BUILDINGS[type];
    const fam = this.famIds(p), reserved = this.reservedTiles(), m = Life.month();
    const th = Game.townHall(), cx = th ? th.gx : MAP / 2, cy = th ? th.gy : MAP / 2;
    const cands = this.privateCache(d.w, d.h).filter(c => !c.refused && !fam.has(c.owner)).map(c => {
      for (let y = c.gy; y < c.gy + d.h; y++) for (let x = c.gx; x < c.gx + d.w; x++) { const i = y * MAP + x; if (reserved.has(i) || !Districts.allowed(type, i)) return null; }
      const o = Life.get(c.owner);
      const keen = !Life.alive(o) ? 0 : (o.invTiles > 0 ? 0.8 : this.holding(o).vacant >= 8 ? 0.55 : o.plan ? 0 : 0.25);
      return keen ? [c, o, keen, Math.hypot(c.gx - cx, c.gy - cy) + Districts.score(type, c.gx, c.gy, d.w, d.h) / Math.max(1, Life.landPrice())] : null;
    }).filter(Boolean).sort((u, v) => v[2] - u[2] || u[3] - v[3]);
    for (const [c, o, keen] of cands.slice(0, 4)) {
      // still theirs and unused?
      Game.rebuildGrid();
      let ok = true;
      for (let y = c.gy; y < c.gy + d.h && ok; y++) for (let x = c.gx; x < c.gx + d.w; x++) { const i = y * MAP + x, ob = Game.grid[i]; if (this.arr()[i] !== c.owner || (ob && !this.isObstacle(ob))) ok = false; }
      if (!ok) { c.refused = true; continue; }
      if (R.rnd() > keen) { c.refused = true; Life.addEv(o, `Turned down an offer for their land from ${Life.name(p)}`); continue; }
      // the owner agrees to sell at 30–50% above the market price
      const sale = this.sale(), mult = 1.3 + R.rnd() * 0.2;
      let cost = c.clear;
      for (let y = c.gy; y < c.gy + d.h; y++) for (let x = c.gx; x < c.gx + d.w; x++) { const i = y * MAP + x; sale[i] = Math.round(this.statePrice(x, y) * mult); cost += sale[i]; }
      this.ver++;
      Life.addEv(o, `Agreed to sell ${d.w * d.h} tiles of land to ${Life.name(p)} for a ${d.name.toLowerCase()}`);
      c.refused = true;
      return { gx: c.gx, gy: c.gy, cost, own: false, private: true };
    }
    return null;
  },
});
(function wireLandForBusiness() {
  // businesses that find no free land make an offer to a land owner
  const baseFind = Land.findPlot;
  Land.findPlot = function (p, type, opts = {}) {
    const r = baseFind.call(this, p, type, opts);
    if (r || !p || opts.ownOnly || opts.stateOnly || !BUILDINGS[type] || BUILDINGS[type].cat === 'house') return r;
    return this.privatePlot(p, type);
  };
  // investors sell sooner when the town is short of land
  const baseInvest = Life.landInvest;
  if (baseInvest) Life.landInvest = function () {
    baseInvest.call(this);
    const L = this.L, m = this.month();
    if (L.noLand == null || m - L.noLand > 3 || m % 3 !== 1) return;
    const a = Land.arr(), sale = Land.sale(), price = this.landPrice(), stamp = Gov.rate('stamp');
    for (const p of this.living) {
      if (!(p.invTiles > 0) || p.plan) continue;
      const paid = (p.invPaid || 0) / p.invTiles / (1 + stamp);
      if (price < paid * 1.05 || R.rnd() > 0.35) continue;
      let n = 0;
      const lot = Math.max(9, Math.round(p.invTiles / 4));
      for (const i of Land.tilesOwnedBy(p.id)) { if (n >= lot) break; if (sale[i] || (Game.grid && Game.grid[i])) continue; sale[i] = Math.round(Land.statePrice(i % MAP, (i / MAP) | 0) * (1.15 + R.rnd() * 0.15)); n++; }
      if (!n) continue;
      p.invTiles = Math.max(0, p.invTiles - n); Land.ver++;
      this.addNews('landsale', `${this.name(p)} put ${n} tiles of land up for sale: the town is short of land. 🏷️`, [p.id]);
    }
  };
})();
