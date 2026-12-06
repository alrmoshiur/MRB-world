/* MRB World — businesses and factories are bought and sold freely.
   • Any citizen may buy any business or factory from any other citizen, with
     the government's permission (see company.js). A buyer with savings makes
     an offer above its value; the owner accepts or turns it down (older owners, owners who lose money or
     need cash, and owners of several businesses sell more readily; a bigger
     premium persuades more). Only the stamp duty goes to the treasury.
   • A business bought from another family line takes the buyer's line:
     it is renamed "first part of the buyer's first name + family name +
     business", e.g. a Khan bakery bought by Rahim Bhuiyan becomes
     "Rah Bhuiyan Bakery". The land under it goes to the buyer too.
   • The government can sell its own businesses and factories to a citizen
     (the richest citizen who wants it buys it at its price). */
'use strict';

INCOME_GROUPS[1][1].push('bizSell');
GOV_LABEL.bizSell = 'State businesses sold to citizens';

Object.assign(Life, {
  /** "Rahim" → "Rah": the first part of a first name */
  shortName(p) {
    const f = String((p && p.fn) || '').trim().split(/\s+/)[0] || '';
    return f.length > 4 ? f.slice(0, 3) : f;
  },
  /** the name a business gets under a new owner: Rah Bhuiyan Bakery */
  bizNameFor(p, type) { return `${this.shortName(p)} ${p.ln} ${PRIVATE_NAMES[type] || BUILDINGS[type].name}`; },

  /** a business changes hands (a listing, a private deal or an estate sale) */
  sellBusiness(b, buyer, price, how) {
    const e = b.ent, o = this.get(b.owner), stamp = price * Gov.rate('stamp');
    buyer.bal -= price + stamp;
    Gov.collect('stamp', stamp);
    const oldName = e.name, oldLine = o ? o.ln : null;
    if (this.alive(o)) {
      o.bal += price; o.incY = (o.incY || 0) + price; o.earned += price;
      this.addEv(o, how === 'auction' ? `The government auctioned ${oldName}: sold to ${this.name(buyer)} for ${tk(price)}, the money came to me` : `Sold ${oldName} to ${this.name(buyer)} for ${tk(price)}${how === 'deal' ? ' (accepted an offer)' : ''}`);
      if (o.job === b.id) o.job = null;
      this.touch(o);
    } else Gov.collect('estate', price);
    this.addLedger('business-sale', buyer.id, o ? o.id : 'town', price, oldName);
    b.owner = buyer.id;
    e.forSale = 0; e.value = Math.max(e.value || 0, Math.round(price)); e.bought = this.month();
    e.hist = (e.hist || []).concat([{ n: oldName, by: o ? o.id : 0, m: this.month(), p: Math.round(price) }]).slice(-6);
    e.name = this.bizNameFor(buyer, b.type);
    e.line = buyer.ln;
    Land.transfer(b, buyer.id);
    buyer.job = b.id;
    this.touch(buyer);
    const other = oldLine && oldLine !== buyer.ln ? ` from the ${oldLine} family` : '';
    this.addEv(buyer, `Bought ${oldName}${other} for ${tk(price)} (+ ${tk(stamp)} stamp duty). It is now ${e.name}`);
    this.addNews('bizsale', how === 'auction'
      ? `🔨 ${this.name(buyer)} bought ${oldName}${other} for ${tk(price)} at the government's auction; the money went to ${this.alive(o) ? this.name(o) : 'the treasury (no living owner)'}. It now belongs to the ${buyer.ln} family as ${e.name}.`
      : `${this.name(buyer)} bought ${oldName}${other} for ${tk(price)}${how === 'deal' ? ' after accepting an offer' : ''}, with the government's permission. It now belongs to the ${buyer.ln} family as ${e.name}. 🤝`, [buyer.id].concat(o ? [o.id] : []));
    if (this._boV !== undefined) this._boV++; else this._boV = 1;
    this.buildIndex();
  },

  /** private deals: citizens make offers for businesses that are not even for sale */
  bizDeals() {
    const m = this.month(), stamp = Gov.rate('stamp');
    if (this.livingCount < 20) return;
    const forTrade = Game.s.buildings.filter(b => b.priv && b.ent && b.owner && b.cons === undefined && !b.closed && !b.ent.forSale
      && !(b.ent.bought && m - b.ent.bought < 48) && m - (b.ent.founded || 0) >= 24);
    if (!forTrade.length) return;
    // the citizens who could buy: enterprising adults with savings
    const buyers = [];
    for (const p of this.living) {
      const a = this.ageM(p);
      if (a < 24 * 12 || a >= 63 * 12 || p.plan || (p.tr && p.tr[0] < 40)) continue;
      if (this.businessesOf(p).length >= ((p.cls ?? 1) >= 3 ? 4 : 2)) continue;
      if (p.bal < 400) continue;
      buyers.push(p);
    }
    if (!buyers.length) return;
    buyers.sort((a, b) => b.bal - a.bal);
    let deals = 0;
    for (const buyer of buyers.slice(0, 40)) {
      if (deals >= 1 + Math.floor(this.livingCount / 1500) || R.rnd() > 0.02) continue;
      // what is worth buying, and affordable: a profitable business, ideally in a trade the buyer already knows
      const mine = new Set(this.businessesOf(buyer).map(b => b.type));
      const fam = new Set([buyer.id, buyer.spouse, buyer.father, buyer.mother].filter(Boolean));
      let best = null, bestS = 0;
      for (let k = 0; k < 12; k++) {
        const b = forTrade[(R.rnd() * forTrade.length) | 0];
        if (!b || fam.has(b.owner) || b.owner === buyer.id) continue;
        const e = b.ent, value = Math.max(e.value || 0, this.bizCost(b.type));
        const offer = Math.round(value * (1.15 + R.rnd() * 0.4));
        if (buyer.bal < offer * (1 + stamp) * 1.05) continue;
        const s = (1 + Math.max(0, e.prof || 0) / Math.max(1, value) * 4) * (mine.has(b.type) ? 1.3 : 1) * (0.8 + R.rnd() * 0.4);
        if (s > bestS) { bestS = s; best = [b, offer]; }
      }
      if (!best) continue;
      const [b, offer] = best, e = b.ent, o = this.get(b.owner);
      if (!this.alive(o)) continue;
      // will the owner sell?
      const value = Math.max(e.value || 0, this.bizCost(b.type));
      let yes = 0.2 + (offer / value - 1.15) * 0.8;
      if (this.age(o) >= 60) yes += 0.3;
      if ((e.prof || 0) < 0) yes += 0.3;
      if ((o.cls ?? 1) <= 1 || (o.loan || 0) > 0) yes += 0.15;
      if (this.businessesOf(o).length >= 2) yes += 0.1;
      if (o.job === b.id && this.age(o) < 50 && (e.prof || 0) > 0) yes -= 0.15;
      if (R.rnd() < R.clamp(yes, 0.05, 0.9)) {
        this.sellBusiness(b, buyer, offer, 'deal');
        deals++;
        forTrade.splice(forTrade.indexOf(b), 1);
      } else {
        this.addEv(o, `Turned down ${this.name(buyer)}'s offer of ${tk(offer)} for ${e.name}`);
        this.addEv(buyer, `Offered ${tk(offer)} for ${e.name}; ${o.fn} said no`);
        e.bought = m - 36;            // no new offers for a year
      }
    }
  },
});

Object.assign(Gov, {
  /** what the state asks for one of its own businesses or factories */
  saleValue(b) {
    const d = BUILDINGS[b.type];
    return Math.round(Life.bizCost(b.type) * (b.lvl || 1) * 1.1 + Life.landPrice() * d.w * d.h);
  },
  canPrivatize(b) {
    return b && !b.priv && !b.owner && b.cons === undefined && ENT_TYPES.includes(b.type) && ['business', 'factory', 'farm'].includes(BUILDINGS[b.type].cat) && b.type !== 'field';
  },
  /** the richest citizen who wants it (and can pay) */
  privateBuyer(b, price) {
    const stamp = this.rate('stamp');
    return Life.living.filter(p => Life.ageM(p) >= 24 * 12 && Life.ageM(p) < 63 * 12 && !p.plan && (!p.tr || p.tr[0] >= 35)
      && p.bal >= price * (1 + stamp) && Life.businessesOf(p).length < 4).sort((a, c) => c.bal - a.bal)[0] || null;
  },
  /** sell a state business or factory to a citizen */
  privatize(b) {
    if (!this.canPrivatize(b)) return 'This cannot be sold to a citizen.';
    const price = this.saleValue(b), buyer = this.privateBuyer(b, price);
    if (!buyer) return `No citizen has ${tk(price * (1 + this.rate('stamp')))} to buy it right now.`;
    const d = BUILDINGS[b.type], stamp = price * this.rate('stamp');
    buyer.bal -= price + stamp;
    this.collect('bizSell', price, d.name);
    this.collect('stamp', stamp);
    b.priv = true; b.owner = buyer.id;
    b.ent = { name: Life.bizNameFor(buyer, b.type), invest: price, founded: Life.month(), value: price, wm: +(0.9 + (100 - (buyer.tr ? buyer.tr[1] : 50)) / 300).toFixed(2),
      crop: R.pick(Object.keys(CROPS).filter(c => CROPS[c].level <= Game.s.level)), bought: Life.month(), line: buyer.ln, hist: [{ n: `State ${d.name}`, by: 0, m: Life.month(), p: price }] };
    Land.transfer(b, buyer.id);
    Land.ver++;
    buyer.job = b.id;
    Life.touch(buyer);
    Life.addLedger('business-sale', buyer.id, 'town', price, `State ${d.name}`);
    Life.addEv(buyer, `Bought the state ${d.name} for ${tk(price)} (+ ${tk(stamp)} stamp duty). It is now ${b.ent.name}`);
    this.log('🏷️', `Sold the state ${d.name} to ${Life.name(buyer)}`, price, 'in');
    Life.addNews('bizsale', `The government sold its ${d.name.toLowerCase()} to ${Life.name(buyer)} for ${tk(price)}. It is now ${b.ent.name}. 🤝`, [buyer.id]);
    if (Life._boV !== undefined) Life._boV++; else Life._boV = 1;
    Life.buildIndex();
    return null;
  },
});

(function wireBizTrade() {
  // every month (in its own slice while playing): private offers
  const baseApps = Life.applications;
  Life.applications = function () { baseApps.call(this); this.bizDeals(); };
  // the state's panel: sell it to a citizen
  const baseB = UI.openBuilding;
  UI.openBuilding = function (b) {
    baseB.call(this, b);
    if (!b || !this.panel || !Gov.canPrivatize(b)) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const price = Gov.saleValue(b), buyer = Gov.privateBuyer(b, price);
      return render(t) + `<div class="card" style="margin-top:10px;flex-direction:row;gap:8px;text-align:left"><div style="flex:1"><b>🏷️ Sell to a citizen</b>
        <div class="muted" style="font-size:12px">${buyer ? `${esc(Life.name(buyer))} would buy it for ${tk(price)} and run it as ${esc(Life.bizNameFor(buyer, b.type))}.` : `Nobody has ${tk(price)} for it yet.`} The land goes with it; the buyer pays ${Math.round(Gov.rate('stamp') * 100)}% stamp duty.</div></div>
        <button class="btn btn-sm btn-gold ${buyer ? '' : 'disabled'}" data-act="statePrivatize" data-id="${b.id}">Sell ${tkS(price)}</button></div>`;
    };
    this.renderPanel(false);
  };
  // the business panel: who owned it before
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEnt.call(this, b, ...rest);
    if (!this.panel || !b || !b.ent || !(b.ent.hist || []).length) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t);
      const rows = b.ent.hist.slice().reverse().map(x => {
        const who = x.by ? Life.get(x.by) : null;
        return `<div class="frow"><span>${Life.dateStr(x.m)} · ${esc(x.n)}${who ? ` <span class="muted">(${esc(Life.name(who))})</span>` : x.by === 0 ? ' <span class="muted">(state)</span>' : ''}</span><b>${tkS(x.p)}</b></div>`;
      }).join('');
      return h + `<div class="section-title">🤝 Changed hands</div><div class="card" style="text-align:left;align-items:stretch">${rows}
        <div class="muted" style="font-size:11px;margin-top:4px">Businesses and factories change hands with the government's permission; the new owner's family name goes on the sign.</div></div>`;
    };
    this.renderPanel(false);
  };
})();
Object.assign(UI.acts, {
  statePrivatize(d) {
    const b = UI.byId(d.id);
    if (!b || !Gov.canPrivatize(b)) return;
    const price = Gov.saleValue(b), buyer = Gov.privateBuyer(b, price);
    if (!buyer) { UI.toast('Nobody can afford it yet', '⚠️', true); Audio2.play('error'); return; }
    UI.confirm('Sell it to a citizen?', `${Life.name(buyer)} buys the state ${BUILDINGS[b.type].name} for ${tk(price)} (into the treasury) and runs it as ${Life.bizNameFor(buyer, b.type)}. Its land goes with it.`, 'Sell', () => {
      const err = Gov.privatize(b);
      if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); return; }
      Audio2.play('coin'); UI.toast('Sold to ' + Life.name(buyer), '🤝'); UI.closeSheet(); UI.openBuilding(b); UI.updateHUD();
    });
  },
});
