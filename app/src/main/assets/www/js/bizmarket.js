/* MRB World — citizens buy and sell what they own.
   • Businesses change hands: an owner who retires, or whose business loses
     money, puts it up for sale; an entrepreneur with savings buys it, pays
     stamp duty, takes over the land and runs it under the family name.
     The government can also buy a business that is for sale and run it as a
     state enterprise.
   • Families who have done well build a better home (a family home, a smart
     eco home or a luxury villa) and move; their old house goes up for sale
     and another family buys it. */
'use strict';

Object.assign(GOV_LABEL, { bizBuy: 'Businesses bought by the state' });
SPEND_GROUPS[2][1].push('bizBuy');
NEWS_ICON.bizsale = '🤝';

Object.assign(Life, {
  /* ---------- better homes ---------- */
  upgradeHomes() {
    const m = this.month(), L = this.L;
    if (m - (L.lastUpgrade ?? -99) < 3) return;
    for (const h of this.living) {
      if ((h.cls ?? 1) < 3 || h.plan || this.ageM(h) < 28 * 12 || this.ageM(h) > 70 * 12) continue;
      const sp = this.get(h.spouse);
      if (sp && this.alive(sp) && (sp.plan || sp.id < h.id)) continue;            // one plan per couple
      const home = this.bmap.get(h.home);
      if (!home || home.cons !== undefined || (home.owner !== h.id && home.owner !== h.spouse)) continue;
      if (R.rnd() > 0.05) continue;
      const fam = this.nuclear(h), money = this.wealth(h), cur = this.buildCost(home.type);
      const options = CITIZEN_HOUSES.filter(t => BUILDINGS[t] && BUILDINGS[t].level <= Game.s.level && BUILDINGS[t].pop >= fam.length
        && this.buildCost(t) > cur * 1.8 && this.buildCost(t) * 1.5 + this.landPrice() * 6 < money);
      if (!options.length) continue;
      const type = options.sort((a, b) => this.buildCost(b) - this.buildCost(a))[0];
      const d = BUILDINGS[type];
      let spot = Land.findPlot(h, type, { ownOnly: true });
      if (!spot) {
        spot = Land.findPlot(h, type, {});
        if (!spot || spot.cost * 1.2 + this.buildCost(type) > money) continue;
        Land.buy(h, spot.gx, spot.gy, d.w, d.h, `Plot for a ${d.name}`);
      }
      h.plan = { k: 'house', type, gx: spot.gx, gy: spot.gy, m: m + 1, upgrade: true };
      L.lastUpgrade = m;
      this.addEv(h, `Planned a new ${d.name}: the family has done well`);
      this.addNews('land', `The ${h.ln} family is building a ${d.name}. Their ${BUILDINGS[home.type].name} will be sold. 🏡`, fam.map(p => p.id));
      return;
    }
  },

  /* ---------- businesses for sale ---------- */
  bizMarket() {
    const m = this.month(), stamp = Gov.rate('stamp');
    for (const b of Game.s.buildings) {
      if (!b.priv || !b.ent || b.cons !== undefined || b.closed) continue;
      const e = b.ent, o = this.get(b.owner);
      if (!e.forSale) {
        if (!this.alive(o) || (e.bought && m - e.bought < 36)) continue;
        const old = this.age(o) >= 68;
        const losing = (e.prof || 0) < 0 && m - (e.founded || 0) > 24;
        if (R.rnd() > (old ? 0.04 : losing ? 0.03 : 0.002)) continue;
        e.forSale = Math.max(60, Math.round((e.value || this.bizCost(b.type)) * (losing ? 0.8 : 1.05)));
        e.saleM = m;
        this.addEv(o, `Put ${e.name} up for sale for ${tk(e.forSale)}`);
        this.addNews('bizsale', `${this.name(o)} put ${e.name} up for sale for ${tk(e.forSale)}${old ? ' to retire' : losing ? ': it has been losing money' : ''}. 🏷️`, [o.id]);
        continue;
      }
      if (!this.alive(o)) { e.forSale = 0; continue; }
      if (m > (e.saleM || m) && (m - e.saleM) % 6 === 0) e.forSale = Math.max(40, Math.round(e.forSale * 0.94));   // no buyer: the price comes down
      if (R.rnd() > 0.15) continue;
      const price = e.forSale;
      const buyer = this.living.filter(p => p.id !== o.id && p.id !== o.spouse && this.ageM(p) >= 24 * 12 && this.ageM(p) < 62 * 12
        && (!p.tr || p.tr[0] >= 45) && this.businessesOf(p).length < 2 && !p.plan && p.bal >= price * (1 + stamp) * 1.1)
        .sort((a, c) => c.bal - a.bal)[0];
      if (buyer) this.sellBusiness(b, buyer, price);
    }
  },
  sellBusiness(b, buyer, price) {
    const e = b.ent, o = this.get(b.owner), stamp = price * Gov.rate('stamp');
    buyer.bal -= price + stamp;
    Gov.collect('stamp', stamp);
    if (this.alive(o)) {
      o.bal += price; o.incY = (o.incY || 0) + price; o.earned += price;
      this.addEv(o, `Sold ${e.name} to ${this.name(buyer)} for ${tk(price)}`);
      if (o.job === b.id) o.job = null;
    } else Gov.collect('estate', price);
    this.addLedger('business-sale', buyer.id, o ? o.id : 'town', price, e.name);
    const oldName = e.name;
    b.owner = buyer.id;
    e.forSale = 0; e.value = price; e.bought = this.month();
    e.name = `${buyer.ln} ${PRIVATE_NAMES[b.type] || BUILDINGS[b.type].name}`;
    Land.transfer(b, buyer.id);
    buyer.job = b.id;
    this.addEv(buyer, `Bought ${oldName} for ${tk(price)} (+ ${tk(stamp)} stamp duty) and runs it as ${e.name}`);
    this.addNews('bizsale', `${this.name(buyer)} bought ${oldName} for ${tk(price)}. It is now ${e.name}. 🤝`, [buyer.id].concat(o ? [o.id] : []));
    this.buildIndex();
  },
});

Object.assign(Gov, {
  /** the state buys a business that is for sale */
  buyBusiness(b) {
    const e = b && b.ent;
    if (!e || !e.forSale) return 'This business is not for sale.';
    const price = e.forSale;
    if (Game.s.coins < price) return `The treasury needs ${tk(price)} (it has ${tk(Game.s.coins)}).`;
    const o = Life.get(b.owner);
    this.spend('bizBuy', price, false, BUILDINGS[b.type].name);
    if (Life.alive(o)) { o.bal += price; o.incY = (o.incY || 0) + price; o.earned += price; Life.addEv(o, `Sold ${e.name} to the government for ${tk(price)}`); }
    Life.addLedger('business-sale', 'town', o ? o.id : 'town', price, `${e.name} (to the state)`);
    const d = BUILDINGS[b.type];
    this.log('🤝', `Bought ${e.name} for the state`, price, 'out');
    Life.addNews('bizsale', `The government bought ${e.name} from ${o ? Life.name(o) : 'its owner'} for ${tk(price)}. It is now a state ${d.name.toLowerCase()}. 🏛️`, o ? [o.id] : []);
    delete b.priv; delete b.owner; delete b.ent; delete b.lvl;
    // the land under it is bought with it
    const land = Land.arr(), sale = Land.sale();
    for (let y = b.gy; y < b.gy + d.h; y++) for (let x = b.gx; x < b.gx + d.w; x++) { const i = y * MAP + x; land[i] = GOV_LAND; delete sale[i]; }
    Land.ver++;
    Life.buildIndex();
    return null;
  },
});

(function wireBizMarket() {
  const baseApps = Life.applications;
  Life.applications = function () { baseApps.call(this); this.bizMarket(); this.upgradeHomes(); };
  // the business panel: for sale, and the state may buy it
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt.call(this, b, ...rest);
    if (!this.panel || !b) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const e = b.ent;
      const h = render(t);
      if (!e || !e.forSale || !b.priv) return h;
      const card = `<div class="card" style="flex-direction:row;gap:10px;text-align:left;margin-bottom:10px;border:2px solid #f0c36d">
        <div class="ic" style="font-size:30px;height:auto">🏷️</div><div style="flex:1"><div class="nm">For sale: ${tk(e.forSale)}</div>
        <div class="muted" style="font-size:12px">Since ${Life.dateStr(e.saleM || Life.month())}. Citizens with savings may buy it; the buyer pays ${Math.round(Gov.rate('stamp') * 100)}% stamp duty. The government can buy it too and run it as a state enterprise.</div>
        <div class="row" style="margin-top:6px"><button class="btn btn-sm btn-purple ${Game.s.coins < e.forSale ? 'disabled' : ''}" data-act="bizStateBuy" data-id="${b.id}">🏛️ State buys it for ${tkS(e.forSale)}</button></div></div></div>`;
      return card + h;
    };
    this.renderPanel(false);
  };
})();
Object.assign(UI.acts, {
  bizStateBuy(d) {
    const b = UI.byId(d.id);
    if (!b || !b.ent) return;
    UI.confirm('Buy this business for the state?', `${b.ent.name} becomes a state enterprise for ${tk(b.ent.forSale)} from the treasury. Its income goes to the government.`, 'Buy', () => {
      const err = Gov.buyBusiness(b);
      if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); return; }
      Audio2.play('coin'); UI.toast('The state owns it now', '🏛️'); UI.closeSheet(); UI.openBuilding(b); UI.updateHUD();
    });
  },
});
