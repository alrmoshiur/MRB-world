/* MRB World — the race between family lines.
   Every family name is a line (Bhuiyan, Khan, Chowdhury …). The Registry's
   🏆 Families tab ranks them: total wealth of all living members (net worth:
   cash, land, homes, businesses, vehicles, bonds, minus loans), members,
   wealth per member, businesses, land and homes, the richest member, and how
   their wealth changed in the last year. Tap a line to see its members.
   When another line becomes the richest, the town news reports it. */
'use strict';

const Clans = {
  /** all lines, richest first (made at most once a month) */
  table() {
    const key = Life.month() + ':' + Life.livingCount;
    if (this._k === key) return this._t;
    const map = new Map();
    const get = ln => { let c = map.get(ln); if (!c) map.set(ln, c = { ln, members: 0, adults: 0, kids: 0, wealth: 0, land: 0, biz: 0, homes: 0, rich: null, richNw: -Infinity, cls: [0, 0, 0, 0, 0] }); return c; };
    for (const p of Life.living) {
      const c = get(p.ln);
      c.members++;
      if (Life.ageM(p) < 216) { c.kids++; c.wealth += Math.max(0, p.bal || 0); continue; }
      c.adults++;
      const a = Life.assets(p);
      c.wealth += a.net; c.land += Land.tilesOwnedBy(p.id).length;
      c.cls[p.cls ?? 1]++;
      for (const b of Life.ownedIndex().get(p.id) || []) { if (b.priv && b.ent) c.biz++; else if (BUILDINGS[b.type].cat === 'house') c.homes++; }
      if (a.net > c.richNw) { c.richNw = a.net; c.rich = p.id; }
    }
    const lines = new Map((Life.lines ? Life.lines() : []).map(l => [l.ln, l]));
    const last = (Life.L.clanYear || {});
    const out = [...map.values()].map(c => Object.assign(c, { avg: c.wealth / Math.max(1, c.members), founded: lines.get(c.ln) || null, lastYear: last[c.ln] ?? null }));
    out.sort((a, b) => b.wealth - a.wealth);
    out.forEach((c, i) => { c.rank = i + 1; });
    this._k = key; this._t = out;
    return out;
  },
  /** once a year: remember the standings, and report a new leader */
  yearly() {
    const t = this.table();
    if (!t.length) return;
    const L = Life.L;
    L.clanYear = Object.fromEntries(t.map(c => [c.ln, Math.round(c.wealth)]));
    const lead = t[0].ln;
    if (L.clanLead && L.clanLead !== lead && t.length > 1) {
      Life.addNews('clan', `🏆 The ${lead} family is now the richest family line in town (${tk(t[0].wealth)}), ahead of the ${L.clanLead} family.`, t[0].rich ? [t[0].rich] : []);
    }
    L.clanLead = lead;
  },
};
window.Clans = Clans;

Object.assign(UI, {
  clanSort: 'wealth',
  reg_lines() {
    const t = Clans.table().slice();
    if (!t.length) return '<p class="muted">No families yet.</p>';
    const key = { wealth: c => c.wealth, avg: c => c.avg, members: c => c.members, biz: c => c.biz, land: c => c.land }[this.clanSort] || (c => c.wealth);
    t.sort((a, b) => key(b) - key(a));
    const top = Math.max(1, ...t.map(key));
    const total = t.reduce((s, c) => s + Math.max(0, c.wealth), 0);
    const medal = i => ['🥇', '🥈', '🥉'][i] || `#${i + 1}`;
    let h = `<div class="card" style="text-align:left;align-items:stretch;margin-bottom:8px"><div class="nm">🏆 Which family line is the richest?</div>
      <div class="muted" style="font-size:12px">All living members of a family name together: their net worth (cash, land, homes, businesses, vehicles, bonds, minus loans). ${t.length} lines · the top three hold ${total ? Math.round(t.slice().sort((a, b) => b.wealth - a.wealth).slice(0, 3).reduce((s, c) => s + Math.max(0, c.wealth), 0) / total * 100) : 0}% of all family wealth.</div></div>
      <div class="fchips">${[['wealth', '💰 Total wealth'], ['avg', '👤 Per member'], ['members', '👥 Members'], ['biz', '🏢 Businesses'], ['land', '🗺️ Land']].map(([k, n]) => `<button class="chip ${this.clanSort === k ? 'on' : ''}" data-act="clanSort" data-k="${k}">${n}</button>`).join('')}</div>`;
    h += t.map((c, i) => {
      const v = key(c), ch = c.lastYear != null ? c.wealth - c.lastYear : null;
      const fmt = this.clanSort === 'wealth' || this.clanSort === 'avg' ? tkS(v) : this.clanSort === 'land' ? `${v} tiles` : `${v}`;
      return `<button class="prow" data-act="clanOpen" data-ln="${esc(c.ln)}" style="flex-wrap:wrap">
        <span class="pe" style="font-size:20px;width:34px;text-align:center">${medal(i)}</span>
        <span class="pn"><b>${c.founded ? '🌱 ' : ''}${esc(c.ln)}</b><small>${c.members} members · ${tkS(c.avg)} each · 🏢 ${c.biz} · 🗺️ ${c.land} · 🏠 ${c.homes}${ch != null ? ` · <span style="color:${ch >= 0 ? '#27ae60' : '#c0392b'}">${ch >= 0 ? '▲' : '▼'} ${tkS(Math.abs(ch))} this year</span>` : ''}</small>
          <i class="wbar" style="display:block;height:6px;margin-top:3px"><i style="width:${Math.max(2, Math.max(0, v) / top * 100)}%;background:${i < 3 ? '#f1c40f' : '#8fb3d9'}"></i></i></span>
        <span class="pb">${fmt}</span></button>`;
    }).join('');
    return h;
  },
  openClan(ln) {
    const c = Clans.table().find(x => x.ln === ln);
    if (!c) return;
    this.openSheet('🏆', `The ${ln} family`, () => {
      const members = Life.living.filter(p => p.ln === ln).map(p => [p, Life.ageM(p) >= 216 ? Life.assets(p).net : Math.max(0, p.bal || 0)]).sort((a, b) => b[1] - a[1]);
      const f = c.founded, fp = f && Life.get(f.founder);
      let h = `<div class="grid sm"><div class="card"><div class="nm">#${c.rank}</div><div class="ds">Rank by wealth</div></div><div class="card"><div class="nm">${tkS(c.wealth)}</div><div class="ds">Total wealth</div></div>
        <div class="card"><div class="nm">${c.members}</div><div class="ds">Living members</div></div><div class="card"><div class="nm">${c.biz}</div><div class="ds">Businesses</div></div>
        <div class="card"><div class="nm">${c.land}</div><div class="ds">Land tiles</div></div><div class="card"><div class="nm">${c.homes}</div><div class="ds">Homes owned</div></div></div>`;
      h += `<p class="muted" style="font-size:12px">${f ? `A new line, founded in ${Life.dateStr(f.m)} by ${fp ? esc(fp.fn) : 'a'} ${esc(f.from)}.` : 'One of the town’s old family lines.'} Adults by class: ${WEALTH_CLASSES.map((w, i) => c.cls[i] ? `${w.icon} ${c.cls[i]}` : '').filter(Boolean).join(' · ')}</p>`;
      h += '<div class="section-title">👥 Members, richest first</div>' + members.slice(0, 120).map(([p, nw]) => `<button class="prow" data-act="cit" data-id="${p.id}"><span class="pe">${this.personEmoji(p)}</span><span class="pn"><b>${esc(Life.name(p))}</b><small>${Life.age(p)} yrs · ${esc(Life.wealthClass(p).name)}${p.job ? ' · ' + esc(Life.jobTitle(p) || '') : ''}</small></span><span class="pb">${tkS(nw)}</span></button>`).join('');
      return h;
    });
  },
});
Object.assign(UI.acts, {
  clanSort(d) { UI.clanSort = d.k; Audio2.play('click'); UI.renderPanel(false); },
  clanOpen(d) { Audio2.play('open'); UI.openClan(d.ln); },
});
NEWS_ICON.clan = '🏆';

(function wireClans() {
  // a Registry tab
  const baseOpen = UI.openRegistry;
  UI.openRegistry = function (tab) {
    baseOpen.call(this, tab);
    if (!this.panel || !this.panel.tabs || this.panel.tabs.some(t => t.id === 'lines')) return;
    // right after Citizens, so it is seen without scrolling the tabs
    const i = this.panel.tabs.findIndex(t => t.id === 'people');
    this.panel.tabs.splice(i >= 0 ? i + 1 : 0, 0, { id: 'lines', name: 'Families', icon: '🏆' });
    if (tab === 'lines') this.panel.tab = 'lines';
    this.renderPanel(false);
  };
  // a button of its own next to the Registry
  const reg = document.getElementById('btn-registry');
  if (reg && !document.getElementById('btn-families')) {
    const btn = document.createElement('button');
    btn.className = 'rbtn small'; btn.id = 'btn-families'; btn.setAttribute('aria-label', 'Family lines: which family is the richest');
    btn.innerHTML = '<span>🏆</span><em>Families</em>';
    btn.onclick = () => { Audio2.play('open'); UI.openRegistry('lines'); };
    reg.after(btn);
  }
  // the yearly race
  const baseYear = Life.newYear;
  Life.newYear = function () { const r = baseYear.apply(this, arguments); try { Clans.yearly(); } catch (e) { console.error(e); } return r; };
  // the online database gets the standings too
  const baseMeta = Cloud.meta;
  Cloud.meta = function () {
    const m = baseMeta.call(this);
    try { m.familyLines = Clans.table().slice(0, 15).map(c => ({ name: c.ln, members: c.members, wealthTaka: Math.round(c.wealth * TK_SCALE), businesses: c.biz, landTiles: c.land, newLine: !!c.founded })); } catch (e) { /* never stop a sync */ }
    return m;
  };
})();
