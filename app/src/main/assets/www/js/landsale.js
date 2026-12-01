/* MRB World — citizens ask to buy government land.
   • Land the government owns (blue) can't be bought or built on by citizens.
     When a family needs a home, or someone wants to open a business, and there
     is no free land, they may ask the government to sell them one plot.
   • These requests are never approved automatically. The government decides the
     price, plot by plot: at the market price or with a mark-up for a profit.
     If the price is too high the citizen says so and names the most they can pay. */
'use strict';

const LANDBUY_MAX_PENDING = 3;

Object.assign(Life, {
  landbuyTiles(a) {
    const t = [];
    for (let y = a.gy; y < a.gy + (a.h || 2); y++) for (let x = a.gx; x < a.gx + (a.w || 2); x++) t.push([x, y]);
    return t;
  },
  /** free 2×2 government plots beside a road, nearest to the town hall first */
  govPlots(w = 2, h = 2) {
    const a = Land.arr();
    const reserved = new Set();
    for (const p of this.L.permits || []) {
      if (p.st !== 'pending' || p.gx == null || !BUILDINGS[p.type]) continue;
      const d = BUILDINGS[p.type];
      for (let y = p.gy; y < p.gy + (p.h || d.h); y++) for (let x = p.gx; x < p.gx + (p.w || d.w); x++) reserved.add(y * MAP + x);
    }
    const isR = (x, y) => { const o = Game.at(x, y); return !!o && (o.type === 'road' || o.type === 'path'); };
    const th = Game.townHall();
    const cx = th ? th.gx + 1 : MAP / 2, cy = th ? th.gy + 1 : MAP / 2;
    const out = [];
    const LB = Game.landBox();
    for (let gy = LB.y0; gy <= LB.y1 - h; gy++) for (let gx = LB.x0; gx <= LB.x1 - w; gx++) {
      let ok = true;
      for (let y = gy; y < gy + h && ok; y++) for (let x = gx; x < gx + w; x++) {
        const i = y * MAP + x, o = Game.at(x, y);
        if (a[i] !== GOV_LAND || reserved.has(i) || !Game.isUnlocked(x, y) || (o && !Land.isObstacle(o)) || (typeof Water !== 'undefined' && Water.has(x, y))) { ok = false; break; }
      }
      if (!ok) continue;
      let road = false;
      for (let x = gx; x < gx + w && !road; x++) if (isR(x, gy - 1) || isR(x, gy + h)) road = true;
      for (let y = gy; y < gy + h && !road; y++) if (isR(gx - 1, y) || isR(gx + w, y)) road = true;
      if (road) out.push({ gx, gy, d: Math.hypot(gx - cx, gy - cy) });
    }
    return out.sort((p, q) => p.d - q.d);
  },
  plotValue(gx, gy, w = 2, h = 2) {
    let v = 0;
    for (let y = gy; y < gy + h; y++) for (let x = gx; x < gx + w; x++) v += Land.statePrice(x, y);
    return Math.round(v);
  },
  /** the most this citizen will pay for the plot today */
  landbuyMax(a) {
    const p = this.get(a.by);
    if (!this.alive(p)) return 0;
    const sp = this.get(p.spouse);
    const cash = p.bal + (this.alive(sp) ? sp.bal * 0.5 : 0);
    return Math.max(0, Math.floor(Math.min(a.offer * (a.will || 1.5), cash * 0.85 / (1 + Gov.rate('stamp')))));
  },

  /* ---------- monthly: who asks for government land ---------- */
  govLandAsk() {
    const L = this.L, m = this.month();
    if (this.livingCount < 8 || m - (L.lastGovAsk ?? -99) < 3) return;
    const pend = L.permits.filter(a => a.st === 'pending' && a.kind === 'landbuy');
    if (pend.length >= LANDBUY_MAX_PENDING) return;
    // much more likely when there is no other land to buy
    const noLand = L.noLand != null && m - L.noLand < 12;
    if (R.rnd() > (noLand ? 0.3 : 0.05)) return;
    const plots = this.govPlots(2, 2);
    if (!plots.length) return;
    const stamp = Gov.rate('stamp');
    const busy = new Set();
    for (const a of L.permits) {
      if (a.kind !== 'landbuy') continue;
      if (a.st === 'pending' || (a.st === 'rejected' && m - (a.decided || 0) < 36)) { busy.add(a.by); const p = this.get(a.by); if (p && p.spouse) busy.add(p.spouse); }
    }
    const cands = [];
    for (const p of this.living) {
      const age = this.ageM(p);
      if (age < 24 * 12 || age >= 66 * 12 || p.plan || busy.has(p.id) || Land.holding(p).vacant >= 4) continue;
      this.ensureTraits && this.ensureTraits(p);
      const tr = p.tr || [50, 50, 50, 50, 50];
      let why = null, will = 1;
      if (this.needsHome(p) && (!p.spouse || p.id < p.spouse || !this.alive(this.get(p.spouse)))) { why = 'home'; will = 1.9; }
      else if (tr[0] >= 55 && this.businessesOf(p).length < 2) { why = 'biz'; will = 1.65; }
      else if ((p.cls ?? 1) >= 3) { why = 'invest'; will = 1.3; }
      if (!why) continue;
      cands.push({ p, why, will: +(will * (0.9 + R.rnd() * 0.3)).toFixed(2) });
    }
    if (!cands.length) return;
    const order = { home: 0, biz: 1, invest: 2 };
    cands.sort((x, y) => order[x.why] - order[y.why] || y.p.bal - x.p.bal);
    for (const c of cands.slice(0, 6)) {
      const plot = plots[Math.floor(R.rnd() * Math.min(5, plots.length))];
      const offer = this.plotValue(plot.gx, plot.gy);
      const p = c.p;
      const sp = this.get(p.spouse);
      const cash = p.bal + (this.alive(sp) ? sp.bal * 0.5 : 0);
      const after = c.why === 'home' ? this.buildCost('cottage') * 0.4 : c.why === 'invest' ? offer * 2 : 0;
      if (cash < offer * (1 + stamp) * 1.1 + after) continue;
      const what = { home: 'a home for the family', biz: 'a business', invest: 'building on it later' }[c.why];
      const app = {
        id: (L.permitSeq = (L.permitSeq || 0) + 1), kind: 'landbuy', type: 'cottage', why: c.why, will: c.will,
        name: `Plot for ${this.name(p)}`, inv: offer, offer, jobs: 0, by: p.id, m, st: 'pending', gx: plot.gx, gy: plot.gy, w: 2, h: 2,
      };
      L.permits.unshift(app);
      if (L.permits.length > 80) L.permits.length = 80;
      L.lastGovAsk = m;
      this.addEv(p, `Asked the government to sell a plot of government land (${what})`);
      this.addNews('permit', `${this.name(p)} asks to buy a government plot for ${what}. Market price ${tk(offer)}. 🏷️`, [p.id]);
      Events.emit('permitNew', app);
      return;
    }
  },

  /** the government sells the plot at its price; returns an error text or null */
  sellGovLand(app, price) {
    const m = this.month();
    const p = this.get(app.by);
    if (!this.alive(p)) { app.st = 'expired'; app.decided = m; return 'The applicant has passed away.'; }
    const tiles = this.landbuyTiles(app);
    for (const [x, y] of tiles) {
      const o = Game.at(x, y);
      if (Land.owner(x, y) !== GOV_LAND || (o && !Land.isObstacle(o))) { app.st = 'expired'; app.decided = m; return 'That government land has been used for something else in the meantime.'; }
    }
    price = Math.max(1, Math.round(price));
    const max = this.landbuyMax(app);
    if (price > max) {
      app.counter = max; app.tried = price;
      this.addNews('permit', `${this.name(p)} says ${tk(price)} is too much for the government plot and offers ${tk(max)}. 💬`, [p.id]);
      return `${p.fn} says ${tk(price)} is too much. The most they can pay is ${tk(max)}.`;
    }
    const stamp = price * Gov.rate('stamp');
    this.pay(p, price + stamp);
    const a = Land.arr(), sale = Land.sale();
    for (const [x, y] of tiles) { const i = y * MAP + x; a[i] = p.id; delete sale[i]; if (Game.s.lease) delete Game.s.lease[i]; }
    Land.ver++;
    Gov.collect('landSale', price, 'Government plots');
    Gov.collect('stamp', stamp);
    const st = this.L.stats; st.govLandSold = (st.govLandSold || 0) + price; st.govLandGain = (st.govLandGain || 0) + (price - app.offer);
    this.addLedger('land', p.id, 'town', price, `Government plot (${app.gx}, ${app.gy})`);
    Gov.log('🏷️', `Sold a government plot to ${this.name(p)}${price > app.offer ? ` (${tk(price - app.offer)} above market)` : ''}`, price, 'in');
    this.addEv(p, `Bought a government plot of ${tiles.length} tiles for ${tk(price)} (+ ${tk(stamp)} stamp duty)`);
    this.addNews('landsale', `The government sold a plot to ${this.name(p)} for ${tk(price)}${price > app.offer ? `, ${tk(price - app.offer)} above the market price` : ''}. 🏷️`, [p.id]);
    const ev = Land.events();
    ev.unshift({ x: app.gx, y: app.gy, w: app.w || 2, h: app.h || 2, m, by: p.id });
    if (ev.length > 24) ev.length = 24;
    app.st = 'sold'; app.price = price; app.decided = m;
    return null;
  },
});

(function wireLandSale() {
  const baseApps = Life.applications;
  Life.applications = function () { baseApps.call(this); this.govLandAsk(); };
  const baseApprove = Life.approve;
  Life.approve = function (app) {
    if (app.kind === 'landbuy') return this.sellGovLand(app, app.counter || app.offer);
    return baseApprove.call(this, app);
  };
  NEWS_ICON.sold = '🏷️';
})();

/* ---------- permits office: price buttons ---------- */
Object.assign(UI.acts, {
  landSell(d) {
    const a = (Game.s.life.permits || []).find(x => x.id === +d.id);
    if (!a || a.st !== 'pending') return;
    const price = d.p ? +d.p : Math.round(a.offer * +d.x);
    const err = Life.sellGovLand(a, price);
    if (err) { UI.toast(err, a.st === 'pending' ? '💬' : '⚠️', true); Audio2.play('error'); }
    else { UI.toast(`Plot sold for ${tk(price)}`, '🏷️'); Audio2.play('coin'); Render.burst(a.gx + 1, a.gy + 1, 'confetti', 16); }
    UI.renderPanel(false); UI.updateHUD();
  },
});
