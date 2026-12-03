/* MRB World — inheritance and forest purchases by the state.
   When someone dies, their whole estate is divided:
   • debts to the state bank are paid first;
   • with children: the surviving spouse keeps the family home and 1/8 of the
     estate; everything else is shared equally among the children (a child who
     died earlier is represented by their own children);
   • without children: the spouse inherits everything; otherwise brothers &
     sisters, then parents; with nobody left, the estate goes to the state.
   Houses and businesses are not cut in pieces: each goes to one heir, and money
   and land even out the shares. */
'use strict';

Object.assign(Life, {
  /** descendants who inherit, with their fraction of the children's part */
  descendants(p) {
    const out = [];
    const kids = p.kids.map(id => this.get(id)).filter(Boolean);
    const branches = kids.map(k => {
      if (this.alive(k)) return [[k, 1]];
      const sub = this.descendants(k);
      return sub.length ? sub : null;
    }).filter(Boolean);
    for (const br of branches) for (const [h, f] of br) out.push([h, f / branches.length]);
    return out;
  },
  heirsOf(p) {
    const sp = this.get(p.spouse);
    const spouse = this.alive(sp) ? sp : null;
    const desc = this.descendants(p);
    if (desc.length) {
      const kidsPart = spouse ? 7 / 8 : 1;
      const list = desc.map(([h, f]) => ({ p: h, share: f * kidsPart, rel: h.father === p.id || h.mother === p.id ? (h.g === 'm' ? 'son' : 'daughter') : 'grandchild' }));
      if (spouse) list.unshift({ p: spouse, share: 1 / 8, rel: p.g === 'm' ? 'wife' : 'husband', spouse: true });
      return list;
    }
    if (spouse) return [{ p: spouse, share: 1, rel: p.g === 'm' ? 'wife' : 'husband', spouse: true }];
    const sibs = new Set();
    for (const par of [this.get(p.father), this.get(p.mother)]) if (par) for (const k of par.kids) if (k !== p.id && this.alive(this.get(k))) sibs.add(k);
    if (sibs.size) return [...sibs].map(id => ({ p: this.get(id), share: 1 / sibs.size, rel: this.get(id).g === 'm' ? 'brother' : 'sister' }));
    const pars = [this.get(p.father), this.get(p.mother)].filter(x => this.alive(x));
    if (pars.length) return pars.map(x => ({ p: x, share: 1 / pars.length, rel: x.g === 'm' ? 'father' : 'mother' }));
    return [];
  },

  settleEstate(p) {
    const a = Land.arr(), sale = Land.sale();
    const price = this.landPrice();
    // 1) debts first
    if (p.loan > 0) {
      const pay = Math.min(Math.max(0, p.bal), p.loan);
      p.bal -= pay; Gov.collect('repaid', pay, 'From estates');
      Gov.g.loansOut = Math.max(0, (Gov.g.loansOut || 0) - p.loan);
      if (p.loan - pay > 0.5) this.addEv(p, `${tk(p.loan - pay)} of the bank loan could not be repaid from the estate`);
      p.loan = 0; p.loanPay = 0;
    }
    // 2) what there is
    const buildings = Game.s.buildings.filter(b => b.owner === p.id);
    const tiles = [];
    for (let i = 0; i < a.length; i++) if (a[i] === p.id && !(Game.grid && Game.grid[i] && Game.grid[i].owner === p.id)) tiles.push(i);
    const money = Math.max(0, p.bal);
    const bval = b => (b.ent ? b.ent.value : b.value) || BUILDINGS[b.type].cost * 3;
    const carVal = p.car ? VEHICLES[p.car.m].price * 0.5 : 0;
    const total = money + tiles.length * price + buildings.reduce((s, b) => s + bval(b), 0) + carVal;
    const heirs = this.heirsOf(p);
    if (!heirs.length) {
      // nobody left: the estate goes to the state
      if (money > 0) { Gov.collect('estate', money, 'No heirs'); this.addLedger('estate', p.id, 'town', money, `Estate of ${this.name(p)} (no heirs) → treasury`); }
      for (const b of buildings) { if (b.ent && window.Company) Company.dissolve(b, null, 'estate'); b.owner = null; b.priv = false; if (b.ent) { delete b.ent; b.closed = true; } Land.transfer(b, 0); }
      for (const i of tiles) { a[i] = 0; delete sale[i]; }
      p.bal = 0; Land.ver++;
      if (total > 1) this.addNews('estate', `${this.name(p)} left no family. The estate (${tk(total)}) went to the state. 🏛️`, [p.id]);
      return;
    }
    const got = new Map(heirs.map(h => [h.p.id, 0]));
    const want = h => h.share * total - got.get(h.p.id);
    const give = (h, v) => got.set(h.p.id, got.get(h.p.id) + v);
    const notes = new Map(heirs.map(h => [h.p.id, []]));
    // 3) houses & businesses: the spouse keeps the family home; the others go where the share is biggest
    const sp = heirs.find(h => h.spouse);
    const rest = [];
    for (const b of buildings) {
      if (sp && BUILDINGS[b.type].cat === 'house' && (b.id === sp.p.home || b.id === p.home)) { this.giveBuilding(b, sp.p); give(sp, bval(b)); notes.get(sp.p.id).push(`the family home (${BUILDINGS[b.type].name})`); }
      else rest.push(b);
    }
    rest.sort((x, y) => bval(y) - bval(x));
    for (const b of rest) {
      // a child who lives in the house or works in the business is preferred
      const pref = heirs.find(h => !h.spouse && (h.p.home === b.id || h.p.job === b.id));
      const h = pref && want(pref) > bval(b) * 0.5 ? pref : heirs.slice().sort((x, y) => want(y) - want(x))[0];
      this.giveBuilding(b, h.p); give(h, bval(b));
      notes.get(h.p.id).push(b.ent ? b.ent.name : `${BUILDINGS[b.type].name} #${b.id}`);
    }
    // 4) land: divided in blocks
    tiles.sort((x, y) => Math.floor(x / MAP) - Math.floor(y / MAP) || x % MAP - y % MAP);
    let ti = 0;
    const landHeirs = heirs.filter(h => !h.spouse || heirs.length === 1);
    const tileShare = landHeirs.map(h => ({ h, n: 0 }));
    for (const i of tiles) {
      // land under a house or business someone (e.g. a child) already built goes to that building's owner
      const ob = Game.grid && Game.grid[i];
      if (ob && ob.owner && this.alive(this.get(ob.owner))) {
        a[i] = ob.owner; const h = heirs.find(x => x.p.id === ob.owner); if (h) give(h, price); ti++; continue;
      }
      const t = tileShare.slice().sort((x, y) => want(y.h) - want(x.h))[0];
      a[i] = t.h.p.id; give(t.h, price); t.n++; ti++;
    }
    for (const t of tileShare) if (t.n) notes.get(t.h.p.id).push(`${t.n} tiles of land`);
    if (ti) Land.ver++;
    // 5) the car
    if (p.car) {
      const h = sp || heirs.slice().sort((x, y) => want(y) - want(x))[0];
      if (!h.p.car || VEHICLES[h.p.car.m].price < VEHICLES[p.car.m].price) { h.p.car = p.car; notes.get(h.p.id).push(`a ${VEHICLES[p.car.m].name}`); }
      give(h, carVal);
      p.car = null;
    }
    // 6) money evens out the shares
    if (money > 0) {
      const def = heirs.map(h => Math.max(0, want(h)));
      const dsum = def.reduce((s, v) => s + v, 0);
      heirs.forEach((h, k) => {
        const v = dsum > 0 ? money * def[k] / dsum : money * h.share;
        if (v <= 0) return;
        h.p.bal += v; give(h, v);
        notes.get(h.p.id).push(tk(v));
      });
      this.addLedger('inheritance', p.id, heirs.map(h => h.p.id).join(','), money, `Estate of ${this.name(p)}`);
    }
    p.bal = 0;
    // 7) a child who received a house or business worth more than their share pays the others
    //    (the surviving spouse keeps the family home without paying)
    const under = () => heirs.filter(h => !h.spouse && want(h) > 0.5);
    for (const h of heirs) {
      if (h.spouse) continue;
      const owe = -want(h);
      if (owe <= 0.5 || !under().length) continue;
      const pay = Math.min(Math.max(0, h.p.bal), owe);
      if (pay <= 0) { notes.get(h.p.id).push(`(owes ${tk(owe)} to the other heirs)`); continue; }
      h.p.bal -= pay; give(h, -pay);
      const others = under(), dsum = others.reduce((t, o) => t + want(o), 0);
      for (const o of others) { const v = pay * want(o) / dsum; o.p.bal += v; give(o, v); }
      notes.get(h.p.id).push(`paid ${tk(pay)} to the other heirs to keep it`);
      this.addLedger('inheritance', h.p.id, others.map(o => o.p.id).join(','), pay, `Share of ${this.name(p)}'s estate`);
    }
    for (const h of heirs) {
      const n = notes.get(h.p.id);
      this.addEv(h.p, `Inherited from ${this.name(p)} (${h.rel === 'grandchild' ? 'grandparent' : 'family'}): ${n.length ? n.join(', ') : 'a share of the estate'} · ${tk(got.get(h.p.id))}`);
    }
    if (total > 5) {
      const kids = heirs.filter(h => !h.spouse);
      this.addNews('estate', `The estate of ${this.name(p)} (${tk(total)}) was divided among ${heirs.length} heir${heirs.length > 1 ? 's' : ''}${sp && kids.length ? `: the ${sp.rel} keeps the home and 1/8, ${kids.length} children share the rest` : ''}. 📜`, heirs.slice(0, 4).map(h => h.p.id));
    }
    p.estate = { total: Math.round(total * 100) / 100, heirs: heirs.map(h => [h.p.id, Math.round(got.get(h.p.id) * 100) / 100, h.rel]) };
  },
  giveBuilding(b, to) {
    b.owner = to.id;
    Land.transfer(b, to.id);
    if (b.forSale && BUILDINGS[b.type].cat === 'house' && Life.residentsOf(b).some(r => r.id === to.id)) b.forSale = 0;
  },
});

/* ================= the state buys forest ================= */
Object.assign(Gov, {
  forestPrice(cx, cy) { return Math.round(Game.expandCost().coins * (Game.chunkBuyable(cx, cy) ? 1 : 1.25)); },
  buyForest(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= CHUNKS || cy >= CHUNKS || Game.chunkUnlocked(cx, cy)) return 'owned';
    const cost = this.forestPrice(cx, cy);
    if (Game.s.coins < cost) return 'money';
    this.spend('landBuy', cost, false, 'Forest');
    Game.s.chunks[cy * CHUNKS + cx] = true;
    Game.s.expansions++;
    const a = Land.arr(), sale = Land.sale();
    for (let y = cy * CHUNK; y < cy * CHUNK + CHUNK; y++) for (let x = cx * CHUNK; x < cx * CHUNK + CHUNK; x++) { a[y * MAP + x] = GOV_LAND; delete sale[y * MAP + x]; }
    Land.ver++; Game.dirtyGrid = true;
    this.log('🌲', `Bought a forest (${CHUNK}×${CHUNK} tiles) as government land`, cost, 'out');
    Life.addNews('land', `The government bought a forest area as state land for ${tk(cost)}. 🌲🏛️`, []);
    Events.emit('expanded', { cx, cy });
    return null;
  },
});

(function wireEstate() {
  const baseDie = Life.die;
  Life.die = function (p) {
    Game.rebuildGrid();
    this.settleEstate(p);
    baseDie.call(this, p);
  };
})();
