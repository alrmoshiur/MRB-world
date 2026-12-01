/* MRB World — UI for forests bought by the state and for divided estates. */
'use strict';

NEWS_ICON.estate = '📜';
Object.assign(UI, {
  forestPopover(gx, gy, sx, sy) {
    const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK);
    const cost = Gov.forestPrice(cx, cy);
    const next = Game.chunkBuyable(cx, cy);
    this.popover(sx, sy, `<h4>🌲 Forest</h4><div class="muted">${CHUNK}×${CHUNK} tiles of forest, not part of the town yet. ${next ? 'It borders the town.' : 'It does not border the town yet (no road can reach it until the land in between is opened).'}<br>Citizen developers may buy forest next to town; the government can buy any forest.</div>
      <div class="row wrap" style="gap:6px;margin-top:8px"><button class="btn btn-sm btn-green ${Game.s.coins < cost ? 'disabled' : ''}" data-act="buyForest" data-cx="${cx}" data-cy="${cy}">🏛️ Buy as government land ${tk(cost)}</button></div>`);
  },
  estateHTML(p) {
    if (p.dead == null || !p.estate) return '';
    const e = p.estate;
    return `<div class="section-title">📜 Estate & heirs</div><div class="card" style="text-align:left;align-items:stretch;gap:5px">
      <div class="frow"><span>Estate</span><b>${tk(e.total)}</b></div>
      ${e.heirs.length ? e.heirs.map(([id, v, rel]) => `<div class="frow"><span>${esc(rel)}</span><span>${this.chipP(id)} <b>${tk(v)}</b></span></div>`).join('') : '<div class="muted">No family: the estate went to the state.</div>'}
      <div class="muted" style="font-size:11px">Debts are paid first. A surviving spouse keeps the family home and 1/8; the children share the rest equally.</div></div>`;
  },
});
Object.assign(UI.acts, {
  buyForest(d) {
    const cx = +d.cx, cy = +d.cy, cost = Gov.forestPrice(cx, cy);
    UI.closePopover();
    UI.confirm('Buy this forest?', `The treasury pays ${tk(cost)}. The ${CHUNK}×${CHUNK} tiles become government land: only the state may build there (you can release parts to the public later).`, 'Buy', () => {
      const r = Gov.buyForest(cx, cy);
      if (r === 'money') { UI.toast('Not enough money in the treasury', '🏛️', true); Audio2.play('error'); return; }
      if (r) return;
      Audio2.play('unlock'); Render.burst(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2, 'confetti', 24);
      UI.toast(`The forest is now government land (${tk(cost)})`, '🌲'); UI.updateHUD();
    });
  },
});
(function patchUI9() {
  // tapping forest (outside the town) offers the purchase, also in the land tool
  const baseTap = UI.handleTap;
  UI.handleTap = function (sx, sy) {
    if (!Render.ghost && (this.mode === null || this.mode === undefined || this.mode === 'govland')) {
      const w = this.mode ? null : Render.pickCitizen(sx, sy);
      if (!w) {
        const t = Render.screenToTile(sx, sy), gx = Math.floor(t[0]), gy = Math.floor(t[1]);
        if (gx >= 0 && gy >= 0 && gx < MAP && gy < MAP && !Game.isUnlocked(gx, gy)) { this.closePopover(); Audio2.play('click'); this.forestPopover(gx, gy, sx, sy); return; }
      }
    }
    return baseTap.call(this, sx, sy);
  };
  const baseCit = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    const h = baseCit.call(this, p);
    const e = this.estateHTML(p);
    if (!e) return h;
    const cut = h.indexOf('<div class="section-title">📖 Life story</div>');
    return cut > 0 ? h.slice(0, cut) + e + h.slice(cut) : h + e;
  };
  const baseWorks = UI.gov_works;
  UI.gov_works = function () {
    return baseWorks.call(this).replace('<button class="btn btn-sm" data-act="govLandTool">🗺️ Buy / reserve land</button>',
      '<button class="btn btn-sm" data-act="govLandTool">🗺️ Buy / reserve land</button><span class="muted" style="font-size:11px;align-self:center">🌲 Tap any forest on the map to buy it for the state</span>');
  };
})();
