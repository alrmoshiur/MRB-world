/* MRB World — credit at 10% a year.
   • The state bank lends to citizens to start AND to grow a business
     (a bigger business: more jobs, more output).
   • The government can borrow from its citizens (government bonds) and pays
     them 10% a year; the bonds are repaid after 5 years. */
'use strict';

GOV_DEFAULT.loanRate = 10;
GOV_DEFAULT.autoBorrow = 0;
Object.assign(GOV_LABEL, { borrowed: 'Borrowed from citizens (bonds)', debtInt: 'Interest paid to citizens', debtRepay: 'Bonds repaid to citizens' });
INCOME_GROUPS.push(['🏦 Borrowing', ['borrowed']]);
SPEND_GROUPS.push(['🏦 Government debt', ['debtInt', 'debtRepay']]);
const BOND_YEARS = 5;

Object.assign(Gov, {
  loanRate() { return (this.g.r.loanRate ?? 10) / 100; },
  debt() { return this.g.debt || (this.g.debt = []); },
  debtTotal() { return this.debt().reduce((a, d) => a + d.amt, 0); },
  /** borrow from the citizens with savings; returns what was raised */
  borrow(amount, why) {
    const lenders = Life.living.filter(p => Life.ageM(p) >= 216 && p.bal > 150).sort((a, b) => b.bal - a.bal);
    let left = amount, raised = 0, n = 0;
    for (const p of lenders) {
      if (left <= 0.5) break;
      const x = Math.min(left, Math.floor(p.bal * 0.3));
      if (x < 20) continue;
      p.bal -= x; p.bond = (p.bond || 0) + x;
      this.debt().push({ pid: p.id, amt: x, m: Life.month(), due: Life.month() + BOND_YEARS * 12 });
      Life.addEv(p, `Lent ${tk(x)} to the government (bond at ${Math.round(this.loanRate() * 100)}% a year, ${BOND_YEARS} years)`);
      left -= x; raised += x; n++;
    }
    if (raised > 0) {
      this.collect('borrowed', raised, why || 'Government bonds');
      this.log('🏦', `Borrowed from ${n} citizens (${Math.round(this.loanRate() * 100)}% a year)`, raised, 'in');
      Life.addNews('bonds', `The government borrowed ${tk(raised)} from ${n} citizens at ${Math.round(this.loanRate() * 100)}% interest. 🏦`, []);
    }
    return raised;
  },
  repayAll() {
    const tot = this.debtTotal();
    if (Game.s.coins < tot) return false;
    for (const d of this.debt().slice()) this.repay(d);
    return true;
  },
  repay(d) {
    const p = Life.get(d.pid);
    if (this.spend('debtRepay', d.amt, false, 'Bonds') < d.amt) return false;
    if (p) { p.bal += d.amt; p.bond = Math.max(0, (p.bond || 0) - d.amt); if (Life.alive(p)) Life.addEv(p, `The government repaid a bond of ${tk(d.amt)}`); }
    this.g.debt = this.debt().filter(x => x !== d);
    return true;
  },
  /** monthly: interest to every lender, repayment when due, optional automatic borrowing */
  serviceDebt() {
    const r = this.loanRate() / 12;
    for (const d of this.debt().slice()) {
      const p = Life.get(d.pid);
      const interest = d.amt * r;
      const paid = this.spend('debtInt', interest, false, 'Bonds');
      if (paid > 0 && p) { p.bal += paid; p.incY += paid; p.earned += paid; }
      else d.amt += interest;                                   // unpaid interest is added to the debt
      if (Life.month() >= d.due) { if (!this.repay(d)) d.due += 12; }
    }
    // automatic borrowing when the treasury cannot pay next month's salaries
    if (this.g.r.autoBorrow) {
      const need = (this.g.lastMo && this.g.lastMo.out.salaries) || 0;
      if (need > 0 && Game.s.coins < need) this.borrow(need * 3 - Game.s.coins, 'Automatic: to pay salaries');
    }
  },
});

Object.assign(Life, {
  /* bigger businesses: owners borrow to expand when the business is full and profitable */
  expandBusinesses() {
    const m = this.month();
    for (const b of Game.s.buildings) {
      if (!b.priv || !b.ent || b.cons !== undefined || BUILDINGS[b.type].cat === 'house') continue;
      const lv = b.lvl || 1;
      if (lv >= 3 || m - (b.lvlM || b.ent.founded || 0) < 36 || R.rnd() > 0.06) continue;
      const o = this.get(b.owner);
      if (!this.alive(o)) continue;
      const staff = (this.workers.get(b.id) || []).length;
      const slots = Math.round((JOBS[b.type] ? JOBS[b.type][0] : 2) * (1 + 0.6 * (lv - 1)));
      if (staff < slots || (b.ent.prof || 0) <= 0 || Market.opportunity(b.type) < 0.15) continue;
      const cost = Math.round(this.bizCost(b.type) * 0.6 * lv);
      if (o.bal < cost) this.borrow(o, cost - o.bal + 10, `expanding ${b.ent.name}`);
      if (o.bal < cost) continue;
      o.bal -= cost;
      Gov.collect('vat', cost * Gov.rate('vat') / (1 + Gov.rate('vat')), 'Business expansions');
      Market.construction(cost);
      b.lvl = lv + 1; b.lvlM = m;
      b.ent.invest += cost; b.ent.value = Math.round((b.ent.value || 0) + cost * 0.8);
      this.addEv(o, `Expanded ${b.ent.name} to size ${b.lvl} (${tk(cost)}): more workers, more output`);
      this.addNews('expand', `${this.name(o)} expanded ${b.ent.name}: more jobs! 📈`, [o.id]);
    }
  },
});

(function wireFinance() {
  // 10% a year on state bank loans
  Life.repayLoans = function () {
    const g = Gov.g, rate = Gov.loanRate() / 12;
    for (const p of this.living) {
      if (!(p.loan > 0)) continue;
      const interest = p.loan * rate;
      p.loan += interest;
      const pay = Math.min(p.loan, p.loanPay || p.loan);
      const paid = Math.min(Math.max(0, p.bal), pay);
      p.bal -= paid; p.loan -= paid;
      const toInt = Math.min(paid, interest);
      Gov.collect('loanInt', toInt);
      g.loansOut = Math.max(0, (g.loansOut || 0) - (paid - toInt));
      Gov.collect('repaid', paid - toInt);
      if (paid < pay * 0.5) { p.missed = (p.missed || 0) + 1; if (p.missed >= 12) { this.addEv(p, `Could not repay the loan: ${tk(p.loan)} was written off`); g.loansOut = Math.max(0, g.loansOut - p.loan); p.loan = 0; p.defaulted = true; } }
      else p.missed = 0;
      if (p.loan < 0.5) { if (p.loanPay) this.addEv(p, 'Paid back the bank loan in full 🎉'); p.loan = 0; p.loanPay = 0; }
    }
  };
  const baseBorrow = Life.borrow;
  Life.borrow = function (p, amount, what) {
    const got = baseBorrow.call(this, p, amount, what);
    if (got) { p.loanPay = Math.ceil((p.loan || got) / 48 + (p.loan || got) * Gov.loanRate() / 12); p.loanStart = p.loan; }
    return got;
  };
  // a business may take a second loan to grow once the first one is half paid
  const baseRoom = Life.loanRoom;
  Life.loanRoom = function (p) {
    if ((p.loan || 0) > 1 && p.loan < (p.loanStart || p.loan) * 0.5) { const keep = p.loan; p.loan = 0; try { return baseRoom.call(this, p) * 0.5; } finally { p.loan = keep; } }
    return baseRoom.call(this, p);
  };
  // bigger businesses employ and produce more
  const baseSlots = Life.jobSlots;
  Life.jobSlots = function () {
    const slots = baseSlots.call(this);
    for (const s of slots) {
      const b = this.bmap.get(s.key);
      if (!b || !(b.lvl > 1) || b.closed || !JOBS[b.type]) continue;
      const raw = Math.round(JOBS[b.type][0] * (1 + 0.6 * (b.lvl - 1)));
      s.n = Market.laborDemand(Object.assign({}, s, { n: raw }));
    }
    return slots;
  };
  const baseProd = Market.producers;
  Market.producers = function () {
    const out = baseProd.call(this);
    for (const pr of out) if (pr.b && pr.b.lvl > 1) pr.eff *= 1 + 0.1 * (pr.b.lvl - 1);
    return out;
  };
  // monthly: debt service and business growth
  const baseMonthly = Gov.monthly;
  Gov.monthly = function () { this.serviceDebt(); Life.expandBusinesses(); baseMonthly.call(this); };
  // bonds are part of a citizen's wealth; on death they pass to the heirs
  const baseNW = Life.netWorth;
  Life.netWorth = function (p) { return baseNW.call(this, p) + (p.bond || 0); };
  const baseSettle = Life.settleEstate;
  Life.settleEstate = function (p) {
    if (p.bond > 0) {
      // the state repays the bonds into the estate if it can; otherwise the heirs keep them
      const mine = Gov.debt().filter(d => d.pid === p.id);
      for (const d of mine) if (Game.s.coins >= d.amt) { Gov.spend('debtRepay', d.amt, false, 'Estates'); p.bal += d.amt; Gov.g.debt = Gov.debt().filter(x => x !== d); }
      const left = Gov.debt().filter(d => d.pid === p.id);
      if (left.length) {
        const heirs = this.heirsOf(p).map(h => h.p);
        left.forEach((d, i) => { const h = heirs[i % Math.max(1, heirs.length)]; if (h) { d.pid = h.id; h.bond = (h.bond || 0) + d.amt; this.addEv(h, `Inherited a government bond of ${tk(d.amt)}`); } });
      }
      p.bond = 0;
    }
    return baseSettle.call(this, p);
  };
})();

/* ---------- UI: government debt, loans, bigger businesses ---------- */
NEWS_ICON.bonds = '🏦'; NEWS_ICON.expand = '📈';
Object.assign(UI.acts, {
  govBorrow(d) {
    const got = Gov.borrow(+d.v, 'Borrowed by the government');
    if (!got) { UI.toast('Nobody has savings to lend right now', '🏦', true); return; }
    Audio2.play('coin'); UI.toast(`Borrowed ${tk(got)} from citizens at ${Math.round(Gov.loanRate() * 100)}%`, '🏦'); UI.renderPanel(false); UI.updateHUD();
  },
  govRepayAll() {
    if (!Gov.repayAll()) { UI.toast('The treasury does not have enough to repay all bonds', '🏦', true); return; }
    Audio2.play('coin'); UI.toast('All government bonds repaid', '🏦'); UI.renderPanel(false); UI.updateHUD();
  },
  stateExpand(d) {
    const b = UI.byId(d.id); if (!b) return;
    const lv = b.lvl || 1, cost = Math.round(Life.bizCost(b.type) * 0.6 * lv);
    if (lv >= 3) return;
    if (Gov.spend('construction', cost, false, 'Expanding state enterprises') < cost) { UI.toast('Not enough money in the treasury', '🏛️', true); return; }
    Market.construction(cost);
    b.lvl = lv + 1; b.lvlM = Life.month();
    Gov.log('📈', `Expanded the state ${BUILDINGS[b.type].name.toLowerCase()} to size ${b.lvl}`, cost, 'out');
    Audio2.play('levelup'); UI.renderPanel(false); UI.updateHUD();
  },
});
(function patchFinanceUI() {
  const baseBudget = UI.gov_budget;
  UI.gov_budget = function () {
    const h = baseBudget.call(this);
    const debt = Gov.debtTotal(), lenders = new Set(Gov.debt().map(d => d.pid)).size, rate = Math.round(Gov.loanRate() * 100);
    const card = `<div class="section-title">🏦 Government debt</div><div class="card" style="text-align:left;align-items:stretch">
      <div class="gov-row"><span class="lbl"><b>Owed to citizens: ${tk(debt)}</b><small>${lenders} lenders · ${rate}% a year · interest about ${tk(debt * Gov.loanRate() / 12)}/month · bonds are repaid after ${BOND_YEARS} years</small></span></div>
      <div class="row wrap" style="gap:6px;margin-top:6px">${[2000, 10000, 40000].map(v => `<button class="btn btn-sm btn-green" data-act="govBorrow" data-v="${v}">Borrow ${tkS(v)}</button>`).join('')}
      ${debt > 0 ? `<button class="btn btn-sm ${Game.s.coins >= debt ? 'btn-gold' : 'btn-grey'}" data-act="govRepayAll">Repay all ${tkS(debt)}</button>` : ''}</div>
      <div class="gov-row" style="margin-top:6px"><span class="lbl"><b>Borrow automatically</b><small>When the treasury cannot pay next month's salaries</small></span><button class="btn btn-sm ${Gov.g.r.autoBorrow ? 'btn-red' : 'btn-green'}" data-act="govSet" data-k="autoBorrow" data-v="${Gov.g.r.autoBorrow ? 0 : 1}">${Gov.g.r.autoBorrow ? 'Turn off' : 'Turn on'}</button></div></div>`;
    const cut = h.indexOf('<div class="section-title">📥 Income</div>');
    return cut > 0 ? h.slice(0, cut) + card + h.slice(cut) : h + card;
  };
  const baseWel = UI.gov_welfare;
  UI.gov_welfare = function () {
    return baseWel.call(this).replace('<b>Loans for people who start farms & businesses</b>', `<b>Loans to start and to grow farms & businesses · ${Math.round(Gov.loanRate() * 100)}% a year</b>`);
  };
  const baseBudgetP = UI.budgetHTML;
  UI.budgetHTML = function (p) {
    let h = baseBudgetP.call(this, p);
    if (p.bond > 0 && h) h = h.replace('</div>', '</div>').replace(/<\/div>$/, `<div class="frow"><span>Government bonds</span><b>${tk(p.bond)} · earns ${tk(p.bond * Gov.loanRate() / 12)}/month</b></div></div>`);
    return h;
  };
  const baseB = UI.openBuilding;
  UI.openBuilding = function (b) {
    baseB.call(this, b);
    if (!b || b.priv || !this.panel || !RECIPE[b.type] || ['hospital', 'school', 'library', 'cinema'].includes(b.type)) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const lv = b.lvl || 1, cost = Math.round(Life.bizCost(b.type) * 0.6 * lv);
      const btn = lv < 3 && b.cons === undefined ? `<div class="card" style="margin-top:10px;flex-direction:row;gap:8px;text-align:left"><div style="flex:1"><b>📈 Size ${lv} of 3</b><div class="muted" style="font-size:12px">A bigger enterprise employs 60% more people and produces 10% more per worker.</div></div><button class="btn btn-sm btn-green ${Game.s.coins < cost ? 'disabled' : ''}" data-act="stateExpand" data-id="${b.id}">Expand ${tkS(cost)}</button></div>` : '';
      return render(t) + btn;
    };
    this.renderPanel(false);
  };
  const baseEnt = UI.openEnterprise;
  UI.openEnterprise = function (b) {
    baseEnt.call(this, b);
    if (!this.panel || !b.lvl || b.lvl < 2) return;
    const render = this.panel.render;
    this.panel.render = t => render(t).replace('<div class="section-title">👔 Owner</div>', `<div class="muted" style="margin-top:6px">📈 Expanded to size ${b.lvl} of 3</div><div class="section-title">👔 Owner</div>`);
    this.renderPanel(false);
  };
})();
