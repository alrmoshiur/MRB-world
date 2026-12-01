/* MRB World — the rich invest in land.
   Land gets dearer as the town grows (more people, more land opened, happier
   citizens). Well-off citizens know it: they buy plots as an investment,
   more eagerly when prices are rising and less when the land tax is high.
   They keep the land, pay land tax on it, build rental homes or a business
   on it, or sell it later at a profit to families who need a plot. */
'use strict';

Object.assign(Life, {
  /** how much land prices rose over the last two years (1.0 = flat) */
  landTrend() {
    const h = this.L.lpHist || [];
    return h.length ? this.landPrice() / Math.max(1, h[0]) : 1;
  },
  landInvest() {
    const L = this.L, m = this.month();
    L.lpHist = L.lpHist || [];
    L.lpHist.push(this.landPrice());
    if (L.lpHist.length > 24) L.lpHist.shift();
    if (this.livingCount < 10) return;
    const price = this.landPrice(), trend = this.landTrend(), tax = Gov.rate('land'), stamp = Gov.rate('stamp');
    // rising prices make land attractive; a high land tax on unused land does not
    const mood = R.clamp(1 + (trend - 1) * 4, 0.6, 2.5) * Math.max(0.25, 1 - tax * 6);
    let bought = 0;
    const max = 1 + Math.floor(this.livingCount / 150);
    const rich = this.living.filter(p => (p.cls ?? 1) >= 3 && this.ageM(p) >= 28 * 12 && this.ageM(p) < 72 * 12 && !p.plan && p.bal > price * 4 * 2.5 + 400);
    for (const p of rich.sort(() => R.rnd() - 0.5)) {
      if (bought >= max) break;
      const held = Land.holding(p).vacant;
      if (held >= 4 + ((p.cls ?? 1) - 2) * 8) continue;
      if (m - (p.invM ?? -99) < 12) continue;
      if (R.rnd() > 0.035 * ((p.cls ?? 1) - 1.5) * mood) continue;
      // the very rich also buy big plots, good for a factory or a block of flats
      const big = (p.cls ?? 1) >= 4 && R.rnd() < 0.4;
      const fType = big ? 'bazaar' : 'cottage', d = BUILDINGS[fType];
      const spot = Land.findPlot(p, fType, {});
      if (!spot) {
        // nothing on the market: make an owner an offer they can't refuse, or ask the government for one of its plots
        L.noLand = m;
        // speculation: cheap public land with no road yet; it gains value when the streets arrive
        const far = this.rawPlot(p, d.w, d.h);
        if (far && far.cost * (1 + stamp) <= p.bal * 0.5) {
          const paid = Land.buy(p, far.gx, far.gy, d.w, d.h, 'Land bought as an investment (no road yet)');
          p.invM = m; p.invPaid = (p.invPaid || 0) + paid; p.invTiles = (p.invTiles || 0) + d.w * d.h;
          L.stats.landInvest = (L.stats.landInvest || 0) + paid;
          this.addEv(p, `Bought ${d.w * d.h} tiles of land with no road yet for ${tk(paid)}, betting the town will grow there`);
          this.addNews('land', `${this.name(p)} bought ${d.w * d.h} tiles of land with no road yet for ${tk(paid)}, betting the town will grow there. 📈`, [p.id]);
          bought++; continue;
        }
        if (this.offerForLand(p)) { p.invM = m; bought++; continue; }
        if (this.developEstate(p)) { p.invM = m; bought++; continue; }
        if (this.askGovPlotFor && this.askGovPlotFor(p)) { p.invM = m; bought++; }
        continue;
      }
      if (spot.cost * (1 + stamp) > p.bal * 0.5) continue;
      const paid = Land.buy(p, spot.gx, spot.gy, d.w, d.h, 'Land bought as an investment');
      p.invM = m; p.invPaid = (p.invPaid || 0) + paid; p.invTiles = (p.invTiles || 0) + d.w * d.h;
      L.stats.landInvest = (L.stats.landInvest || 0) + paid;
      this.addEv(p, `Bought ${d.w * d.h} tiles of land as an investment for ${tk(paid)}${trend > 1.05 ? ' (land prices are rising)' : ''}`);
      this.addNews('land', `${this.name(p)} bought ${d.w * d.h} tiles of land as an investment for ${tk(paid)}${trend > 1.05 ? ': land prices are rising' : ''}. 📈`, [p.id]);
      bought++;
    }
    // investors take their profit when the price has gone up enough
    if (m % 3 === 0) {
      const a = Land.arr(), sale = Land.sale();
      for (const p of this.living) {
        if (!(p.invTiles > 0) || m - (p.invM ?? 0) < 24 || p.plan) continue;
        const paidPerTile = (p.invPaid || 0) / p.invTiles / (1 + stamp);
        if (price < paidPerTile * 1.25 || R.rnd() > 0.3) continue;
        let n = 0;
        for (let i = 0; i < a.length && n < 4; i++) {
          if (a[i] !== p.id || sale[i] || (Game.grid && Game.grid[i])) continue;
          sale[i] = Math.round(Land.statePrice(i % MAP, Math.floor(i / MAP)) * (1.25 + R.rnd() * 0.25)); n++;
        }
        if (!n) continue;
        p.invTiles = Math.max(0, p.invTiles - n); p.invPaid = Math.max(0, (p.invPaid || 0) * (p.invTiles / (p.invTiles + n)));
        Land.ver++;
        this.addNews('landsale', `${this.name(p)} put ${n} tiles of investment land up for sale: land is worth ${Math.round((price / Math.max(1, paidPerTile) - 1) * 100)}% more than they paid. 🏷️`, [p.id]);
      }
    }
  },
});

Object.assign(Life, {
  /** no land left: a rich investor buys the forest next to town and develops an estate */
  developEstate(p) {
    const L = this.L;
    if (L.permits.some(a => a.st === 'pending' && (a.kind === 'expand' || (a.kind === 'road' && !a.forPlot)))) return false;
    const chunks = this.buyableChunks ? this.buyableChunks() : [];
    if (!chunks.length) return false;
    const cost = Game.expandCost().coins + CHUNK * ROAD_TILE_COST;
    if (p.bal < cost * 1.25) return false;
    const th = Game.townHall(), tx = th ? th.gx : MAP / 2, ty = th ? th.gy : MAP / 2;
    chunks.sort((a, b) => Math.hypot(a[0] * CHUNK - tx, a[1] * CHUNK - ty) - Math.hypot(b[0] * CHUNK - tx, b[1] * CHUNK - ty));
    const [cx, cy] = chunks[0];
    const name = `${p.ln} Estate`;
    this.file(p, { kind: 'expand', type: 'expand', name, inv: cost, jobs: 0, cx, cy, gx: cx * CHUNK, gy: cy * CHUNK, investor: true },
      `wants to buy forest land next to town and develop ${name}: there is no land left to buy`);
    return true;
  },
  /** public land anywhere in the town, road or not (cheaper further out) */
  rawPlot(p, w, h) {
    const a = Land.arr(), LB = Game.landBox();
    const reserved = new Set();
    for (const ap of this.L.permits || []) if (ap.st === 'pending') { if (ap.tiles) for (const [x, y] of ap.tiles) reserved.add(y * MAP + x); if (ap.gx != null) for (let y = ap.gy; y < ap.gy + 3; y++) for (let x = ap.gx; x < ap.gx + 3; x++) reserved.add(y * MAP + x); }
    const th = Game.townHall(), cx = th ? th.gx + 1 : MAP / 2, cy = th ? th.gy + 1 : MAP / 2;
    let best = null;
    for (let gy = LB.y0; gy <= LB.y1 - h; gy++) for (let gx = LB.x0; gx <= LB.x1 - w; gx++) {
      let cost = 0, ok = true;
      for (let y = gy; y < gy + h && ok; y++) for (let x = gx; x < gx + w; x++) {
        const i = y * MAP + x, o = Game.at(x, y);
        if (a[i] !== 0 || reserved.has(i) || !Game.isUnlocked(x, y) || (typeof Water !== 'undefined' && Water.has(x, y)) || (o && !Land.isObstacle(o))) { ok = false; break; }
        cost += Land.statePrice(x, y) + (o ? OBSTACLES[o.type].cost * 0.5 : 0);
      }
      if (!ok) continue;
      const score = cost + Math.hypot(gx - cx, gy - cy) * 3;
      if (!best || score < best.score) best = { gx, gy, cost, score };
    }
    return best;
  },
  /** an investor offers 40–60% above the market price for a plot an ordinary family isn't using */
  offerForLand(p) {
    const a = Land.arr(), sale = Land.sale(), LB = Game.landBox();
    const isR = (x, y) => { const o = Game.at(x, y); return !!o && (o.type === 'road' || o.type === 'path'); };
    const reserved = new Set();
    for (const ap of this.L.permits || []) if (ap.st === 'pending') { if (ap.tiles) for (const [x, y] of ap.tiles) reserved.add(y * MAP + x); if (ap.gx != null) for (let y = ap.gy; y < ap.gy + 3; y++) for (let x = ap.gx; x < ap.gx + 3; x++) reserved.add(y * MAP + x); }
    let best = null;
    for (let gy = LB.y0; gy < LB.y1 - 1; gy++) for (let gx = LB.x0; gx < LB.x1 - 1; gx++) {
      const o = a[gy * MAP + gx];
      if (!(o > 0) || o === p.id || o === p.spouse) continue;
      let ok = true;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const i = (gy + dy) * MAP + gx + dx; if (a[i] !== o || sale[i] || reserved.has(i) || Game.at(gx + dx, gy + dy)) { ok = false; break; } }
      if (!ok) continue;
      let road = false;
      for (let k = 0; k < 2 && !road; k++) road = isR(gx + k, gy - 1) || isR(gx + k, gy + 2) || isR(gx - 1, gy + k) || isR(gx + 2, gy + k);
      if (!road) continue;
      const owner = this.get(o);
      if (!this.alive(owner) || owner.plan || (owner.cls ?? 1) >= 3) continue;
      const val = [[0, 0], [1, 0], [0, 1], [1, 1]].reduce((t, [dx, dy]) => t + Land.statePrice(gx + dx, gy + dy), 0);
      if (!best || val < best.val) best = { gx, gy, o, owner, val };
    }
    if (!best) return false;
    const offer = Math.round(best.val * (1.4 + R.rnd() * 0.2)), stamp = offer * Gov.rate('stamp');
    if (offer + stamp > p.bal * 0.5) return false;
    // poorer owners are keener to sell
    if (R.rnd() > ((best.owner.cls ?? 1) <= 1 ? 0.7 : 0.4)) {
      this.addEv(best.owner, `Turned down ${this.name(p)}'s offer of ${tk(offer)} for their land`);
      return false;
    }
    p.bal -= offer + stamp; Gov.collect('stamp', stamp);
    best.owner.bal += offer; best.owner.incY = (best.owner.incY || 0) + offer; best.owner.earned += offer;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) a[(best.gy + dy) * MAP + best.gx + dx] = p.id;
    Land.ver++;
    p.invPaid = (p.invPaid || 0) + offer + stamp; p.invTiles = (p.invTiles || 0) + 4;
    this.L.stats.landInvest = (this.L.stats.landInvest || 0) + offer;
    this.addLedger('land', p.id, best.owner.id, offer, 'Land bought as an investment');
    this.addEv(p, `Bought 4 tiles of land from ${this.name(best.owner)} for ${tk(offer)} as an investment`);
    this.addEv(best.owner, `Sold 4 tiles of unused land to ${this.name(p)} for ${tk(offer)}, well above the market price`);
    this.addNews('land', `${this.name(p)} paid ${this.name(best.owner)} ${tk(offer)} for a plot, ${Math.round((offer / best.val - 1) * 100)}% above the market price. 📈`, [p.id, best.owner.id]);
    const ev = Land.events(); ev.unshift({ x: best.gx, y: best.gy, w: 2, h: 2, m: this.month(), by: p.id }); if (ev.length > 24) ev.length = 24;
    return true;
  },
  /** an investor asks the government to sell one of its plots */
  askGovPlotFor(p) {
    const L = this.L;
    if (L.permits.filter(a => a.st === 'pending' && a.kind === 'landbuy').length >= 3 || L.permits.some(a => a.st === 'pending' && a.kind === 'landbuy' && a.by === p.id)) return false;
    const plots = this.govPlots(2, 2);
    if (!plots.length) return false;
    const plot = plots[Math.floor(R.rnd() * Math.min(5, plots.length))];
    const offer = this.plotValue(plot.gx, plot.gy);
    if (p.bal < offer * 2) return false;
    const app = { id: (L.permitSeq = (L.permitSeq || 0) + 1), kind: 'landbuy', type: 'cottage', why: 'invest', will: +(1.4 + R.rnd() * 0.4).toFixed(2),
      name: `Plot for ${this.name(p)}`, inv: offer, offer, jobs: 0, by: p.id, m: this.month(), st: 'pending', gx: plot.gx, gy: plot.gy, w: 2, h: 2 };
    L.permits.unshift(app);
    if (L.permits.length > 80) L.permits.length = 80;
    this.addEv(p, 'Asked the government to sell a plot of government land as an investment');
    this.addNews('permit', `${this.name(p)} wants to buy a government plot as an investment. Market price ${tk(offer)}. 🏷️`, [p.id]);
    Events.emit('permitNew', app);
    return true;
  },
});

(function wireLandInvest() {
  const baseExp = Life.approveExpand;
  Life.approveExpand = function (app) {
    const err = baseExp.call(this, app);
    if (err) return err;
    const p = this.get(app.by);
    if (!p || (p.cls ?? 1) < 3) return null;
    // a rich developer keeps a third of the plots, waiting for prices to rise
    const sale = Land.sale(), a = Land.arr();
    let kept = 0;
    for (let y = app.cy * CHUNK; y < app.cy * CHUNK + CHUNK; y++) for (let x = app.cx * CHUNK; x < app.cx * CHUNK + CHUNK; x++) {
      const i = y * MAP + x;
      if (a[i] === p.id && sale[i] && (x + y * 3) % 3 === 0) { delete sale[i]; kept++; }
    }
    if (kept) { p.invTiles = (p.invTiles || 0) + kept; p.invPaid = (p.invPaid || 0) + kept * Land.statePrice(app.cx * CHUNK, app.cy * CHUNK); p.invM = this.month(); this.addEv(p, `Kept ${kept} tiles of ${app.name} as an investment`); }
    return null;
  };
  const baseApps = Life.applications;
  Life.applications = function () { baseApps.call(this); this.landInvest(); };
  // a rich investor is more willing to ask the government for one of its plots
  const baseAsk = Life.govLandAsk;
  if (baseAsk) Life.govLandAsk = function () {
    const L = this.L;
    if (this.living.some(p => (p.cls ?? 1) >= 3 && p.bal > this.landPrice() * 12) && R.rnd() < 0.08) { const keep = L.noLand; L.noLand = this.month(); try { return baseAsk.call(this); } finally { L.noLand = keep; } }
    return baseAsk.call(this);
  };
})();
