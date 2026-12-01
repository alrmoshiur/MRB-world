/* MRB World — town systems: Town Hall & treasury, policies, happiness,
   businesses, achievements, the Mayor. Extends the Game object. */
'use strict';

Object.assign(Game, {
  /* bring older saves up to date and fill new fields */
  migrate() {
    const s = this.s;
    s.th = s.th || { lv: 1, treasury: 0, last: now(), upEnd: 0 };
    s.policies = s.policies || [];
    s.mayor = s.mayor || { skin: 0, suit: 0, hat: 'top', giftAt: now() + 60000 };
    s.ach = s.ach || {};
    s.stats.built = s.stats.built || 0;
    s.stats.sales = s.stats.sales || 0;
    s.stats.earned = s.stats.earned || 0;
    s.settings.daynight = s.settings.daynight !== false;
    s.settings.weather = s.settings.weather !== false;
    for (const b of s.buildings) {
      const d = BUILDINGS[b.type];
      if (d && d.biz && !b.stock) { b.stock = []; b.reg = 0; b.last = now(); }
    }
    // drop anything unknown (e.g. from a future version) to keep the game safe
    s.buildings = s.buildings.filter(b => BUILDINGS[b.type]);
    for (const k in s.inv) if (!ITEMS[k]) delete s.inv[k];
  },

  /* ---------------- policies ---------------- */
  hasPolicy(id) { return !!(this.s && this.s.policies && this.s.policies.includes(id)); },
  policySlots() { return TOWNHALL[this.s.th.lv - 1].policies; },
  togglePolicy(id) {
    const p = this.s.policies;
    if (p.includes(id)) { this.s.policies = p.filter(x => x !== id); Events.emit('hud'); return true; }
    if (p.length >= this.policySlots()) {
      Events.emit('toast', { text: this.policySlots() ? 'All policy slots in use — upgrade the Town Hall for more' : 'Upgrade the Town Hall to unlock policies', icon: '🏛️', bad: true });
      return false;
    }
    p.push(id);
    this.progress('policy');
    Events.emit('hud');
    return true;
  },
  cropMult() { return this.hasPolicy('farm') ? 0.8 : 1; },
  factoryMult() { return this.hasPolicy('industry') ? 0.85 : 1; },

  /* ---------------- happiness ---------------- */
  happinessParts() {
    let decor = 0, services = 0;
    for (const b of this.s.buildings) {
      const d = BUILDINGS[b.type];
      if (b.cons !== undefined) continue;
      if (d.happy) decor += d.happy;
      if (d.cat === 'community') services += 4;
      if (d.cat === 'business') services += 2;
    }
    const parts = [
      { icon: '🏛️', name: 'Base', v: 45 },
      { icon: '🌳', name: 'Decorations', v: Math.min(40, Math.round(decor * 0.7)) },
      { icon: '🏫', name: 'Services & shops', v: Math.min(20, services) },
    ];
    const pop = this.population(), cap = this.popCap();
    if (cap && pop / cap > 0.92) parts.push({ icon: '😣', name: 'Crowded', v: -6 });
    if (this.hasPolicy('green')) parts.push({ icon: '🌳', name: 'Green City', v: 15 });
    if (this.hasPolicy('festival')) parts.push({ icon: '🎉', name: 'Festival', v: 8 });
    if (this.hasPolicy('tax')) parts.push({ icon: '💰', name: 'Tax Reform', v: -10 });
    return parts;
  },
  happiness() {
    const v = this.happinessParts().reduce((a, p) => a + p.v, 0);
    return Math.max(0, Math.min(100, v));
  },
  happyMult() { return 0.6 + this.happiness() / 100 * 0.8; },
  happyFace(h = this.happiness()) { return h >= 80 ? '😄' : h >= 60 ? '🙂' : h >= 40 ? '😐' : '🙁'; },

  /* ---------------- town hall & treasury ---------------- */
  townHall() { return this.s.buildings.find(b => b.type === 'townhall'); },
  thInfo(lv = this.s.th.lv) { return TOWNHALL[lv - 1]; },
  taxPerMin() {
    const th = this.thInfo();
    return Math.max(1, this.population() * 0.3 * th.tax * this.happyMult() * (this.hasPolicy('tax') ? 1.4 : 1));
  },
  treasuryTick(t) {
    const th = this.s.th;
    const dt = Math.max(0, t - (th.last || t));
    th.last = t;
    th.treasury = Math.min(this.thInfo().treasury, th.treasury + dt / 60000 * this.taxPerMin());
  },
  collectTreasury() {
    const th = this.s.th;
    const c = Math.floor(th.treasury);
    if (c < 1) return false;
    th.treasury -= c;
    const b = this.townHall();
    this.grant({ coins: c, xp: Math.max(1, Math.round(c / 50)) }, b ? b.gx + 1.5 : 24, b ? b.gy + 1.5 : 24);
    this.progress('tax');
    return c;
  },
  thUpgradeState() {
    const th = this.s.th;
    if (!th.upEnd) return 'idle';
    return now() >= th.upEnd ? 'ready' : 'building';
  },
  thUpgradeBlock() {
    const th = this.s.th;
    if (th.lv >= TOWNHALL.length) return 'Max level';
    const next = TOWNHALL[th.lv];
    if (this.s.level < next.req.level) return `Reach level ${next.req.level}`;
    if (th.upEnd) return 'Upgrade in progress';
    return null;
  },
  startThUpgrade() {
    const why = this.thUpgradeBlock();
    if (why) { Events.emit('toast', { text: why, icon: '🏛️', bad: true }); return false; }
    const next = TOWNHALL[this.s.th.lv];
    const mats = { brick: next.req.brick, bolt: next.req.bolt, paint: next.req.paint };
    if (!this.hasItems(mats)) { Events.emit('toast', { text: 'Need more building materials (Mine, orders, clearing land)', icon: '🧱', bad: true }); return false; }
    if (!this.spendCoins(next.req.coins)) return false;
    this.takeItems(mats);
    this.s.th.upEnd = now() + next.build * 1000;
    return true;
  },
  finishThUpgrade() {
    if (this.thUpgradeState() !== 'ready') return false;
    this.s.th.upEnd = 0;
    this.s.th.lv++;
    const b = this.townHall();
    this.grant({ xp: 40 * this.s.th.lv, gems: 3 }, b ? b.gx + 1.5 : 24, b ? b.gy + 1.5 : 24);
    this.progress('thup');
    Sprites.forget('townhall');
    Events.emit('thup', this.s.th.lv);
    return true;
  },
  speedThUpgrade() {
    if (this.thUpgradeState() !== 'building') return false;
    if (!this.spendGems(this.speedCost(this.s.th.upEnd - now()))) return false;
    this.s.th.upEnd = now() - 1;
    return this.finishThUpgrade();
  },

  /* ---------------- businesses ---------------- */
  bizMult() { return 1.6 * this.happyMult() * (this.hasPolicy('commerce') ? 1.25 : 1); },
  bizSlots(b) { return 3 + (b.extra || 0); },
  bizSlotCap() { return 10; },
  bizTick(b, t) {
    const biz = BUILDINGS[b.type].biz;
    if (b.cons !== undefined) { b.last = t; return; }
    if (biz.tourism) {
      const rate = biz.tourism * this.happyMult() * (this.hasPolicy('commerce') ? 1.25 : 1) * (0.5 + this.happiness() / 100);
      b.reg = Math.min(biz.cap, b.reg + Math.max(0, t - b.last) / 60000 * rate);
      b.last = t;
      return;
    }
    const st = biz.sell * 1000;
    let sold = 0;
    while (b.stock.length && t - b.last >= st && b.reg < biz.cap) {
      const s = b.stock[0];
      s.n--;
      b.reg = Math.min(biz.cap, b.reg + ITEMS[s.item].price * this.bizMult());
      if (s.n <= 0) b.stock.shift();
      b.last += st;
      sold++;
    }
    if (sold) this.s.stats.sales += sold;
    if (!b.stock.length || b.reg >= biz.cap) b.last = t;
  },
  bizStock(b, item, n) {
    const biz = BUILDINGS[b.type].biz;
    if (!biz.accepts.includes(item)) return 0;
    n = Math.min(n, this.count(item));
    if (n <= 0) { Events.emit('toast', { text: `No ${ITEMS[item].name} in the barn`, icon: ITEMS[item].icon, bad: true }); return 0; }
    let slot = b.stock.find(s => s.item === item && s.n < this.bizSlotCap());
    if (!slot) {
      if (b.stock.length >= this.bizSlots(b)) { Events.emit('toast', { text: 'Shelves are full', icon: '📦', bad: true }); return 0; }
      if (!b.stock.length) b.last = now();
      slot = { item, n: 0 }; b.stock.push(slot);
    }
    const add = Math.min(n, this.bizSlotCap() - slot.n);
    slot.n += add;
    this.addItem(item, -add);
    this.progress('stock', item, add);
    return add;
  },
  bizCollect(b) {
    const c = Math.floor(b.reg);
    if (c < 1) return 0;
    b.reg -= c;
    const d = BUILDINGS[b.type];
    this.grant({ coins: c, xp: Math.max(1, Math.round(c / 40)) }, b.gx + d.w / 2, b.gy + d.h / 2);
    return c;
  },
  bizNextSale(b) {
    const biz = BUILDINGS[b.type].biz;
    if (biz.tourism || !b.stock.length) return 0;
    return b.last + biz.sell * 1000;
  },
  buyBizSlot(b) {
    if ((b.extra || 0) >= 3) return false;
    if (!this.spendGems(5 + (b.extra || 0) * 5)) return false;
    b.extra = (b.extra || 0) + 1;
    return true;
  },

  /* ---------------- mayor ---------------- */
  mayorGiftReady() { return now() >= (this.s.mayor.giftAt || 0); },
  mayorGift() {
    if (!this.mayorGiftReady()) return null;
    this.s.mayor.giftAt = now() + 20 * 60000;
    const r = Math.random();
    const reward = r < 0.15 ? { gems: 1 } : r < 0.45 ? { [MATERIALS[Math.floor(Math.random() * 3)]]: 1 } : { coins: 40 + this.s.level * 15 };
    return reward;
  },

  /* ---------------- achievements ---------------- */
  statValue(stat) {
    switch (stat) {
      case 'population': return this.population();
      case 'expansions': return this.s.expansions;
      case 'thlv': return this.s.th.lv;
      case 'happiness': return this.happiness();
      default: return this.s.stats[stat] || 0;
    }
  },
  achState(a) {
    const tier = this.s.ach[a.id] || 0;
    const v = this.statValue(a.stat);
    const target = a.tiers[Math.min(tier, a.tiers.length - 1)];
    return { tier, v, target, done: tier >= a.tiers.length, claimable: tier < a.tiers.length && v >= target };
  },
  achReady() { return ACHIEVEMENTS.filter(a => this.achState(a).claimable).length; },
  claimAch(a) {
    const st = this.achState(a);
    if (!st.claimable) return false;
    this.s.ach[a.id] = st.tier + 1;
    this.grant(ACH_REWARDS[st.tier]);
    return true;
  },

  /* ---------------- weather ---------------- */
  rainBoost() {
    let n = 0;
    const t = now();
    for (const b of this.s.buildings) {
      if (b.type === 'field' && b.crop && b.end > t) { b.end -= (b.end - t) * 0.3; n++; }
    }
    return n;
  },
});
