/* MRB World — families and family lines.
   • Every couple has about 10 children (each woman wishes for 7–14, around
     10); a crowded home only slows it down a little.
   • People who die without children or grandchildren leave everything to the
     state: money to the treasury, land as government land, homes as state
     rental homes and businesses as state enterprises.
   • About 2% of young people start a family line of their own: at 18 they take
     a new family name (Chowdhury, Patwary, Mirza, Talukdar …), and their
     children carry it on. The Registry's Census lists every family line,
     how many living members it has and who founded it. */
'use strict';

const NEW_LINE_NAMES = ['Patwary', 'Mirza', 'Talukdar', 'Chowdhury', 'Khandaker', 'Sikder', 'Howlader', 'Mridha', 'Biswas', 'Dewan', 'Pramanik', 'Akand',
  'Munshi', 'Kazi', 'Sardar', 'Gazi', 'Matubbar', 'Bepari', 'Mondol', 'Malik', 'Mahmud', 'Ansari', 'Faruqui', 'Tarafdar', 'Zaman', 'Sultan', 'Nawab',
  'Mollik', 'Prodhan', 'Mazumder', 'Bhuiyan', 'Rahman', 'Akhand', 'Daud', 'Hakim', 'Shah', 'Fakir', 'Joarder', 'Khondokar', 'Lashkar'];
const LINE_SHARE = 0.02;

Object.assign(Life, {
  /** how many children a woman wishes for: about 8 on average */
  wishKids() { return Math.round(R.clamp(R.gauss(10.6, 1.3), 7, 14)); },
  lines() { return this.L.lines || (this.L.lines = []); },
  /** young adults who start a new family line */
  newLines() {
    const m = this.month();
    for (const p of this.living) {
      const a = this.ageM(p);
      if (a !== LIFE.ADULT * 12 || p.lineFrom) continue;
      if (R.rnd() >= LINE_SHARE) continue;
      const used = new Set(this.living.map(x => x.ln));
      const free = NEW_LINE_NAMES.filter(n => !used.has(n));
      const ln = free.length ? R.pick(free) : R.pick(NEW_LINE_NAMES.filter(n => n !== p.ln));
      const old = p.ln;
      p.lineFrom = old; p.ln = ln;
      this.lines().push({ ln, from: old, founder: p.id, m });
      this.addEv(p, `Started a new family line: from now on the ${ln} family (born a ${old})`);
      this.addNews('birth', `🌳 ${p.fn} ${old} started a new family line at 18: the ${ln} family. Their children will carry the name ${ln}.`, [p.id]);
    }
  },
});

(function wireLineage() {
  // about 8 children per couple
  const baseMake = Life.makePerson;
  Life.makePerson = function (o) {
    const p = baseMake.call(this, o);
    if (p && p.g === 'f') p.wantKids = this.wishKids();
    return p;
  };
  // older towns: women who still have years to go get the new wish
  const baseIndex = Life.buildIndex;
  Life.buildIndex = function () {
    const r = baseIndex.apply(this, arguments);
    const L = this.L;
    if (L && !L.kidsV3 && this.people && this.people.size) {
      L.kidsV2 = L.kidsV3 = true;
      for (const p of this.people.values()) if (p.g === 'f' && p.dead == null) p.wantKids = Math.max(p.kids.length, this.wishKids());
    }
    return r;
  };
  // new family lines are founded each month
  const baseGrow = Life.growUp;
  Life.growUp = function () { const r = baseGrow.apply(this, arguments); this.newLines(); return r; };
  // the Census lists family lines
  const baseStats = UI.reg_stats;
  UI.reg_stats = function () {
    let h = baseStats.call(this);
    const count = new Map();
    for (const p of Life.living) count.set(p.ln, (count.get(p.ln) || 0) + 1);
    const founded = new Map(Life.lines().map(l => [l.ln, l]));
    const rows = [...count.entries()].sort((a, b) => b[1] - a[1]);
    const mothers = [...Life.people.values()].filter(x => x.g === 'f' && Life.ageM(x) >= 46 * 12 && x.kids.length);
    const avgKids = mothers.length ? (mothers.reduce((t, x) => t + x.kids.length, 0) / mothers.length).toFixed(1) : '—';
    h += `<div class="section-title">🌳 Family lines (${rows.length})</div>
      <p class="muted" style="font-size:12px">Children carry their father's family name. About 2% of young people start a family line of their own at 18. Mothers have had ${avgKids} children on average.</p>`;
    h += rows.map(([ln, n]) => {
      const f = founded.get(ln), fp = f && Life.get(f.founder);
      return `<div class="news"><span class="ni">${f ? '🌱' : '🌳'}</span><div><div><b>${esc(ln)}</b> · ${n} living</div>${f ? `<div class="muted" style="font-size:12px">New line founded in ${Life.dateStr(f.m)} by ${fp ? esc(fp.fn) : 'a'} ${esc(f.from)}${fp ? ` ${this.chipP(fp.id)}` : ''}</div>` : ''}</div></div>`;
    }).join('');
    return h;
  };
})();

/* ---------- no children: the estate goes to the state ---------- */
(function wireChildlessEstates() {
  const baseSettle = Life.settleEstate;
  Life.settleEstate = function (p) {
    if (this.descendants(p).length) return baseSettle.call(this, p);
    // debts are paid first
    if (p.loan > 0) {
      const pay = Math.min(Math.max(0, p.bal), p.loan);
      p.bal -= pay; Gov.collect('repaid', pay, 'From estates');
      Gov.g.loansOut = Math.max(0, (Gov.g.loansOut || 0) - p.loan);
      p.loan = 0; p.loanPay = 0;
    }
    const a = Land.arr(), sale = Land.sale(), price = this.landPrice();
    const money = Math.max(0, p.bal);
    let total = money, nb = 0, nt = 0;
    if (money > 0) { Gov.collect('estate', money, 'Estates without children'); this.addLedger('estate', p.id, 'town', money, `Estate of ${this.name(p)} (no children) → treasury`); }
    for (const b of Game.s.buildings.filter(x => x.owner === p.id)) {
      const d = BUILDINGS[b.type];
      total += (b.ent ? b.ent.value : b.value) || d.cost * 3; nb++;
      // homes become state rental homes (whoever lives there may stay and pay rent); businesses become state enterprises
      if (b.ent && window.Company) Company.dissolve(b, null, 'estate');
      delete b.owner; delete b.priv; delete b.ent; delete b.lvl; delete b.rental; b.forSale = 0;
      for (let y = b.gy; y < b.gy + d.h; y++) for (let x = b.gx; x < b.gx + d.w; x++) { const i = y * MAP + x; a[i] = GOV_LAND; delete sale[i]; }
    }
    for (let i = 0; i < a.length; i++) if (a[i] === p.id) { a[i] = GOV_LAND; delete sale[i]; total += price; nt++; }
    if (Game.s.lease) for (const k in Game.s.lease) if (Game.s.lease[k] === p.id) delete Game.s.lease[k];
    p.bal = 0; p.invTiles = 0; p.invPaid = 0; p.car = null;
    Land.ver++;
    if (total > 1) {
      Gov.log('🏛️', `Estate of ${this.name(p)} (no children) taken by the state${nb ? `: ${nb} building${nb > 1 ? 's' : ''}` : ''}${nt ? `, ${nt} tiles of land` : ''}`, money, 'in');
      this.addNews('estate', `${this.name(p)} died without children. The estate (${tk(total)}) went to the state treasury. 🏛️`, [p.id]);
    }
  };
})();
