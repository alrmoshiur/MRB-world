/* MRB World — the stock exchange: citizens own shares of companies.
   • A big, profitable company may go public: its owner keeps 1,000 shares and
     the company sells new shares (a quarter to almost half of the company) to
     citizens. The money goes into the company's capital, to grow with.
   • Citizens with savings buy and sell shares every month. Each investor
     judges a company by what it owns and earns, by how its price has moved
     and by the mood of the market (good and bad years). Prices follow the
     buying and selling: more buyers push a price up, more sellers push it
     down. So a citizen can win or lose: buy low and sell high, or panic and
     sell at a loss. 0.5% share trading tax goes to the treasury.
   • Shareholders get their part of the profit the company pays out
     (dividends), as the owner does.
   • Shares are inherited like a business (eldest son first …). A company that
     goes bankrupt makes its shares worthless; one taken over by the state is
     bought out at the market price.
   • The Registry's 📈 Shares tab is the exchange; every business and citizen
     panel shows its shares. */
'use strict';

const STX = {
  OWNER_SHARES: 1000,
  FEE: 0.005,          // share trading tax
  MIN_AGE: 21 * 12,
};
NEWS_ICON.stx = '📈';
Object.assign(GOV_LABEL, { stx: 'Share trading tax' });
if (typeof INCOME_GROUPS !== 'undefined') INCOME_GROUPS[0][1].push('stx');

const Stocks = {
  get S() { const s = Game.s; return s.stx || (s.stx = { list: {}, sent: 0, idx: [], seq: 0 }); },
  listed(b) { return b && this.S.list[b.id]; },
  /** who holds what: company id → Map(person id → shares) */
  holders() {
    const key = Life.month() + ':' + this._v;
    if (this._hk === key && this._h) return this._h;
    const h = new Map();
    for (const p of Life.living) {
      if (!p.stk) continue;
      for (const id in p.stk) { const q = p.stk[id][0]; if (q > 0) { let m = h.get(+id); if (!m) h.set(+id, m = new Map()); m.set(p.id, q); } }
    }
    this._h = h; this._hk = key;
    return h;
  },
  _v: 0,
  changed() { this._v++; },
  /** shares in citizens' hands (the owner holds the rest) */
  float(id) { let f = 0; const m = this.holders().get(+id); if (m) for (const q of m.values()) f += q; return f; },
  ownerFrac(b) { const L = this.listed(b); return L ? Math.max(0, 1 - this.float(b.id) / L.n) : 1; },
  valueOf(p) { let v = 0; const list = this.S.list; for (const id in p.stk || {}) { const L = list[id]; if (L) v += p.stk[id][0] * L.px; } return v; },
  /** a fair price per share: what the company owns and what it earns */
  fair(b, L) {
    const e = b.ent;
    const book = Company.worth(b) / L.n, earn = Math.max(0, e.prof || 0) / L.n * 9;
    return Math.max(0.01, book * 0.6 + earn * 0.4);
  },
  give(p, id, q, px) {
    if (!p.stk) p.stk = {};
    const h = p.stk[id] || (p.stk[id] = [0, 0]);
    h[1] = (h[0] * h[1] + q * px) / Math.max(1, h[0] + q); h[0] += q;
    h[1] = Math.round(h[1] * 10000) / 10000;
    Life.touch(p); this.changed();
  },
  take(p, id, q) {
    const h = p.stk && p.stk[id];
    if (!h) return;
    h[0] -= q;
    if (h[0] <= 0) delete p.stk[id];
    if (p.stk && !Object.keys(p.stk).length) delete p.stk;
    Life.touch(p); this.changed();
  },
  /** citizens who might invest this month */
  investors() {
    const out = [];
    for (const p of Life.living) {
      if (Life.ageM(p) < STX.MIN_AGE || p.bal < 300 || (p.cls ?? 1) < 1 || p.plan) continue;
      out.push(p);
    }
    return out;
  },
  /** how much of their savings a citizen puts into shares at most */
  budget(p) {
    const risk = p.tr ? (p.tr[0] * 0.6 + (100 - p.tr[1]) * 0.4) / 100 : 0.5;
    return Math.max(0, p.bal - 200) * (0.04 + risk * 0.16) * (0.6 + (p.cls ?? 1) * 0.15);
  },

  /* ---------- monthly ---------- */
  monthly() {
    const S = this.S;
    this.changed();
    this.delist();
    // the mood of the market: good years and bad years
    S.sent = R.clamp((S.sent || 0) * 0.92 + R.gauss(0, 0.025), -0.25, 0.25);
    const inv = this.investors();
    this.ipos(inv);
    let news = 2, cap = 0;
    for (const id in S.list) {
      const L = S.list[id], b = Life.bmap.get(+id);
      if (!b || !b.ent) continue;
      const r = this.trade(b, L, inv);
      cap += L.px * L.n;
      if (news > 0 && Math.abs(r) >= 0.15 && L.hist.length > 3) {
        news--;
        Life.addNews('stx', `${r > 0 ? '📈' : '📉'} Shares of ${b.ent.name} ${r > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(r) * 100)}% this month, to ${tk(L.px)} a share.`, [b.owner].filter(Boolean));
      }
    }
    S.idx.push([Life.month(), Math.round(cap)]);
    if (S.idx.length > 60) S.idx.shift();
  },
  /** a company goes public: it sells new shares to citizens and keeps the money as capital */
  ipos(inv) {
    const S = this.S, m = Life.month();
    const n = Object.keys(S.list).length;
    if (n >= 3 + Math.floor(Life.livingCount / 400) || m - (S.lastIpo ?? -99) < 2 || inv.length < 10) return;
    const ents = Game.s.buildings.filter(b => b.priv && b.ent && b.cons === undefined && !b.closed && !S.list[b.id]);
    if (ents.length < 4) return;
    const worths = ents.map(b => Company.worth(b)).sort((a, b) => a - b);
    const bar = Math.max(1200, worths[Math.floor(worths.length * 0.75)]);
    for (const b of ents) {
      const e = b.ent, o = Life.get(b.owner);
      if (!Life.alive(o) || Life.ageM(o) < 25 * 12 || Life.ageM(o) > 75 * 12) continue;
      if (m - (e.founded || 0) < 36 || (e.prof || 0) <= 0 || Company.worth(b) < bar || Company.pendingSale(b)) continue;
      const ambition = o.tr ? o.tr[0] / 100 : 0.5;
      if (R.rnd() > 0.03 * (0.4 + ambition)) continue;
      // the offer: a share of the company at a fair price
      const own = STX.OWNER_SHARES, f = 0.25 + R.rnd() * 0.2;
      const want = Math.round(own * f / (1 - f));
      const L0 = { n: own, px: 1 };
      const px = Math.round(this.fair(b, L0) * 100) / 100;
      // citizens subscribe
      const buyers = inv.filter(p => p.id !== o.id && p.bal > px * 5).sort(() => R.rnd() - 0.5).slice(0, 80);
      const subs = [];
      let left = want;
      for (const p of buyers) {
        if (left <= 0) break;
        const keen = (p.tr ? p.tr[0] / 100 : 0.5) * 0.6 + (S.sent || 0) + 0.25;
        if (R.rnd() > keen) continue;
        const q = Math.min(left, Math.floor(this.budget(p) / (px * (1 + STX.FEE))));
        if (q < 1) continue;
        subs.push([p, q]); left -= q;
      }
      const sold = want - left;
      if (sold < want * 0.2) { S.lastIpo = m; this.failed = (this.failed || 0) + 1; continue; }
      let raised = 0;
      for (const [p, q] of subs) {
        const pay = q * px, fee = pay * STX.FEE;
        p.bal -= pay + fee; Gov.collect('stx', fee); raised += pay;
        this.give(p, b.id, q, px);
        Life.addEv(p, `Bought ${q} new shares of ${e.name} at ${tk(px)} each (${tk(pay)})`);
      }
      e.cap = (e.cap || 0) + raised;
      MoneyBook.move('ipo', raised);
      S.list[b.id] = { n: own + sold, px, ipo: [m, px, sold], hist: [px], name: e.name, vol: sold };
      S.lastIpo = m;
      Life.addLedger('ipo', subs.map(s => s[0].id).slice(0, 8).join(','), 'company:' + b.id, raised, `${e.name} went public`);
      Life.addEv(o, `Took ${e.name} public: sold ${sold} new shares (${Math.round(sold / (own + sold) * 100)}% of the company) to ${subs.length} citizens for ${tk(raised)}. The money stays in the company`);
      Life.addNews('stx', `📈 ${e.name} went public on the stock exchange! ${subs.length} citizens bought ${sold} shares at ${tk(px)} each. The company raised ${tk(raised)} to grow; ${Life.name(o)} keeps ${Math.round(own / (own + sold) * 100)}%.`, [o.id]);
      return;
    }
  },
  /** a month of trading in one company; returns the price change */
  trade(b, L, inv) {
    const e = b.ent, px0 = L.px, S = this.S;
    const fair = this.fair(b, L);
    const mom = L.hist.length > 1 ? L.hist[L.hist.length - 1] / L.hist[L.hist.length - 2] - 1 : 0;
    const view = () => R.clamp((fair / px0 - 1) * 0.5 + mom * 0.4 + S.sent + R.gauss(0, 0.08), -1, 1);
    const holders = this.holders().get(b.id) || new Map();
    const buys = [], sells = [];
    let bq = 0, sq = 0;
    // holders: take profits, cut losses, need cash, or just change their mind
    for (const [pid, q] of holders) {
      const p = Life.get(pid);
      if (!p || !Life.alive(p)) continue;
      const h = p.stk[b.id], gain = px0 / Math.max(0.01, h[1]) - 1;
      const v = view();
      let sell = 0;
      if (p.bal < 60) sell = Math.ceil(q * 0.5);                                   // needs the money
      else if (gain > 0.5 && R.rnd() < 0.2) sell = Math.ceil(q * (0.3 + R.rnd() * 0.4));     // takes a profit
      else if (gain < -0.3 && R.rnd() < 0.12) sell = q;                              // panics
      else if (v < -0.12 && R.rnd() < 0.35) sell = Math.ceil(q * (0.2 + R.rnd() * 0.6));
      if (sell > 0) { sells.push([p, Math.min(q, sell)]); sq += Math.min(q, sell); }
    }
    // buyers: a few dozen citizens look at the company each month
    const looking = Math.min(inv.length, 25);
    for (let k = 0; k < looking; k++) {
      const p = inv[(R.rnd() * inv.length) | 0];
      if (!p || p.id === b.owner || sells.some(s => s[0] === p) || buys.some(s => s[0] === p)) continue;
      const v = view();
      if (v < 0.08 + R.rnd() * 0.1) continue;
      const have = this.valueOf(p), room = this.budget(p) * 3 - have;
      const q = Math.floor(Math.min(this.budget(p), room) / (px0 * (1 + STX.FEE)));
      if (q < 1) continue;
      buys.push([p, q]); bq += q;
    }
    // the price moves with the orders, and towards what the company is worth
    const pressure = (bq - sq) / Math.max(20, bq + sq);
    let r = 0.06 * pressure + 0.08 * Math.log(fair / px0) + S.sent * 0.15 + R.gauss(0, 0.025);
    r = R.clamp(r, -0.25, 0.25);
    const px = Math.max(0.01, Math.round(px0 * Math.exp(r) * 100) / 100);
    L.px = px;
    // trades at the new price: as many as both sides want
    const Q = Math.min(bq, sq);
    let vol = 0;
    if (Q > 0) {
      const fb = Q / bq, fs = Q / sq;
      let gotB = 0, gotS = 0;
      const sellers = sells.map(([p, q]) => [p, Math.floor(q * fs)]), buyers = buys.map(([p, q]) => [p, Math.floor(q * fb)]);
      // whole shares: the remainder goes to the first in line
      for (const s of sellers) gotS += s[1];
      for (const x of buyers) gotB += x[1];
      const T = Math.min(gotS, gotB);
      let needS = T, needB = T;
      for (const s of sellers) { s[1] = Math.min(s[1], needS); needS -= s[1]; }
      for (const x of buyers) { x[1] = Math.min(x[1], needB); needB -= x[1]; }
      for (const [p, q] of buyers) {
        if (q <= 0) continue;
        const pay = q * px, fee = pay * STX.FEE;
        if (p.bal < pay + fee) continue;              // (cannot happen: bought within their savings)
        p.bal -= pay + fee; Gov.collect('stx', fee);
        this.give(p, b.id, q, px);
        if (pay >= 400 || pay >= p.bal * 0.2) Life.addEv(p, `Bought ${q} shares of ${e.name} at ${tk(px)} (${tk(pay)})`);
      }
      // sellers are paid what the buyers paid (if a buyer dropped out, fewer shares change hands)
      let paidIn = 0; for (const [p, q] of buyers) if (q > 0) paidIn += q;
      for (const s of sellers) { const q = Math.min(s[1], paidIn); s[1] = q; paidIn -= q; }
      for (const [p, q] of sellers) {
        if (q <= 0) continue;
        const h = p.stk[b.id], got = q * px, gain = (px - h[1]) * q;
        p.bal += got;
        p.stkGain = Math.round(((p.stkGain || 0) + gain) * 100) / 100;
        this.take(p, b.id, q);
        vol += q;
        if (got >= 400 || Math.abs(gain) >= 100) Life.addEv(p, `Sold ${q} shares of ${e.name} at ${tk(px)}: ${gain >= 0 ? 'a gain' : 'a loss'} of ${tk(Math.abs(gain))}`);
      }
      MoneyBook.move('shares', vol * px);
    }
    L.vol = vol; L.name = e.name;
    L.hist.push(px);
    if (L.hist.length > 36) L.hist.shift();
    return px / px0 - 1;
  },
  /** the profit a listed company pays out is shared with its shareholders */
  dividends(b, owner, amt) {
    const L = this.listed(b);
    const m = this.holders().get(b.id);
    if (!L || !m || !m.size) return amt;
    const per = amt / L.n;
    let out = 0;
    for (const [pid, q] of m) {
      const p = Life.get(pid);
      if (!p || !Life.alive(p)) continue;
      const x = per * q;
      p.bal += x; p.incY = (p.incY || 0) + x; p.earned += x; p.divs = (p.divs || 0) + x;
      Life.touch(p);
      out += x;
    }
    L.divY = (L.divY || 0) + per;
    MoneyBook.move('dividend', out);
    return amt - out;
  },
  /** companies that are no longer private: bankrupt (shares worthless) or taken by the state (bought out) */
  delist() {
    const S = this.S;
    for (const id in S.list) {
      const L = S.list[id], b = Game.s.buildings.find(x => x.id === +id);
      if (b && b.priv && b.ent) continue;
      const m = this.holders().get(+id) || new Map();
      const bankrupt = !b || b.closed;
      let lost = 0, paid = 0;
      for (const [pid, q] of m) {
        const p = Life.get(pid);
        if (!p) continue;
        const h = p.stk[id];
        if (bankrupt) {
          const loss = q * h[1];
          lost += loss; p.stkGain = Math.round(((p.stkGain || 0) - loss) * 100) / 100;
          Life.addEv(p, `Lost ${tk(loss)}: ${L.name} went bankrupt and its ${q} shares are worthless`);
        } else {
          const x = Gov.spend('bizBuy', q * L.px);
          p.bal += x; paid += x;
          p.stkGain = Math.round(((p.stkGain || 0) + x - q * h[1]) * 100) / 100;
          Life.addEv(p, `The state took over ${L.name} and bought my ${q} shares for ${tk(x)}`);
        }
        this.take(p, id, q);
      }
      if (m.size) Life.addNews('stx', bankrupt
        ? `📉 ${L.name} went bankrupt: ${m.size} shareholders lost ${tk(lost)}. Its shares are worthless.`
        : `🏛️ ${L.name} now belongs to the state: its ${m.size} shareholders were paid ${tk(paid)} at the market price.`, []);
      delete S.list[id];
    }
  },
  /** shares go to the heir, like a business */
  inherit(p) {
    if (!p.stk) return;
    const hr = Life.bizHeir(p), S = this.S;
    for (const id in p.stk) {
      const [q, cost] = p.stk[id], L = S.list[id];
      if (!L) continue;
      if (hr && hr.q) {
        this.give(hr.q, id, q, cost);
        Life.addEv(hr.q, `Inherited ${q} shares of ${L.name} from ${Life.name(p)} (worth ${tk(q * L.px)})`);
      } else L.n = Math.max(1, L.n - q);        // nobody left: the shares are cancelled
    }
    delete p.stk;
    Life.touch(p); this.changed();
  },
};
window.Stocks = Stocks;

(function wireStocks() {
  // the exchange opens after the companies have closed their month
  const baseEnt = Life.enterprises;
  Life.enterprises = function () {
    const r = baseEnt.apply(this, arguments);
    try { Stocks.monthly(); } catch (e) { console.error(e); }
    return r;
  };
  // shareholders get their part of what the company pays out
  const basePay = Company.payOut;
  Company.payOut = function (b, owner, amt) {
    const rest = Stocks.listed(b) ? Stocks.dividends(b, owner, amt) : amt;
    return basePay.call(this, b, owner, rest);
  };
  // shares are inherited
  const baseSettle = Life.settleEstate;
  Life.settleEstate = function (p) {
    try { Stocks.inherit(p); } catch (e) { console.error(e); }
    return baseSettle.call(this, p);
  };

  /* ---------- the exchange in the Registry ---------- */
  const baseOpen = UI.openRegistry;
  UI.openRegistry = function (tab) {
    baseOpen.call(this, tab);
    if (!this.panel || !this.panel.tabs || this.panel.tabs.some(t => t.id === 'shares')) return;
    const i = this.panel.tabs.findIndex(t => t.id === 'biz');
    this.panel.tabs.splice(i >= 0 ? i + 1 : this.panel.tabs.length, 0, { id: 'shares', name: 'Shares', icon: '📈' });
    if (tab === 'shares') this.panel.tab = 'shares';
    this.renderPanel(false);
  };
  const spark = (hist, w = 70, h = 18) => {
    if (!hist || hist.length < 2) return '';
    const lo = Math.min(...hist), hi = Math.max(...hist), k = hi - lo || 1;
    const pts = hist.map((v, i) => `${(i / (hist.length - 1) * w).toFixed(1)},${(h - (v - lo) / k * h).toFixed(1)}`).join(' ');
    const up = hist[hist.length - 1] >= hist[0];
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="vertical-align:middle"><polyline points="${pts}" fill="none" stroke="${up ? '#27ae60' : '#c0392b'}" stroke-width="1.6"/></svg>`;
  };
  const pct = r => `<b style="color:${r >= 0 ? 'var(--green-dark)' : 'var(--red)'}">${r >= 0 ? '▲' : '▼'}${Math.abs(r * 100).toFixed(1)}%</b>`;
  UI.reg_shares = function () {
    const S = Stocks.S, ids = Object.keys(S.list);
    const mood = S.sent > 0.08 ? '🐂 Rising market: investors are optimistic' : S.sent < -0.08 ? '🐻 Falling market: investors are worried' : '⚖️ Calm market';
    const idx = S.idx.map(x => x[1]);
    const cap = ids.reduce((s, id) => s + S.list[id].px * S.list[id].n, 0);
    let h = `<div class="card" style="text-align:left;align-items:stretch;gap:4px"><div class="nm">📈 ${esc(Game.s.town || 'Town')} Stock Exchange</div>
      <div class="frow"><span>${mood}</span>${spark(idx.slice(-24), 90, 22)}</div>
      <div class="frow"><span>Companies listed</span><b>${ids.length}</b></div><div class="frow"><span>All shares together</span><b>${tk(cap)}</b></div>
      <div class="muted" style="font-size:12px">Big, profitable companies sell shares to citizens to raise capital. Citizens with savings buy and sell every month: prices rise when more want to buy, fall when more want to sell, and follow what each company owns and earns. Shareholders get dividends from the profits. Buy low, sell high, or lose. ${Math.round(STX.FEE * 1000) / 10}% trading tax goes to the treasury.</div></div>`;
    if (!ids.length) return h + '<p class="muted" style="text-align:center;margin:16px 0">No company is listed yet. Successful companies go public after a few years.</p>';
    const rows = ids.map(id => ({ id: +id, L: S.list[id], b: Life.bmap.get(+id) })).filter(x => x.b && x.b.ent).sort((a, b) => b.L.px * b.L.n - a.L.px * a.L.n);
    const hm = Stocks.holders();
    h += `<div class="section-title">🏢 Listed companies</div>` + rows.map(({ id, L, b }) => {
      const r = L.hist.length > 1 ? L.px / L.hist[L.hist.length - 2] - 1 : 0, sinceIpo = L.px / L.ipo[1] - 1;
      return `<button class="prow" data-act="ent" data-id="${id}"><span class="pe"><img src="${UI.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span>
        <span class="pn"><b>${esc(b.ent.name)}</b><small>${tk(L.px)} a share ${pct(r)} · since listing ${pct(sinceIpo)} · ${(hm.get(id) || new Map()).size} shareholders</small></span><span class="pb">${spark(L.hist.slice(-12), 50, 16)}</span></button>`;
    }).join('');
    // the best and worst investors
    const inv = [];
    for (const p of Life.living) {
      if (!p.stk && !p.stkGain) continue;
      let open = 0, val = 0;
      for (const id in p.stk || {}) { const L = S.list[id]; if (L) { val += p.stk[id][0] * L.px; open += p.stk[id][0] * (L.px - p.stk[id][1]); } }
      inv.push({ p, val, gain: open + (p.stkGain || 0) + (p.divs || 0) });
    }
    if (inv.length) {
      inv.sort((a, b) => b.gain - a.gain);
      const line = x => `<div class="frow"><span>${UI.chipP(x.p.id)}</span><b style="color:${x.gain >= 0 ? 'var(--green-dark)' : 'var(--red)'}">${x.gain >= 0 ? '+' : '−'}${tk(Math.abs(x.gain))}</b></div>`;
      h += `<div class="section-title">🏆 Best investors</div><div class="card" style="text-align:left;align-items:stretch;gap:2px">${inv.slice(0, 5).map(line).join('')}</div>`;
      const losers = inv.filter(x => x.gain < 0).slice(-5).reverse();
      if (losers.length) h += `<div class="section-title">💸 Biggest losses</div><div class="card" style="text-align:left;align-items:stretch;gap:2px">${losers.map(line).join('')}</div>`;
      h += `<div class="muted" style="font-size:12px;margin-top:4px">${inv.length} citizens own or have owned shares. Gains count price changes, sales and dividends.</div>`;
    }
    return h;
  };
  // the business panel: its shares
  const baseEntP = UI.openEnterprise;
  UI.openEnterprise = function (b, ...rest) {
    baseEntP.call(this, b, ...rest);
    if (!this.panel || !b) return;
    const render = this.panel.render;
    this.panel.render = t => {
      const h = render(t), L = Stocks.listed(b);
      if (!L || !b.ent) return h;
      const hm = Stocks.holders().get(b.id) || new Map(), fl = Stocks.float(b.id);
      const top = [...hm.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6);
      return h + `<div class="section-title">📈 On the stock exchange</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">
        <div class="frow"><span>Share price</span><b>${tk(L.px)} ${spark(L.hist, 80, 18)}</b></div>
        <div class="frow"><span>Listed</span><b>${Life.dateStr(L.ipo[0])} at ${tk(L.ipo[1])}</b></div>
        <div class="frow"><span>Shares</span><b>${L.n} · owner ${Math.round((1 - fl / L.n) * 100)}% · ${hm.size} shareholders</b></div>
        <div class="frow"><span>Company value on the exchange</span><b>${tk(L.px * L.n)}</b></div>
        ${L.div ? `<div class="frow"><span>Dividend last year</span><b>${tk(L.div)} a share</b></div>` : ''}
        ${top.length ? `<div class="muted" style="font-size:12px">Biggest shareholders</div><div class="row wrap" style="gap:4px">${top.map(([pid, q]) => UI.chipP(pid, `${(Life.get(pid) || {}).fn || ''} · ${q}`)).join('')}</div>` : ''}</div>`;
    };
    this.renderPanel(false);
  };
  // the yearly dividend per share
  const baseYear = Life.newYear;
  Life.newYear = function () {
    const r = baseYear.apply(this, arguments);
    for (const id in Stocks.S.list) { const L = Stocks.S.list[id]; L.div = Math.round((L.divY || 0) * 100) / 100; L.divY = 0; }
    return r;
  };
  // the citizen panel: their shares
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    const h = baseCit.call(this, p);
    if (!p || (!p.stk && !p.stkGain && !p.divs)) return h;
    const S = Stocks.S;
    let rows = '', val = 0, open = 0;
    for (const id in p.stk || {}) {
      const L = S.list[id];
      if (!L) continue;
      const [q, c] = p.stk[id], v = q * L.px, g = q * (L.px - c);
      val += v; open += g;
      rows += `<div class="frow"><span><button class="chip" data-act="ent" data-id="${id}">🏢 ${esc(L.name)}</button> ${q} × ${tk(L.px)}</span><b>${tk(v)} <small style="color:${g >= 0 ? 'var(--green-dark)' : 'var(--red)'}">${g >= 0 ? '+' : '−'}${tk(Math.abs(g))}</small></b></div>`;
    }
    const card = `<div class="section-title">📈 Shares</div><div class="card" style="text-align:left;align-items:stretch;gap:4px">${rows || '<div class="muted" style="font-size:12px">No shares now.</div>'}
      ${val ? `<div class="frow"><span>Worth today</span><b>${tk(val)}</b></div><div class="frow"><span>Not yet sold: ${open >= 0 ? 'gain' : 'loss'}</span><b style="color:${open >= 0 ? 'var(--green-dark)' : 'var(--red)'}">${tk(Math.abs(open))}</b></div>` : ''}
      ${p.stkGain ? `<div class="frow"><span>From shares sold: ${p.stkGain >= 0 ? 'gain' : 'loss'}</span><b style="color:${p.stkGain >= 0 ? 'var(--green-dark)' : 'var(--red)'}">${tk(Math.abs(p.stkGain))}</b></div>` : ''}
      ${p.divs ? `<div class="frow"><span>Dividends received</span><b>${tk(p.divs)}</b></div>` : ''}</div>`;
    const cut = h.indexOf('<div class="section-title">📖 Life story</div>');
    return cut > 0 ? h.slice(0, cut) + card + h.slice(cut) : h + card;
  };
})();
