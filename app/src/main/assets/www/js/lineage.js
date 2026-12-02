/* MRB World — families and family lines.
   • Couples have about 8 children on average (each woman wishes for 2–14,
     around 8), when there is room at home and the town is happy.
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
  wishKids() { return Math.round(R.clamp(R.gauss(8, 2), 2, 14)); },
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
    if (L && !L.kidsV2 && this.people && this.people.size) {
      L.kidsV2 = true;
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
