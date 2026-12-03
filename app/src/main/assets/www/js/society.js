/* MRB World — a patrilineal society; marriage within one's class.
   • A woman who marries joins her husband's family line, whatever line she was
     born into: she takes his family name (Fatema Khan marries Rahim Bhuiyan and
     becomes Fatema Bhuiyan). Her birth name is remembered ("born a Khan").
     Her wealth now counts for her husband's line in the 🏆 Families ranking.
     Children carry their father's name. Only young men start new family lines.
   • People mostly marry within their own economic class (judged by their
     family's standing: the poor marry the poor, the rich marry the rich).
     A partner one class apart is accepted when nobody fits better; marriages
     across two or more classes happen too, but rarely (love marriages). */
'use strict';

const SOCIETY = {
  LOVE: 0.08,          // share of men who ignore class when they marry
  CLASS_GAP: 48,       // one class of difference weighs like 4 years of age difference
};

Object.assign(Life, {
  /** the class of a person's family: their own, or their parents' if higher (the young live on their family's standing) */
  backgroundCls(p) {
    let c = p.cls ?? 1;
    if (this.ageM(p) < 30 * 12) for (const id of [p.father, p.mother]) { const q = id && this.get(id); if (q && q.dead == null && (q.cls ?? 1) > c) c = q.cls ?? 1; }
    return c;
  },
  /** a wife joins her husband's family line */
  takeHusbandsName(w, h) {
    if (!w || !h || w.g !== 'f' || !h.ln || w.ln === h.ln) return false;
    if (!w.birthLn) w.birthLn = w.ln;
    const old = w.ln;
    w.ln = h.ln;
    this.touch(w);
    return old;
  },
  marriages() {
    const singles = this.living.filter(p => !p.spouse && this.ageM(p) >= Math.max(216, p.marryAge) && this.age(p) <= 60);
    const women = singles.filter(p => p.g === 'f');
    const men = singles.filter(p => p.g === 'm').sort(() => R.rnd() - 0.5);
    if (!women.length || !men.length) return;
    const bg = new Map();
    for (const p of singles) bg.set(p.id, this.backgroundCls(p));
    const taken = new Set();
    for (const h of men) {
      if (R.rnd() > 0.3) continue;
      const love = R.rnd() < SOCIETY.LOVE, hc = bg.get(h.id);
      let best = null, bestS = 1e9;
      for (const w of women) {
        if (taken.has(w.id)) continue;
        const d = Math.abs(h.born - w.born);
        // the longer someone has been single, the wider the age gap they accept (8 → 15 years)
        const lim = Math.min(180, 96 + Math.max(0, this.ageM(h) - h.marryAge, this.ageM(w) - w.marryAge) * 0.5);
        if (d > lim) continue;
        const gap = Math.abs(hc - bg.get(w.id));
        if (gap >= 2 && !love) continue;
        const s = d + (love ? 0 : gap * SOCIETY.CLASS_GAP);
        if (s >= bestS) continue;
        if (this.related(h, w)) continue;
        best = w; bestS = s;
      }
      if (!best) continue;
      taken.add(best.id);
      const gap = Math.abs(hc - bg.get(best.id));
      this.marry(h, best);
      if (gap >= 2) {
        const lo = Math.min(hc, bg.get(best.id)), hi = Math.max(hc, bg.get(best.id));
        const n = this.news[0];
        if (n && n.t === 'marriage') n.txt += ` A love marriage across classes: a ${WEALTH_CLASSES[lo].name.toLowerCase()} family and a ${WEALTH_CLASSES[hi].name.toLowerCase()} family. ❤️`;
        this.L.stats.crossClass = (this.L.stats.crossClass || 0) + 1;
      } else if (gap === 0) this.L.stats.sameClass = (this.L.stats.sameClass || 0) + 1;
      else this.L.stats.nearClass = (this.L.stats.nearClass || 0) + 1;
    }
  },
});

(function wireSociety() {
  // the bride takes the groom's family name
  const baseMarry = Life.marry;
  Life.marry = function (h, w) {
    if (h && w && h.g === 'f' && w.g === 'm') { const t = h; h = w; w = t; }
    const r = baseMarry.call(this, h, w);
    const old = this.takeHusbandsName(w, h);
    if (old) {
      this.addEv(w, `Joined the ${h.ln} family: now ${this.name(w)} (born a ${old})`);
      const n = this.news[0];
      if (n && n.t === 'marriage') n.txt += ` ${w.fn} joins the ${h.ln} family and is now ${this.name(w)}.`;
    }
    return r;
  };
  // older towns: wives and widows take their husband's family name once
  const baseIndex = Life.buildIndex;
  Life.buildIndex = function () {
    const r = baseIndex.apply(this, arguments);
    const L = this.L;
    if (L && !L.patriV1 && this.people && this.people.size) {
      L.patriV1 = this.month();
      let n = 0;
      for (const w of this.people.values()) {
        if (w.g !== 'f' || w.dead != null) continue;
        const h = this.get(w.spouse || w.widow);
        if (h && h.g === 'm' && this.takeHusbandsName(w, h)) n++;
      }
      if (n) this.addNews('marriage', `👪 From now on a bride joins her husband's family line. ${n} wives and widows now carry their husband's family name.`, []);
    }
    return r;
  };
  // only young men found new family lines (a woman's line is her husband's)
  const baseLines = Life.newLines;
  Life.newLines = function () {
    const keep = [];
    for (const p of this.living) if (p.g === 'f' && !p.lineFrom && this.ageM(p) === LIFE.ADULT * 12) { p.lineFrom = '-'; keep.push(p); }
    try { return baseLines.apply(this, arguments); } finally { for (const p of keep) delete p.lineFrom; }
  };
  // the profile: "born a Khan", and the class of each family when they married
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    let h = baseCit.call(this, p);
    if (p && p.birthLn && p.birthLn !== p.ln) {
      h = h.replace(/(<div class="nm" style="font-size:20px">[^<]*<\/div>)/, `$1<div class="muted" style="font-size:12px">Born a ${esc(p.birthLn)} · joined the ${esc(p.ln)} family by marriage</div>`);
    }
    return h;
  };
  // the census explains the custom
  const baseStats = UI.reg_stats;
  UI.reg_stats = function () {
    let h = baseStats.call(this);
    const st = Life.L.stats || {}, tot = (st.sameClass || 0) + (st.nearClass || 0) + (st.crossClass || 0);
    h = h.replace("Children carry their father's family name.", "Children carry their father's family name, and a bride joins her husband's family line and takes his name.");
    if (tot) h += `<div class="section-title">💍 Who marries whom</div><p class="muted" style="font-size:12px">Most people marry within their own economic class. Since this was counted: ${Math.round((st.sameClass || 0) / tot * 100)}% married within their class, ${Math.round((st.nearClass || 0) / tot * 100)}% one class apart and ${Math.round((st.crossClass || 0) / tot * 100)}% across two or more classes (love marriages).</p>`;
    return h;
  };
})();
