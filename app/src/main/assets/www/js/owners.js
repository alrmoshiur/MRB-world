/* MRB World — who owns it, and a way back.
   • Tap any building, house, road or decoration: the first line says who owns
     it and whose land it stands on.
   • Every panel opened from another one (Registry → citizen → home → business …)
     has a ‹ back button in its header; Android's back key does the same. */
'use strict';

Object.assign(UI, {
  roadPopover(o) {
    const [sx, sy] = this.anchor(o);
    const bridge = typeof Water !== 'undefined' && Water.has(o.gx, o.gy);
    const by = Life.get(o.builtBy);
    this.popover(sx, sy, `<h4>${bridge ? '🌉 Bridge' : o.type === 'path' ? '🚶 Footpath' : '🛣️ Road'} <span class="muted" style="font-size:12px">(${o.gx}, ${o.gy})</span></h4>
      <div class="muted">${by ? `A public road, built with ${esc(Life.name(by))}'s own money. Everybody may use it.` : 'A public road built by the government. Everybody may use it.'}</div>`);
  },
  ownerHTML(b) {
    const d = BUILDINGS[b.type];
    if (!d) return '';
    const person = id => { const p = Life.get(id); return p ? this.chipP(p.id) : `<b>${esc(Life.name(p) || 'A citizen')}</b>`; };
    let who, label = 'Owner';
    if (b.owner > 0) {
      who = person(b.owner);
      if (d.cat === 'house' && b.rental) label = 'Landlord';
    } else if (b.builtBy) {
      who = `<b>🏛️ Public</b> <span class="muted">· paid for by</span> ${person(b.builtBy)}`;
    } else if (d.cat === 'road') {
      who = '<b>🏛️ The government</b> <span class="muted">(public road)</span>';
    } else {
      who = `<b>🏛️ The government</b>${b.pub ? ' <span class="muted">(public building)</span>' : d.cat === 'house' ? ' <span class="muted">(state housing)</span>' : ''}`;
    }
    const lo = typeof Land !== 'undefined' ? Land.owner(b.gx, b.gy) : 0;
    const land = lo > 0 ? (lo === b.owner ? '<span class="muted">their own</span>' : person(lo)) : lo === GOV_LAND ? '<b>🏛️ Government land</b>' : '<b>🌐 Public land</b>';
    return `<div class="owner-line"><span>👤 ${label}:</span> ${who}<span class="sep">·</span><span>🗺️ Land:</span> ${land}</div>`;
  },
});

(function wireOwners() {
  /* ---------- owner line on every tap ---------- */
  const baseTap = UI.handleTap;
  UI.handleTap = function (sx, sy) {
    let b = null;
    if (!this.mode && !Render.ghost && !World.hitMayor(sx, sy) && !Render.pickCitizen(sx, sy)) {
      const hit = Render.pick(sx, sy), o = hit && hit.obj;
      if (o && BUILDINGS[o.type] && !this.isObstacle(o) && !o.water) b = o;
    }
    this._tapB = b;
    try { return baseTap.call(this, sx, sy); } finally { this._tapB = null; }
  };
  const basePop = UI.popover;
  UI.popover = function (sx, sy, html, sig) {
    const b = this._tapB;
    if (b) {
      const line = this.ownerHTML(b);
      const i = html.indexOf('</h4>');
      html = i >= 0 ? html.slice(0, i + 5) + line + html.slice(i + 5) : line + html;
    }
    return basePop.call(this, sx, sy, html, sig);
  };

  /* ---------- panel history: a back button in the header ---------- */
  UI.hist = [];
  const opening = [];
  for (const k of Object.keys(UI)) {
    if (!/^open[A-Z]/.test(k) || k === 'openSheet' || typeof UI[k] !== 'function') continue;
    const fn = UI[k];
    UI[k] = function (...args) {
      opening.push({ name: k, args });
      try { return fn.apply(this, args); } finally { opening.pop(); }
    };
  }
  // every change of panel (whichever way it was opened) remembers the one before
  let panelObj = UI.panel || null;
  const $id = id => document.getElementById(id);
  Object.defineProperty(UI, 'panel', {
    configurable: true,
    get() { return panelObj; },
    set(v) {
      const prev = panelObj;
      panelObj = v;
      if (!v) return;
      v.entry = v.entry || (opening.length ? opening[opening.length - 1] : null);
      if (!prev || prev === v || UI._goingBack) return;
      const title = $id('sheet-title').textContent;
      if (prev._title && prev._title !== title) {
        UI.hist.push({ entry: prev.entry, icon: prev._icon, title: prev._title, render: prev.render, opts: { sig: prev.sig, tabs: prev.tabs, tab: prev.tab }, tab: prev.tab, scroll: $id('sheet-body').scrollTop });
        if (UI.hist.length > 25) UI.hist.shift();
      }
    },
  });
  const baseRender = UI.renderPanel;
  UI.renderPanel = function (resetScroll) {
    const r = baseRender.call(this, resetScroll);
    if (this.panel) { this.panel._title = $id('sheet-title').textContent; this.panel._icon = $id('sheet-icon').textContent; }
    this.updateBackBtn();
    return r;
  };
  const baseOpen = UI.openSheet;
  UI.openSheet = function (icon, title, render, opts = {}) {
    const b = this._tapB;
    if (b) { const r = render; render = t => this.ownerHTML(b) + r(t); }
    if (!this.panel && !this._goingBack) this.hist = [];
    return baseOpen.call(this, icon, title, render, opts);
  };
  const baseClose = UI.closeSheet;
  UI.closeSheet = function () { baseClose.call(this); if (!this._goingBack) this.hist = []; this.updateBackBtn(); };
  UI.updateBackBtn = function () {
    const btn = $id('sheet-back');
    if (btn) btn.classList.toggle('hidden', !(this.panel && this.hist.length));
  };
  UI.goBack = function () {
    const h = this.hist.pop();
    if (!h) { this.closeSheet(); return; }
    Audio2.play('close');
    this._goingBack = true;
    try {
      if (h.entry && typeof this[h.entry.name] === 'function') this[h.entry.name](...h.entry.args);
      else {
        $id('sheet-icon').textContent = h.icon; $id('sheet-title').textContent = h.title;
        this.panel = { render: h.render, sig: h.opts.sig, tabs: h.opts.tabs, tab: h.opts.tab };
        this.renderPanel(true);
      }
    } finally { this._goingBack = false; }
    if (this.panel) {
      if (this.panel.tabs && h.tab && this.panel.tabs.some(t => t.id === h.tab)) this.panel.tab = h.tab;
      this.renderPanel(false);
      $id('sheet-body').scrollTop = h.scroll || 0;
    }
    this.updateBackBtn();
  };
  const baseBack = UI.onBack;
  UI.onBack = function () {
    if (!this.modalOpen && document.getElementById('popover').classList.contains('hidden') && this.panel && this.hist.length) { this.goBack(); return true; }
    return baseBack.call(this);
  };
  UI.acts.sheetBack = () => UI.goBack();
  UI.acts.navBack = () => UI.goBack();

  // the button
  const head = document.querySelector('#sheet .sheet-head');
  if (head && !document.getElementById('sheet-back')) {
    const btn = document.createElement('button');
    btn.id = 'sheet-back'; btn.className = 'backbtn hidden'; btn.setAttribute('aria-label', 'Back'); btn.textContent = '‹';
    btn.onclick = e => { e.stopPropagation(); UI.goBack(); };
    head.insertBefore(btn, head.firstChild);
  }
})();
