/* MRB World — the government's accounts, land and own enterprises (UI). */
'use strict';

Object.assign(UI, {
  /* ================= budget statement ================= */
  gov_budget() {
    const g = Gov.book(), s = Game.s;
    const lm = g.lastMo || { in: {}, out: {}, sub: {} }, ty = g.y, ly = g.last || { in: {}, out: {} };
    const net = b => Gov.sum(b.in) - Gov.sum(b.out);
    const col = v => `<b class="tk ${v < 0 ? 'neg' : ''}">${tk(v)}</b>`;
    let h = `<div class="card office-hero"><img class="portrait" src="${this.mayorPortrait()}" alt="">
      <div class="body"><div class="muted">Government of</div><div class="nm" style="font-size:20px">${esc(s.town || 'My Town')}</div>
      <div class="muted" style="font-size:12px">Every taka the state earns and spends. Citizens build with their own money; what the state builds is paid from here and its income comes back here.</div></div></div>`;
    h += `<div class="grid sm" style="margin-top:10px">
      <div class="card"><div class="ic" style="font-size:26px;height:30px">🏛️</div><div class="nm ${s.coins < 0 ? 'tk neg' : ''}">${tk(s.coins)}</div><div class="ds">Treasury now</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">📅</div><div class="nm">${col(net(lm))}</div><div class="ds">Last month’s result</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">📆</div><div class="nm">${col(net(ty))}</div><div class="ds">${Life.year()} so far</div></div>
      <div class="card"><div class="ic" style="font-size:26px;height:30px">🗓️</div><div class="nm">${g.last ? col(net(ly)) : '—'}</div><div class="ds">${Life.year() - 1}</div></div></div>`;
    // the statement
    const head = `<div class="gov-row" style="font-size:11px;color:var(--ink-soft)"><span class="lbl"></span><span style="min-width:78px;text-align:right">Last month</span><span style="min-width:86px;text-align:right">${Life.year()}</span><span style="min-width:86px;text-align:right">${Life.year() - 1}</span></div>`;
    const row = (label, a, b, c, bold, sub) => `<div class="gov-row" style="${bold ? 'font-weight:700;' : ''}${sub ? 'font-size:12px;color:var(--ink-soft);padding-left:14px' : ''}"><span class="lbl">${label}</span><span style="min-width:78px;text-align:right">${tk(a)}</span><span style="min-width:86px;text-align:right">${tk(b)}</span><span style="min-width:86px;text-align:right">${g.last ? tk(c) : '—'}</span></div>`;
    const section = (dir, groups) => {
      let out = '';
      const all = new Set([...Object.keys(lm[dir]), ...Object.keys(ty[dir]), ...Object.keys(ly[dir] || {})]);
      const listed = new Set(groups.flatMap(([, ks]) => ks));
      const extra = [...all].filter(k => !listed.has(k));
      for (const [name, ks0] of groups.concat(extra.length ? [['Other', extra]] : [])) {
        const ks = ks0.filter(k => (lm[dir][k] || ty[dir][k] || (ly[dir] || {})[k]) > 0.005);
        if (!ks.length) continue;
        const sum = o => ks.reduce((a, k) => a + ((o || {})[k] || 0), 0);
        out += row(name, sum(lm[dir]), sum(ty[dir]), sum(ly[dir]), true);
        for (const k of ks) out += row(GOV_LABEL[k] || k, lm[dir][k] || 0, ty[dir][k] || 0, (ly[dir] || {})[k] || 0, false, true);
      }
      return out || '<div class="muted" style="font-size:12px">Nothing yet.</div>';
    };
    h += `<div class="section-title">📥 Income</div><div class="card" style="text-align:left;align-items:stretch">${head}${section('in', INCOME_GROUPS)}
      ${row('Total income', Gov.sum(lm.in), Gov.sum(ty.in), Gov.sum(ly.in), true)}</div>`;
    h += `<div class="section-title">📤 Spending</div><div class="card" style="text-align:left;align-items:stretch">${head}${section('out', SPEND_GROUPS)}
      ${row('Total spending', Gov.sum(lm.out), Gov.sum(ty.out), Gov.sum(ly.out), true)}</div>`;
    h += `<div class="card" style="text-align:left;align-items:stretch;margin-top:8px">${head}${row(net(ty) >= 0 ? '✅ Surplus' : '⚠️ Deficit', net(lm), net(ty), net(ly), true)}</div>`;
    // VAT in detail
    const vatY = (ty.sub || {})['in:vat'] || {}, vatM = (lm.sub || {})['in:vat'] || {};
    const vatKeys = [...new Set([...Object.keys(vatY), ...Object.keys(vatM)])].sort((a, b) => (vatY[b] || 0) - (vatY[a] || 0));
    h += `<div class="section-title">🧾 VAT (${Gov.g.r.vat}%) in detail</div><div class="card" style="text-align:left;align-items:stretch">
      <div class="muted" style="font-size:12px">VAT is added to everything households buy (food, clothes, soap, doctor visits, transport, comforts), to cars and to new homes. Businesses buying raw materials pay no VAT.</div>
      ${vatKeys.length ? vatKeys.map(k => `<div class="gov-row"><span class="lbl">${esc(k)}</span><span style="min-width:78px;text-align:right">${tk(vatM[k] || 0)}</span><span style="min-width:86px;text-align:right">${tk(vatY[k] || 0)}</span></div>`).join('') : '<div class="muted">No VAT collected yet this year.</div>'}
      <div class="gov-row" style="font-weight:700"><span class="lbl">VAT total (last month · this year)</span><span style="min-width:78px;text-align:right">${tk(lm.in.vat || 0)}</span><span style="min-width:86px;text-align:right">${tk(ty.in.vat || 0)}</span></div></div>`;
    // salaries & state income by department
    const sal = (ty.sub || {})['out:salaries'] || {}, ent = (ty.sub || {})['in:enterprise'] || {};
    if (Object.keys(sal).length || Object.keys(ent).length) h += `<div class="cols2" style="margin-top:8px">
      <div class="card" style="text-align:left;align-items:stretch"><div class="nm">👷 Salaries by department (${Life.year()})</div>${Object.entries(sal).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="gov-row"><span class="lbl">${esc(k)}</span><b>${tk(v)}</b></div>`).join('') || '<div class="muted">—</div>'}</div>
      <div class="card" style="text-align:left;align-items:stretch"><div class="nm">🏭 Sales of state enterprises (${Life.year()})</div>${Object.entries(ent).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="gov-row"><span class="lbl">${esc(k)}</span><b>${tk(v)}</b></div>`).join('') || '<div class="muted">—</div>'}</div></div>`;
    // monthly chart
    const ms = (g.months || []).slice(-24);
    if (ms.length > 1) {
      const W = 300, H = 90, mx = Math.max(1, ...ms.map(x => Math.max(x.in, x.out))), bw = W / ms.length;
      h += `<div class="section-title">📊 Income & spending, month by month</div><div class="card"><svg viewBox="0 0 ${W} ${H}" style="width:100%;height:110px">${ms.map((x, i) => `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - x.in / mx * (H - 6)).toFixed(1)}" width="${(bw / 2 - 1).toFixed(1)}" height="${(x.in / mx * (H - 6)).toFixed(1)}" fill="#3a9a2a"/><rect x="${(i * bw + bw / 2).toFixed(1)}" y="${(H - x.out / mx * (H - 6)).toFixed(1)}" width="${(bw / 2 - 1).toFixed(1)}" height="${(x.out / mx * (H - 6)).toFixed(1)}" fill="#e74c3c"/>`).join('')}</svg>
        <div class="row between muted" style="font-size:12px;width:100%"><span>${Life.dateStr(ms[0].m - 1)}</span><span style="color:#3a9a2a">■ income</span><span style="color:#e74c3c">■ spending</span><span>${Life.dateStr(ms[ms.length - 1].m - 1)}</span></div></div>`;
    }
    // the government's own transactions
    const log = (g.log || []).slice(0, 25);
    if (log.length) h += `<div class="section-title">📜 Government transactions</div>` + log.map(e => `<div class="news"><span class="ni">${e.i}</span><div><small>${Life.dateStr(e.m)}</small><div>${esc(e.t)}${e.a ? ` · <b class="tk ${e.d === 'out' ? 'neg' : ''}">${e.d === 'out' ? '−' : '+'}${tk(e.a)}</b>` : ''}</div></div></div>`).join('');
    h += `<div class="row center" style="margin-top:12px;gap:8px"><button class="btn btn-sm" data-act="rename">🏷️ Rename town</button></div>`;
    return h;
  },

  /* ================= state property: land & enterprises ================= */
  gov_works() {
    const needs = Gov.needs();
    const pub = Game.s.buildings.filter(b => !b.owner && !b.priv && !['road', 'path', 'decor'].includes(BUILDINGS[b.type].cat) && b.type !== 'field');
    const fields = Game.s.buildings.filter(b => b.type === 'field').length;
    const gt = Gov.govTiles(), pubLand = Land.stateTiles();
    let h = `<div class="card" style="text-align:left;align-items:stretch;margin-bottom:10px">
      <div class="row" style="gap:10px"><div class="ic" style="font-size:30px;height:auto">🏛️</div><div style="flex:1"><div class="nm">The state builds with its own money</div>
      <div class="muted" style="font-size:12px">Build any business (farm, factory, shop…) or public building. It is paid from the treasury, stands on government land, and all its income goes to the treasury. Citizens never build on government land.</div></div></div>
      <div class="row wrap" style="gap:6px;margin-top:8px"><button class="btn btn-sm btn-green" data-act="govBuild">🏗️ Build a state business or building</button><button class="btn btn-sm" data-act="govLandTool">🗺️ Buy / reserve land</button></div></div>`;
    h += `<div class="grid sm"><div class="card"><div class="nm">${gt}</div><div class="ds">Government land tiles</div></div><div class="card"><div class="nm">${pubLand}</div><div class="ds">Public land (for sale to citizens)</div></div>
      <div class="card"><div class="nm">${pub.length}</div><div class="ds">State buildings</div></div><div class="card"><div class="nm">${tk(Gov.sum((Gov.book().y.sub || {})['in:enterprise'] || {}))}</div><div class="ds">State sales in ${Life.year()}</div></div></div>`;
    if (needs.length) h += `<div class="section-title">🗳️ What people say the town needs</div>` + needs.map(([t, why]) => `<div class="news"><span class="ni">${em('📣')}</span><div><b>${BUILDINGS[t].name}</b> · about ${tk(Gov.publicCost(t))}<div class="muted" style="font-size:12px">“${esc(why)}”</div></div></div>`).join('');
    h += `<div class="section-title">🏛️ State buildings & enterprises</div>`;
    if (fields) { const f = Gov.g.farm || {}; h += `<button class="prow" data-act="bInfo" data-id="${Game.s.buildings.find(b => b.type === 'field').id}"><span class="pe">🌾</span><span class="pn"><b>State farms</b><small>${fields} fields · ${(Life.workers.get('farm') || []).length} farmers · sales last month ${tk(f.lastRev || 0)}</small></span></button>`; }
    h += pub.map(b => {
      const st = (Life.workers.get(b.id) || []).length;
      const prof = (b.lastRev || 0) - (b.lastWage || 0);
      return `<button class="prow" data-act="bInfo" data-id="${b.id}"><span class="pe"><img src="${this.thumb(b.type)}" style="width:34px;height:28px;object-fit:contain"></span>
      <span class="pn"><b>State ${BUILDINGS[b.type].name}${b.closed ? ' (closed)' : ''}</b><small>${b.cons !== undefined ? '🚧 Under construction' : `${st} staff · last month: sales ${tk(b.lastRev || 0)}, salaries ${tk(b.lastWage || 0)}`}</small></span>
      ${b.cons === undefined && (b.lastRev || b.lastWage) ? `<span class="pb" style="color:${prof < 0 ? 'var(--red)' : 'var(--green-dark)'}">${tkS(prof)}</span>` : ''}</button>`;
    }).join('');
    return h;
  },

  /* ================= land ================= */
  landPopover(gx, gy, sx, sy) {
    const o = Land.owner(gx, gy), p = o > 0 ? Life.get(o) : null;
    const sale = Land.sale()[gy * MAP + gx];
    const ob = Game.at(gx, gy);
    const cost = Gov.tileCost(gx, gy);
    const lease = Game.s.lease && Life.get(Game.s.lease[gy * MAP + gx]);
    let status, act = '';
    if (o === GOV_LAND) {
      status = '🏛️ Government land — only state buildings may stand here';
      if (!ob) act = `<button class="btn btn-sm btn-grey" data-act="govRelease" data-x="${gx}" data-y="${gy}">↩️ Release to public land</button>`;
    } else if (p) {
      status = `Owned by ${esc(Life.name(p))}${sale ? ` · 🏷️ for sale ${tk(sale)}` : ' · not for sale'}`;
      if (!ob || Land.isObstacle(ob)) act = `<button class="btn btn-sm btn-green ${Game.s.coins < cost ? 'disabled' : ''}" data-act="govAcquire" data-x="${gx}" data-y="${gy}">🏛️ Buy for the state ${tk(cost)}</button>${sale ? '' : '<div class="muted" style="font-size:11px">Not for sale: compulsory purchase at 1.5× its value.</div>'}`;
    } else {
      status = `Public land · citizens can buy it for ${tk(Land.statePrice(gx, gy))}`;
      if (!ob || Land.isObstacle(ob)) act = `<button class="btn btn-sm btn-green" data-act="govAcquire" data-x="${gx}" data-y="${gy}">🏛️ Reserve for the government</button>`;
    }
    this.popover(sx, sy, `<h4>🗺️ Land (${gx}, ${gy})</h4><div class="muted">${status}${ob && Land.isObstacle(ob) ? '<br>Old trees & rocks (cleared when someone builds)' : ''}${lease ? `<br>🌾 Farmed by ${esc(Life.name(lease))} (state lease)` : ''}</div>
      ${p ? `<div class="row" style="margin:6px 0">${this.chipP(p.id)}</div>` : ''}<div class="row wrap" style="gap:6px;margin-top:6px">${act}<button class="btn btn-sm" data-act="govLandTool">🗺️ Land tool</button></div>`);
  },
  enterGovLand() {
    this.closeSheet(); this.closePopover();
    this.mode = 'govland'; this._glSpent = 0; this._glN = 0;
    Render.showGovLand = true;
    this.govLandBar();
  },
  govLandBar() {
    this.setModebar(`<div class="lbl">${em('🗺️')}<span>Tap land to reserve (public) or buy (citizens') for the government${this._glN ? ` · ${this._glN} tiles, ${tk(this._glSpent)}` : ''}</span></div><button class="rnd ok" data-act="govLandDone">✓</button>`);
  },
  govLandTap(sx, sy) {
    const t = Render.screenToTile(sx, sy);
    const x = Math.floor(t[0]), y = Math.floor(t[1]);
    if (x < 0 || y < 0 || x >= MAP || y >= MAP) return;
    const cost = Gov.tileCost(x, y);
    const r = Gov.acquire(x, y);
    const msg = { locked: ['Forest: not part of the town yet', '🌲'], already: ['Already government land', '🏛️'], road: ['Roads are already public', '🛣️'], built: ['Something stands here: buy the building’s land when it is empty', '🏠'], money: ['Not enough money in the treasury', '🏛️'] }[r];
    if (msg) { this.toast(msg[0], msg[1], r === 'money'); Audio2.play(r === 'money' ? 'error' : 'click'); return; }
    this._glN++; this._glSpent += cost;
    Audio2.play(cost ? 'coin' : 'click');
    Render.burst(x + 0.5, y + 0.5, 'spark', 5);
    this.govLandBar(); this.updateHUD();
  },
});

Object.assign(UI.acts, {
  govLandTool() { Audio2.play('click'); UI.enterGovLand(); },
  govLandDone() { UI.mode = null; Render.showGovLand = false; UI.setModebar(null); if (UI._glN) UI.toast(`Government land: ${UI._glN} tiles${UI._glSpent ? ` for ${tk(UI._glSpent)}` : ''}`, '🏛️'); },
  govAcquire(d) {
    const x = +d.x, y = +d.y, cost = Gov.tileCost(x, y);
    const r = Gov.acquire(x, y);
    UI.closePopover();
    if (r === 'money') { UI.toast('Not enough money in the treasury', '🏛️', true); Audio2.play('error'); return; }
    if (r === 'bought' || r === 'reserved') { Audio2.play(cost ? 'coin' : 'click'); UI.toast(cost ? `Bought for the state: ${tk(cost)}` : 'Reserved for the government', '🏛️'); UI.updateHUD(); }
  },
  govRelease(d) { if (Gov.release(+d.x, +d.y)) { UI.closePopover(); UI.toast('Released: citizens may buy this land again', '↩️'); } },
  permitState(d) {
    const a = (Game.s.life.permits || []).find(x => x.id === +d.id);
    if (!a) return;
    const cost = Gov.stateBuildCost(a);
    UI.confirm('Build it with state money?', `The treasury pays about ${tk(cost)}. The government will own it and receive all its income. ${a.kind === 'public' ? '' : `${Life.name(Life.get(a.by))} does not build it.`}`, 'Build', () => {
      const err = Gov.buildForPermit(a);
      if (err) { UI.toast(err, '⚠️', true); Audio2.play('error'); }
      else { Audio2.play('levelup'); UI.toast(`The state is building: ${a.name}`, '🏛️'); }
      UI.openPermits(); UI.updateHUD();
    });
  },
});

(function patchUI8() {
  // taps in the land tool
  const baseTap = UI.handleTap;
  UI.handleTap = function (sx, sy) { if (this.mode === 'govland') return this.govLandTap(sx, sy); return baseTap.call(this, sx, sy); };
  // permits: every card can be built with state money instead
  const basePermits = UI.openPermits;
  UI.openPermits = function () {
    basePermits.call(this);
    const render = this.panel.render;
    this.panel.render = t => {
      let h = render(t);
      h = h.replace('those wait for your decision.</div>', 'those wait for your decision. You can also choose <b>🏛️ State builds</b>: the treasury pays, and the state owns it and keeps its income.</div>');
      return h.replace(/<button class="btn btn-sm btn-red" data-act="permitNo" data-id="(\d+)">Reject<\/button>/g, (m, id) => {
        const a = (Game.s.life.permits || []).find(x => x.id === +id);
        if (!a || a.kind === 'public' || a.kind === 'landbuy') return m;
        if (a.kind === 'bizsale') { const b = Life.bmap.get(a.bid); return b && b.ent ? `<button class="btn btn-sm btn-purple ${Game.s.coins < a.price ? 'disabled' : ''}" data-act="bizStateBuy" data-id="${b.id}">🏛️ State buys ${tkS(a.price)}</button>` + m : m; }
        return `<button class="btn btn-sm btn-purple" data-act="permitState" data-id="${id}">🏛️ State builds ${tkS(Gov.stateBuildCost(a))}</button>` + m;
      });
    };
    this.renderPanel(true);
  };
  // permits decided as "built by the state" show in the decisions list
  NEWS_ICON.state = '🏛️';
  // land drawing: government land in blue with its own sign
  const baseCol = Scene.ownerCol;
  Scene.ownerCol = function (id) { return id === GOV_LAND ? '#2e86de' : baseCol.call(this, id); };
  const baseSign = Scene.drawSign;
  Scene.drawSign = function (ctx, s) {
    if (s.o !== GOV_LAND) return baseSign.call(this, ctx, s);
    const c = Render.tileToWorld(s.x + 0.35, s.y + 0.55);
    ctx.fillStyle = '#5d6d7e'; ctx.fillRect(c[0] - 0.8, c[1] - 14, 1.6, 14);
    ctx.fillStyle = '#eaf3fb'; ctx.strokeStyle = '#2e86de'; ctx.lineWidth = 0.8; ctx.fillRect(c[0] - 7, c[1] - 20, 14, 8); ctx.strokeRect(c[0] - 7, c[1] - 20, 14, 8);
    ctx.fillStyle = '#2e86de'; ctx.fillRect(c[0] - 5.5, c[1] - 17.5, 11, 3);
    const z = Render.cam.zoom;
    if (z > 1.0) {
      ctx.save(); ctx.translate(c[0], c[1] - 23); ctx.scale(1 / z, 1 / z);
      ctx.font = '600 10px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const txt = '🏛️ Government land', tw = ctx.measureText(txt).width + 10;
      Render.roundRect(ctx, -tw / 2, -8, tw, 15, 6, 'rgba(234,243,251,.95)', 'rgba(46,134,222,.6)');
      ctx.fillStyle = '#1f5f9e'; ctx.fillText(txt, 0, 0); ctx.restore();
    }
  };
})();
