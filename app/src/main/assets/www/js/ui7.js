/* MRB World — economy UI: the market & supply chain, household budgets,
   production of every workplace, the state bank and import duty. */
'use strict';

const CHAIN_VIEW = [
  ['🌾 Farming', ['grain', 'veg', 'fruit', 'sugar', 'cotton']],
  ['🐄 Livestock', ['feed', 'milk', 'eggs', 'meat', 'wool', 'honey']],
  ['🏭 Food processing', ['bread', 'dairy', 'sweets', 'juice', 'spice']],
  ['🧵 Textiles & goods', ['cloth', 'clothes', 'soap', 'toys', 'furniture', 'gadgets', 'bricks']],
  ['🛎️ Services', ['meals', 'street', 'health', 'schooling', 'leisure']],
];
const PRODUCER_NAME = { crops: 'Farms (state fields, family farms, farmers)', coop: 'Chicken Coop', cowshed: 'Cow Pasture', sheepfold: 'Sheep Meadow', pigsty: 'Pig Farm', apiary: 'Bee Garden', feedmill: 'Feed Mill', bakery: 'Bakery', dairy: 'Dairy', sweets: 'Sweet Shop', juicebar: 'Juice Bar', textile: 'Textile Mill', boutique: 'Boutique', tailor: 'Tailors', toyfactory: 'Toy Factory', toystore: 'Toy Store', soapworks: 'Soap Works', grocery: 'Grocery', mine: 'Mine', cafe: 'Café', fastfood: 'Fast Food', grill: 'Grill', restaurant: 'Restaurant', hotel: 'Hotel', spa: 'Spa', cinema: 'Cinema', library: 'Library', hospital: 'Clinic', school: 'Private School', street: 'Vendors, tea stalls & rickshaws', fishery: 'Fish Farm', goatfarm: 'Goat Farm', oilmill: 'Oil Mill', brickfield: 'Brick Kiln', garments: 'Garment Factory', furniture: 'Furniture Workshop', pharmacy: 'Pharmacy', supermarket: 'Supermarket', electronics: 'Electronics Shop', bazaar: 'Bazaar' };

Object.assign(UI, {
  goodState(g) {
    const x = Market.m.last[g];
    if (!x || x.dem < 0.3) return x && x.made > 0.3 ? ['🟦', 'Exported', '#2e86de'] : ['⚪', 'No demand yet', '#999'];
    if (x.short > 0.5) return ['🔴', 'Short', '#c0392b'];
    if (x.short > 0.15) return ['🟠', 'Partly imported', '#e67e22'];
    if (x.exp > x.dem * 0.3) return ['🟢', 'Surplus, exported', '#27ae60'];
    return ['🟢', 'Enough', '#27ae60'];
  },
  reg_market() {
    const m = Market.m;
    if (!m.last || !m.last.grain) return '<p class="muted" style="text-align:center">The market opens after the first month.</p>';
    const hungry = Life.living.filter(p => (p.fed ?? 1) < 0.6).length;
    let h = `<div class="grid sm">
      <div class="card"><div class="ic" style="font-size:26px;height:30px">🍚</div><div class="nm">${Math.round((m.fed ?? 1) * 100)}%</div><div class="ds">Food needs met</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">🌾</div><div class="nm">${Math.round((m.foodSelf ?? 0) * 100)}%</div><div class="ds">Food grown & made here</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">📦</div><div class="nm">${tkS((m.trade || {}).imp || 0)}</div><div class="ds">Imports / month</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">🚢</div><div class="nm">${tkS((m.trade || {}).exp || 0)}</div><div class="ds">Exports / month</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">😟</div><div class="nm">${hungry}</div><div class="ds">Going hungry</div></div></div>`;
    // what the town lacks and who could fix it
    const sh = Market.shortages(6);
    if (sh.length) {
      h += `<div class="section-title">📣 What the town lacks</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">`;
      h += sh.map(([g, x]) => `<div class="gov-row"><span class="lbl"><b>${GOODS[g].i} ${GOODS[g].n}</b><small>${Math.round(x.short * 100)}% ${GOODS[g].svc && !GOODS[g].imp ? 'not available' : 'imported'} · price ${tk(m.p[g])} (normal ${tk(GOODS[g].p)})</small></span>
        <span class="muted" style="font-size:11px;text-align:right;max-width:45%">Needed: ${Market.producersOf(g).map(t => PRODUCER_NAME[t] || t).join(', ')}</span></div>`).join('');
      h += `<div class="muted" style="font-size:11px;margin-top:4px">Citizens see these shortages and prices: they start farms and businesses that make what is missing.</div></div>`;
    }
    // the supply chain
    h += `<div class="section-title">🔗 Supply chain</div>`;
    h += CHAIN_VIEW.map(([name, goods], i) => `<div class="card" style="text-align:left;align-items:stretch;margin-bottom:6px">
      <div class="row between"><b>${name}</b>${i < CHAIN_VIEW.length - 1 ? '<span class="muted">⬇️</span>' : ''}</div>
      <div class="row wrap" style="gap:4px;margin-top:4px">${goods.map(g => { const x = m.last[g] || {}; const s = this.goodState(g); return `<span class="chip" title="${s[1]}" style="border-color:${s[2]}">${s[0]} ${GOODS[g].i} ${GOODS[g].n} · ${Math.round(x.made || 0)}/${Math.round(x.dem || 0)}</span>`; }).join('')}</div></div>`).join('');
    h += `<div class="muted" style="font-size:11px">Numbers: made in town / needed per month. Crops feed people and animals; feed mills turn grain into feed; farms give milk, eggs, meat and wool; bakeries, dairies and sweet shops process them; cotton and wool become cloth and clothes; mines give bricks for building.</div>`;
    // prices
    h += `<div class="section-title">🏷️ Prices this month</div><div class="card" style="text-align:left;align-items:stretch">`;
    h += Object.keys(GOODS).map(g => {
      const x = m.last[g] || {}, ch = m.p[g] / GOODS[g].p - 1;
      return `<div class="gov-row"><span class="lbl">${GOODS[g].i} ${GOODS[g].n}<small>made ${Math.round(x.made || 0)} · needed ${Math.round(x.dem || 0)} · imported ${Math.round(x.imp || 0)} · exported ${Math.round(x.exp || 0)}</small></span>
        <b>${tk(m.p[g])}</b><span style="min-width:48px;text-align:right;font-size:12px;color:${ch > 0.05 ? 'var(--red)' : ch < -0.05 ? 'var(--green-dark)' : 'var(--ink-soft)'}">${ch > 0 ? '+' : ''}${Math.round(ch * 100)}%</span></div>`;
    }).join('');
    h += '</div>';
    const hist = (m.hist || []).slice(-30);
    if (hist.length > 1) {
      const W = 300, H = 80;
      const line = k => hist.map((x, i) => `${(i / (hist.length - 1) * W).toFixed(1)},${(H - x[k] * (H - 8) - 4).toFixed(1)}`).join(' ');
      h += `<div class="section-title">📈 Food security by year</div><div class="card"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:96px"><polyline points="${line('fed')}" fill="none" stroke="#3a9a2a" stroke-width="3"/><polyline points="${line('self')}" fill="none" stroke="#e67e22" stroke-width="3" stroke-dasharray="5 4"/></svg>
        <div class="row between muted" style="font-size:12px;width:100%"><span>${hist[0].y}</span><span style="color:#3a9a2a">— needs met</span><span style="color:#e67e22">-- grown here</span><span>${hist[hist.length - 1].y}</span></div></div>`;
    }
    return h;
  },
  budgetHTML(p) {
    if (p.dead != null || Life.ageM(p) < 216) return '';
    const inc = p.job === 'self' ? Math.max(0, (p.selfInc || 0) - (p.selfCost || 0)) : p.job ? Life.wageFor(p) / 12 : 0;
    const sp = p.spentM || [0, 0, 0, 0];
    const total = sp.reduce((a, b) => a + b, 0);
    const fed = p.fed ?? 1;
    const kids = p.kids.filter(id => { const k = Life.get(id); return Life.alive(k) && Life.ageM(k) < 216; }).length;
    return `<div class="section-title">🧾 Monthly budget</div><div class="card" style="text-align:left;align-items:stretch;gap:5px">
      <div class="frow"><span>Income</span><b>${tk(inc)}${p.job === 'self' ? ' (own sales)' : ''}</b></div>
      ${TIER_NAMES.map((n, i) => `<div class="frow"><span>${['🌾', '🥚', '👕', '🎁'][i]} ${n}</span><span>${tk(sp[i] || 0)}</span></div>`).join('')}
      <div class="frow"><span>Spent in total</span><b>${tk(total)}${kids ? ` · for ${kids + 1} people` : ''}</b></div>
      <div class="frow"><span>${inc >= total ? 'Saved' : 'Paid from savings'}</span><b style="color:${inc >= total ? 'var(--green-dark)' : 'var(--red)'}">${tk(Math.abs(inc - total))}</b></div>
      <div class="frow"><span>Food</span><b>${fed >= 0.95 ? '🍚 Enough to eat' : fed >= 0.6 ? `🥣 ${Math.round(fed * 100)}% of needs` : `😟 Hungry (${Math.round(fed * 100)}%)`}</b></div>
      ${p.loan > 0 ? `<div class="frow"><span>Bank loan</span><b>${tk(p.loan)} · repaying ${tk(p.loanPay)}/month</b></div>` : ''}
      ${p.defaulted ? '<div class="frow"><span>Credit</span><b style="color:var(--red)">Defaulted on a loan</b></div>' : ''}</div>`;
  },
  productionHTML(b) {
    const t = b.type === 'farmplot' || b.type === 'field' ? 'crops' : b.type;
    const R0 = RECIPE[t];
    if (!R0) return '';
    const pr = (Market._lastProds || []).find(x => x.b === b || (b.type === 'field' && x.key === 'farm'));
    const made = pr && pr.made ? Object.entries(pr.made).filter(([, v]) => v > 0.05) : [];
    const ins = R0.in ? Object.keys(R0.in) : [];
    return `<div class="section-title">🏭 Production last month</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
      ${made.length ? made.map(([g, v]) => `<div class="frow"><span>${GOODS[g].i} ${GOODS[g].n}</span><b>${v.toFixed(1)} · ${tk(v * Market.m.p[g])}</b></div>`).join('') : '<div class="muted">Nothing made (no workers, no customers or no raw materials).</div>'}
      ${ins.length ? `<div class="muted" style="font-size:12px">Uses: ${ins.map(g => `${GOODS[g].i} ${GOODS[g].n}`).join(', ')}</div>` : ''}</div>`;
  },
});

(function patchUI7() {
  UI.openRegistry = function (tab) {
    this.nav = [];
    const tabs = [
      { id: 'people', name: 'Citizens', icon: '👥' }, { id: 'wealth', name: 'Wealth', icon: '💰' }, { id: 'market', name: 'Market', icon: '🛒' }, { id: 'landreg', name: 'Land', icon: '🗺️' },
      { id: 'families', name: 'Homes', icon: '🏠' }, { id: 'biz', name: 'Business', icon: '🏢' }, { id: 'stats', name: 'Census', icon: '📊' }, { id: 'news', name: 'News', icon: '📰' },
    ];
    this.openSheet('📋', `${Game.s.town || 'Town'} Registry`, t => this['reg_' + t](), { tabs, tab: tab || 'people', sig: () => `${Life.month()}` });
    this.bindRegistry();
  };
  // remember the producers of the last market for the building panels
  const baseProds = Market.producers;
  Market.producers = function () { const p = baseProds.call(this); this._lastProds = p; return p; };
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    let h = baseCit.call(this, p);
    const cut = h.indexOf('<div class="section-title">💰 Wealth & land</div>');
    if (cut > 0) h = h.slice(0, cut) + this.budgetHTML(p) + h.slice(cut);
    return h;
  };
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b) {
    baseEnt.call(this, b);
    const render = this.panel.render;
    this.panel.render = t => {
      let h = render(t);
      const e = b.ent || {};
      const cut = h.indexOf('<div class="section-title">👷 Staff</div>');
      const extra = `${e.cost != null ? `<div class="muted" style="font-size:12px;margin-top:6px">Costs last year (wages & raw materials): ${tk(e.cost)} · last month's profit ${tk(e.lastProf || 0)}</div>` : ''}${this.productionHTML(b)}`;
      return cut > 0 ? h.slice(0, cut) + extra + h.slice(cut) : h + extra;
    };
    this.renderPanel(true);
  };
  const baseB = UI.openBuilding;
  UI.openBuilding = function (b) {
    baseB.call(this, b);
    if (!b || b.priv || BUILDINGS[b.type].cat === 'house' || b.type === 'townhall' || !this.panel) return;
    const render = this.panel.render;
    this.panel.render = t => render(t) + (b.closed ? '<p class="muted" style="text-align:center">🏚️ Closed after the business went bankrupt.</p>' : '') + this.productionHTML(b);
    this.renderPanel(true);
  };
  // government: import duty, the state bank
  const baseTax = UI.gov_taxes;
  UI.gov_taxes = function () {
    const r = Gov.g.r, y = Gov.g.y.in;
    const row = `<div class="card" style="text-align:left;align-items:stretch;margin-top:8px"><div class="gov-row"><span class="lbl"><b>${GOV_LABEL.duty}</b><small>on everything bought from other towns · this year ${tk(y.duty || 0)} · protects local farms & factories but raises prices</small></span>
      <span class="stepper"><button class="btn btn-sm btn-grey" data-act="govRate" data-k="duty" data-d="-5" data-max="60">−</button><b>${(+r.duty).toFixed(0)}%</b><button class="btn btn-sm btn-grey" data-act="govRate" data-k="duty" data-d="5" data-max="60">+</button></span></div></div>`;
    return baseTax.call(this) + row;
  };
  const baseWel = UI.gov_welfare;
  UI.gov_welfare = function () {
    const g = Gov.g, r = g.r;
    const borrowers = Life.living.filter(p => p.loan > 0).length;
    const bank = `<div class="section-title">🏦 State bank</div><div class="card" style="text-align:left;align-items:stretch">
      <div class="gov-row"><span class="lbl"><b>Loans for people who start farms & businesses</b><small>${borrowers} borrowers · ${tk(g.loansOut || 0)} lent out · interest this year ${tk(g.y.in.loanInt || 0)}</small></span>
      <button class="btn btn-sm ${r.bank ? 'btn-red' : 'btn-green'}" data-act="govSet" data-k="bank" data-v="${r.bank ? 0 : 1}">${r.bank ? 'Stop lending' : 'Start lending'}</button></div>
      <div class="gov-row"><span class="lbl"><b>🌾 State land for the landless</b><small>${Object.keys(Lease.map()).length} tiles of unused state land farmed by poor families (15% of the harvest goes to the state)</small></span></div></div>`;
    return baseWel.call(this) + bank;
  };
})();
