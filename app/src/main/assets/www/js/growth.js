/* MRB World — the town keeps growing by itself.
   A town of 4,000 people stopped growing:
   • Land the government owns (forest bought as government land, with its
     streets) could only be sold to a family through a Permits request: at most
     3 at a time, one every 3 months, never decided without the player. Big
     areas with streets stayed empty while 700+ families who could afford a
     plot found none.
   • The population was capped at 4,000: no more families moved in and births
     slowed to nothing near the cap.
   Now (Settings › 🏛️ Government land, "Automatic" by default):
   • The government keeps a few of its plots beside a road on the market at the
     market price, nearest to the town hall first, more as the town grows.
     Families, businesses and investors buy them like any other land for sale,
     the money goes to the treasury. No permit is needed.
   • When there is no land left, the state opens the nearest forest itself and
     lays its streets (only with money to spare in the treasury).
   • Rich citizens build blocks of flats to rent as often as the town needs
     them (it was one for the whole town every 18 months), and when there is no
     land left, small rental and state houses are rebuilt as blocks of flats.
   • Fewer babies are born while the homes are badly overcrowded, so the town
     grows together with its houses.
   • The population limit is 20,000.
   • Land price: it rose with every forest opened, so the more land the town had,
     the less a family could afford a plot. Now it rises only with the first 25
     forests, and falls when there is much empty land per person. Asking prices
     of land for sale follow the market (at most 30% above it).
   • Settings › 🩺 Town growth check: what stops families from getting a home. */
'use strict';

LIFE.MAX_LIVING = 20000;

const Growth = {
  auto() { return !(Game.s.settings && Game.s.settings.autoLand === false); },
  /** government tiles listed for sale */
  listedGov() {
    const a = Land.arr(), sale = Land.sale();
    let n = 0;
    for (const k in sale) if (a[k] === GOV_LAND) n++;
    return n;
  },
  /** keep a few government plots on the market at today's price */
  listGovLand() {
    const a = Land.arr(), sale = Land.sale();
    let listed = 0;
    // prices follow the market
    for (const k in sale) if (a[k] === GOV_LAND) { const i = +k; sale[k] = Land.statePrice(i % MAP, (i / MAP) | 0); listed++; }
    const want = (4 + Math.floor(Life.livingCount / 150)) * 4;
    if (listed >= want) return 0;
    let added = 0;
    for (const p of Life.govPlots(2, 2)) {
      if (listed >= want) break;
      let free = true;
      for (let y = p.gy; y < p.gy + 2 && free; y++) for (let x = p.gx; x < p.gx + 2; x++) if (sale[y * MAP + x]) { free = false; break; }
      if (!free) continue;
      for (let y = p.gy; y < p.gy + 2; y++) for (let x = p.gx; x < p.gx + 2; x++) sale[y * MAP + x] = Land.statePrice(x, y);
      listed += 4; added++;
    }
    if (added) { Land.ver++; Land._pc = null; }
    return added;
  },
  /** take the government plots off the market (the player decides again) */
  unlistGovLand() {
    const a = Land.arr(), sale = Land.sale();
    for (const k in sale) if (a[k] === GOV_LAND) delete sale[k];
    Land.ver++; Land._pc = null;
  },
  /** no land left anywhere: the state opens the nearest forest (with its streets) */
  expand() {
    const L = Life.L, m = Life.month();
    if (L.noLand == null || m - L.noLand > 1 || m - (L.autoExpandM ?? -99) < 3) return;
    const th = Game.townHall();
    const cx = th ? (th.gx + 1) / CHUNK : CHUNKS / 2, cy = th ? (th.gy + 1) / CHUNK : CHUNKS / 2;
    let best = null;
    for (let y = 0; y < CHUNKS; y++) for (let x = 0; x < CHUNKS; x++) {
      if (Game.chunkUnlocked(x, y) || !Game.chunkBuyable(x, y)) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (!best || d < best.d) best = { x, y, d };
    }
    if (!best) return;
    const price = Gov.forestPrice(best.x, best.y);
    if (Game.s.coins < price * 3) return;              // keep money for everything else
    L.autoExpandM = m;
    if (Gov.buyForest(best.x, best.y)) return;
    L_inc && L_inc('autoExpand');
    Life.addNews('land', `The town was full, so the government opened new land from the forest, with streets. Families can buy plots there now. 🌲🛣️`, []);
    this.listGovLand();
  },
  /** The town's calendar and the citizens are saved separately (the town every few seconds,
      the citizens every 10 s, the cloud now and then). If the app was closed in between —
      above all during a long catch-up — the town could come back with an older month than
      its citizens: people "born in the future" counted as children for decades and no woman
      could have a baby (her last birth was in the future), so the town stopped growing.
      Time can't go back: the calendar moves on to the newest citizen record. */
  repairCalendar() {
    const L = Game.s && Game.s.life;
    if (!L || !Life.people) return 0;
    const m = L.month;
    let mx = m;
    for (const p of Life.people.values()) {
      if (p.born > mx) mx = p.born;
      if (p.lastBirth > mx) mx = p.lastBirth;
      if (p.mv > mx) mx = p.mv;
      if (p.dead != null && p.dead > mx) mx = p.dead;
      const e = p.ev && p.ev[p.ev.length - 1];
      if (e && e[0] > mx) mx = e[0];
    }
    // the numbers for new citizens must also be after the newest citizen (or a baby gets the number of
    // someone who already lives here and takes their place: the town stood still at ~4,000)
    let maxId = 0;
    for (const id of Life.people.keys()) if (id > maxId) maxId = id;
    if ((L.nextId || 0) <= maxId) { console.warn('citizen numbers repaired', L.nextId, '->', maxId + 1); L.idFix = { from: L.nextId, to: maxId + 1 }; L.nextId = maxId + 1; }
    if (mx <= m) return 0;
    L.month = mx;
    L.calFix = { from: m, to: mx, at: Date.now() };
    Life.buildIndex();
    Life.addNews('away', `The town's calendar was behind its citizens (${Life.dateStr ? Life.dateStr(m) : m} → ${Life.dateStr ? Life.dateStr(mx) : mx}) and has been put right. Families can have babies again. 🗓️`, []);
    try { Game.save(); } catch (e) { /* saved with the next autosave */ }
    console.warn('calendar repaired', m, '->', mx);
    return mx - m;
  },
  /** empty land in town (tiles without a building), counted once a month */
  spareLand() {
    const k = `${Life.month()}|${Game.s.expansions}`;
    if (this._spK === k) return this._spV;
    Game.rebuildGrid();
    let n = 0;
    const g = Game.grid;
    for (let i = 0; i < MAP * MAP; i++) if (!g[i] && Game.isUnlocked(i % MAP, (i / MAP) | 0)) n++;
    this._spK = k; this._spV = n;
    return n;
  },
  /** asking prices of land for sale follow the market (owners don't wait forever at a dream price) */
  repriceListings() {
    const a = Land.arr(), sale = Land.sale(), lp = Life.landPrice();
    let n = 0;
    for (const k in sale) {
      if (!(a[k] > 0)) continue;
      const i = +k, cap = Math.round(Land.statePrice(i % MAP, (i / MAP) | 0, lp) * 1.3);
      if (sale[k] > cap) { sale[k] = cap; n++; }
    }
    if (n) { Land.ver++; Land._pc = null; }
  },
  /** what happened to the families who looked for a home (last 12 months) */
  seekLog() { const L = Life.L; return L.seekLog || (L.seekLog = []); },
  seekNote(k) {
    const log = this.seekLog(), m = Life.month();
    let e = log[0];
    if (!e || e.m !== m) { e = { m }; log.unshift(e); if (log.length > 12) log.length = 12; }
    e[k] = (e[k] || 0) + 1;
  },
  /** the town growth check: what stops families from getting a home */
  report() {
    const H = this.housing(), L = Life.L;
    const tot = {}; for (const e of this.seekLog()) for (const k in e) if (k !== 'm') tot[k] = (tot[k] || 0) + e[k];
    Game.rebuildGrid();
    const a = Land.arr(), sale = Land.sale(), g = Game.grid;
    const land = { gov: 0, govSale: 0, priv: 0, privSale: 0, pub: 0 };
    for (let i = 0; i < MAP * MAP; i++) {
      if (g[i] || !Game.isUnlocked(i % MAP, (i / MAP) | 0)) continue;
      const o = a[i];
      if (o === GOV_LAND) { land.gov++; if (sale[i]) land.govSale++; }
      else if (o > 0) { land.priv++; if (sale[i]) land.privSale++; }
      else land.pub++;
    }
    const plots = Land.plotCache(2, 2).filter(c => !c.dead).map(c => c.cost).sort((x, y) => x - y);
    const seekers = Life.living.filter(h => Life.ageM(h) >= 216 && (!h.spouse || h.id < h.spouse) && Life.needsHome(h));
    const w = seekers.map(h => Life.wealth(h)).sort((x, y) => x - y);
    const cheapest = plots.length ? plots[0] * (1 + Gov.rate('stamp')) : null;
    const need = cheapest != null ? cheapest + Life.buildCost('cottage') * 0.3 : null;
    const can = need != null ? seekers.filter(h => Life.wealth(h) * 0.9 >= need).length : 0;
    const zoned = typeof Districts !== 'undefined' && Districts._zn;
    const m = Life.month();
    let hungry = 0, women = 0, blocked = 0;
    for (const x of Life.living) {
      if (x.hungry && x.hungry > 0) hungry++;
      if (x.g === 'f' && x.spouse && Life.ageM(x) >= LIFE.FERTILE_MIN * 12 && Life.ageM(x) <= LIFE.FERTILE_MAX * 12) { women++; if (m - x.lastBirth < 10 && x.due == null) blocked++; }
    }
    return { hungry, women, blocked, calFix: Life.L.calFix, H, tot, land, plots: plots.length, cheapest, median: w.length ? w[w.length >> 1] : 0, seekers: seekers.length, can, lp: Life.landPrice(), zoned: !!zoned, auto: this.auto(), max: LIFE.MAX_LIVING, exp: Game.s.expansions };
  },
  showReport() {
    const r = this.report(), t = r.tot;
    const row = (k, v) => `<div class="gov-row"><span class="lbl">${k}</span><b>${v}</b></div>`;
    const html = `<h2>🩺 Town growth check</h2><div style="text-align:left;max-height:60vh;overflow:auto">
      ${row('👥 People / places in homes', `${fmt(r.H.live)} / ${fmt(r.H.cap)}${r.H.ratio > 1.15 ? ' ⚠️ crowded' : ' ✅'}`)}
      ${row('🤰 Married women who can have a baby now', `${fmt(r.women - r.blocked)} of ${fmt(r.women)}`)}
      ${row('🍚 Hungry people', fmt(r.hungry))}
      ${Life.L.idFix ? row('🔢 Citizen numbers repaired', `${Life.L.idFix.from} → ${Life.L.idFix.to}`) : ''}
      ${r.calFix ? row('🗓️ Calendar repaired', `${Life.dateStr ? Life.dateStr(r.calFix.from) : r.calFix.from} → ${Life.dateStr ? Life.dateStr(r.calFix.to) : r.calFix.to}`) : ''}
      ${row('🔎 Families looking for a home now', fmt(r.seekers))}
      ${row('… could pay for the cheapest plot', `${fmt(r.can)} (savings: middle family ${tk(r.median)})`)}
      ${row('🗺️ Plots beside a road on the market', `${fmt(r.plots)}${r.cheapest != null ? `, cheapest ${tk(r.cheapest)}` : ''}`)}
      ${row('💰 Land price per tile', tk(r.lp))}
      ${row('📅 Last 12 months: homes found', `built ${t.build || 0} · bought land ${t.land || 0} · bought a house ${t.house || 0} · rented ${t.rent || 0}`)}
      ${row('… found nothing', `no plot ${t.noPlot || 0} · too dear ${t.dear || 0}`)}
      ${row('🌳 Empty land: government', `${fmt(r.land.gov)} tiles (${fmt(r.land.govSale)} on sale)`)}
      ${row('🌳 Empty land: citizens', `${fmt(r.land.priv)} tiles (${fmt(r.land.privSale)} on sale)`)}
      ${row('🌳 Empty land: public', `${fmt(r.land.pub)} tiles`)}
      ${row('🏛️ Government land', r.auto ? '🤖 Automatic' : '✋ You decide each plot')}
      ${row('🧭 Districts drawn', r.zoned ? 'yes: homes only in home districts' : 'no')}
      ${row('📈 Population limit', fmt(r.max))}
    </div><p class="muted" style="font-size:12px">A screenshot of this helps if the town ever stops growing.</p>
    <div class="actions"><button class="btn btn-green" data-act="closeModal">OK</button></div>`;
    UI.showModal(html);
  },
  /** once: shorter life stories (birth + the latest 20 events) and no cached values in the saved records */
  slim() {
    const L = Life.L;
    if (L.slim1) return;
    L.slim1 = 1;
    for (const p of Life.people.values()) {
      let ch = false;
      if (p.ev && p.ev.length > LIFE_EV_KEEP) { p.ev.splice(1, p.ev.length - LIFE_EV_KEEP); ch = true; }
      if ('_as' in p) { delete p._as; delete p._asM; delete p._asV; ch = true; }
      if (ch) Life.touch(p);
    }
  },
  /** how many people the homes hold, and how many live in them */
  housing() {
    let cap = 0;
    for (const b of Game.s.buildings) cap += Life.capacity(b);
    const live = Life.livingCount;
    return { cap, live, ratio: cap ? live / cap : 9, over: Math.max(0, live - cap) };
  },
  /** rental blocks, as many as the town needs (it used to be one every 18 months) */
  landlords() {
    const m = Life.month(), H = this.housing();
    if (H.ratio < 1.05 || H.over < 20) return;
    const types = ['condo', 'skyscraper', 'highrise', 'apartment', 'tower', 'duplex', 'rowhouse', 'townhouse', 'bungalow', 'cabin'].filter(t => BUILDINGS[t] && BUILDINGS[t].level <= Game.s.level);
    if (!types.length) return;
    let n = Math.min(1 + Math.floor(H.over / 250), 1 + Math.floor(H.live / 1200));
    const invOf = t => Life.buildCost(t) + Life.landPrice() * 4 * 1.2;
    const cheapest = invOf(types[types.length - 1]);
    const rich = Life.living.filter(x => !x.plan && x.bal > cheapest * 1.5 && Life.ageM(x) >= 28 * 12 && Life.ageM(x) < 72 * 12 && (x.cls ?? 1) >= 2).sort((a, b) => b.bal - a.bal);
    for (const p of rich) {
      if (n <= 0) break;
      const type = types.find(t => p.bal > invOf(t) * 1.4);
      if (!type) continue;
      const d = BUILDINGS[type];
      let spot = Land.findPlot(p, type, { ownOnly: true });
      if (!spot) {
        spot = Land.findPlot(p, type, {});
        if (!spot || spot.cost * 1.1 + Life.buildCost(type) > p.bal * 0.8) continue;
        Land.buy(p, spot.gx, spot.gy, d.w, d.h, 'Land for rental homes');
      }
      p.plan = { k: 'house', type, gx: spot.gx, gy: spot.gy, m: m + 1, rental: true };
      Life.addNews('land', `${Life.name(p)} bought land to build ${d.name.toLowerCase()} homes for rent. 🏘️`, [p.id]);
      n--;
    }
    Life.L.lastLandlord = m;
  },
  /** no land left: small rental and state houses are rebuilt as blocks of flats on the same plot */
  redevelop() {
    const L = Life.L, m = Life.month(), H = this.housing();
    if (H.ratio < 1.15 || L.noLand == null || m - L.noLand > 6) return;
    const big = ['condo', 'skyscraper', 'highrise', 'tower', 'apartment'].filter(t => BUILDINGS[t] && BUILDINGS[t].level <= Game.s.level);
    if (!big.length) return;
    let n = 1 + Math.floor(H.live / 2500);
    const cands = Game.s.buildings.filter(b => { const d = BUILDINGS[b.type]; return d.cat === 'house' && b.cons === undefined && !b.priv && (b.rental || !b.owner) && d.pop < 30 && (b.renewM === undefined || m - b.renewM >= 60); })
      .sort((a, b) => BUILDINGS[a.type].pop - BUILDINGS[b.type].pop);
    for (const b of cands) {
      if (n <= 0) break;
      const d = BUILDINGS[b.type];
      const o = b.owner ? Life.get(b.owner) : null;
      if (b.owner && !Life.alive(o)) continue;
      const budget = o ? o.bal * 0.7 : Game.s.coins * 0.05;
      const type = big.find(t => BUILDINGS[t].w <= d.w && BUILDINGS[t].h <= d.h && Life.buildCost(t) * 0.95 <= budget);
      if (!type) continue;
      const nd = BUILDINGS[type], cost = Math.round(Life.buildCost(type) * 0.95);
      if (o) { Life.pay(o, cost); Gov.collect('vat', cost * Gov.rate('vat') / (1 + Gov.rate('vat')), 'Housing renewal'); Life.addEv(o, `Rebuilt their ${d.name} as a ${nd.name} with homes to rent (${tk(cost)})`); }
      else Gov.spend('construction', cost, false, 'Public housing renewal');
      if (Market.construction) Market.construction(cost);
      b.renew = (b.renew || []).concat([{ from: b.type, to: type, m, cost }]).slice(-4);
      b.renewM = m; b.type = type;
      b.value = Math.round(Life.buildCost(type) + Life.landPrice() * nd.w * nd.h);
      b.consM = m + Math.max(2, Math.ceil((nd.build || 20) / 30));
      b.cons = Date.now() + (b.consM - m) * LIFE.MONTH_MS;
      Game.dirtyGrid = true;
      L_inc('redeveloped');
      Life.addNews('renew', o ? `${Life.name(o)} is rebuilding a ${d.name} as a ${nd.name}: ${nd.pop} homes instead of ${d.pop}. 🏗️` : `The town had no free land, so the state is rebuilding an old ${d.name} as a ${nd.name}: room for ${nd.pop} instead of ${d.pop}. 🏗️`, o ? [o.id] : []);
      n--;
    }
  },
};
window.Growth = Growth;

(function wireGrowth() {
  // every month, with the other applications
  const baseApps = Life.applications;
  Life.applications = function () {
    baseApps.call(this);
    if (!Game.s.buildings) return;
    try { Growth.repriceListings(); } catch (e) { console.error('growth', e); }
    if (!Growth.auto() || !Game.s.buildings) return;
    try { Growth.listGovLand(); Growth.expand(); Growth.redevelop(); Growth.slim(); } catch (e) { console.error('growth', e); }
  };
  // investors look over the whole map for a big block: at most 8 such searches a month (no stutter)
  const baseRaw = Life.rawPlot;
  if (baseRaw) Life.rawPlot = function (...a) {
    const m = this.month();
    if (this._rawM !== m) { this._rawM = m; this._rawN = 0; }
    if (++this._rawN > 8) return null;
    return baseRaw.apply(this, a);
  };
  // a new citizen never takes the number of one who already exists
  const baseMake = Life.makePerson;
  Life.makePerson = function (o) {
    const L = this.L;
    while (this.people.has(L.nextId)) L.nextId++;
    return baseMake.call(this, o);
  };
  // land price: more land on offer makes it cheaper, not dearer (it rose with every forest opened)
  Life.landPrice = function () {
    const h = Math.round(Game.happiness()), k = `${this.month()}|${h}|${Game.s.expansions}|${this.livingCount >> 5}`;
    if (this._lpK === k) return this._lpV;
    const e = Math.min(Game.s.expansions || 0, 25);
    let v = 110 * (0.7 + h / 100 * 0.6) * (1 + e * 0.06) * (1 + Math.min(2, this.livingCount / 500));
    const per = Growth.spareLand() / Math.max(50, this.livingCount);       // empty tiles per person
    v *= R.clamp(1.25 - per * 0.5, 0.55, 1);
    this._lpK = k; this._lpV = Math.round(v);
    return this._lpV;
  };
  // how each family's search for a home ended (for the growth check)
  const baseSeek = Life.seekHome;
  Life.seekHome = function (h) {
    const st = this.L.stats, b0 = st.housesBuilt || 0, s0 = st.housesSold || 0, home0 = h.home, nl0 = this.L.noLand, plan0 = h.plan;
    const r = baseSeek.call(this, h);
    try {
      if ((st.housesBuilt || 0) > b0) Growth.seekNote('build');
      else if ((st.housesSold || 0) > s0) Growth.seekNote('house');
      else if (h.plan && h.plan !== plan0) Growth.seekNote('land');
      else if (h.home !== home0) Growth.seekNote('rent');
      else Growth.seekNote(this.L.noLand !== nl0 || this.L.noLand === this.month() ? 'noPlot' : 'dear');
    } catch (e) { /* only statistics */ }
    return r;
  };
  // landlords build as many rental blocks as the town needs
  Life.landlords = function () { try { Growth.landlords(); } catch (e) { console.error('landlords', e); } };
  // fewer babies when the homes are badly overcrowded: the town grows with its houses
  const baseConceive = Life.conceptions;
  Life.conceptions = function () {
    const r = Growth.housing().ratio;
    if (r > 1.5 && R.rnd() < Math.min(0.5, (r - 1.5) / 3)) return;
    return baseConceive.apply(this, arguments);
  };
  // with automatic land nobody needs to ask for a plot; old requests are sold at the market price
  const baseAsk = Life.govLandAsk;
  Life.govLandAsk = function () {
    if (!Growth.auto()) return baseAsk.call(this);
    for (const a of this.L.permits) {
      if (a.kind !== 'landbuy' || a.st !== 'pending') continue;
      const max = this.landbuyMax(a);
      if (max >= a.offer) this.sellGovLand(a, a.offer);
      else { a.st = 'expired'; a.decided = this.month(); }
    }
  };

  // Settings › Government land
  const baseSettings = UI.openSettings;
  UI.openSettings = function (...a) {
    baseSettings.apply(this, a);
    if (!this.panel) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const on = Growth.auto();
      const row = `<div class="setting" style="flex-wrap:wrap;gap:6px"><span>🏛️ Government land</span>
        <span class="row wrap" style="gap:4px"><button class="btn btn-sm ${on ? 'btn-green' : 'btn-grey'}" data-act="setAutoLand" data-v="1">🤖 Automatic</button><button class="btn btn-sm ${!on ? 'btn-green' : 'btn-grey'}" data-act="setAutoLand" data-v="0">✋ I decide each plot</button></span>
        <button class="btn btn-sm" data-act="growthCheck">🩺 Town growth check</button>
        <small class="muted" style="width:100%">Automatic: families and businesses buy government plots beside a road at the market price (the money goes to the treasury), and when the town is full the government opens new forest land with streets. I decide: each plot is a request in 📝 Permits.</small></div>`;
      return render(t).replace(/(<div class="setting")/, row + '$1');
    };
    this.renderPanel(false);
  };
  Object.assign(UI.acts, {
    growthCheck() { Audio2.play('click'); Growth.showReport(); },
    setAutoLand(d) {
      Game.s.settings.autoLand = d.v === '1';
      if (Game.s.settings.autoLand) Growth.listGovLand(); else Growth.unlistGovLand();
      Game.save(); Audio2.play('click'); UI.renderPanel(false);
      UI.toast(Game.s.settings.autoLand ? 'Government plots are on the market at the market price' : 'Each government plot is now your decision in Permits', '🏛️');
    },
  });
})();
