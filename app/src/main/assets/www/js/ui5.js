/* MRB World — friendlier interface: labelled buttons, live news ticker, cloud status,
   "find on map" for citizens, and a one-time "what's new" guide. */
'use strict';

Object.assign(UI, {
  tickerIdx: 0,
  updateTicker() {
    const el = document.getElementById('ticker');
    if (!el || !Life.ready) return;
    const hide = !!this.panel || !!this.mode || this.modalOpen || !!document.getElementById('title');
    el.classList.toggle('hidden', hide || !Life.news.length);
    if (hide || !Life.news.length) return;
    const n = Life.news[this.tickerIdx % Math.min(6, Life.news.length)];
    this.tickerIdx++;
    el.innerHTML = `<span class="em">${NEWS_ICON[n.t] || '📰'}</span><span class="tx">${esc(n.txt)}</span><small>${Life.dateStr(n.m)}</small>`;
    el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
  },
  locate(pid) {
    const p = Life.get(pid);
    if (!p) return;
    this.closeSheet();
    const on = Commute.agents.some(a => a.pid === pid) || Workers.list.some(w => w.pid === pid);
    if (on) {
      Render.follow = { pid, until: Date.now() + 9000 };
      if (Render.cam.zoom < 1.3) Render.cam.zoom = 1.5;
      this.toast(`Following ${p.fn} — ${Life.activity(p).t}`, '📍');
      return;
    }
    const part = Life.dayPart();
    const work = Commute.workBuilding(p);
    const b = (part === 'day' && work) ? work : p.home ? Life.bmap.get(p.home) : work;
    if (!b) { this.toast(`${p.fn} has no home or workplace on the map`, '📍', true); return; }
    const d = BUILDINGS[b.type];
    Render.centerOn(b.gx + d.w / 2, b.gy + d.h / 2);
    if (Render.cam.zoom < 1.2) Render.cam.zoom = 1.3;
    Render.selected = b;
    setTimeout(() => { if (Render.selected === b) Render.selected = null; }, 4000);
    this.toast(`${p.fn} is ${Life.activity(p).t.toLowerCase()} (inside)`, '📍');
  },
  showWhatsNew() {
    this.showModal(`<div class="ribbon">What's new</div>
      <div style="text-align:left;font-size:14px;line-height:1.6;color:var(--ink-soft);font-weight:500">
      📱 <b>Landscape screen</b> — the game now plays sideways for a wider view of your town.<br>
      🏗️ <b>Citizens develop the town</b> — rich citizens pay from their own bank accounts to buy new land, lay new streets and build schools, clinics, cinemas, mines and factories, and they earn from them.<br>
      📝 <b>You only give permission</b> — every project waits in the Permits Office. If you don't decide within <b>30 minutes</b>, it is approved automatically.<br>
      👷 <b>Every job is visible</b> — farmers ploughing, watering and harvesting, builders, miners, doctors, teachers, factory hands and shopkeepers at work.<br>
      🏡 <b>Families build their own homes</b> and pay for their plots; land money goes to the developer who owns the land.</div>
      <div class="actions"><button class="btn btn-green btn-xl" data-act="closeModal">Great!</button></div>`);
  },
});

Object.assign(UI.acts, {
  locate(d) { Audio2.play('click'); UI.locate(+d.id); },
});

(function patch() {
  // "find on map" in every living citizen's profile
  const base = UI.citizenHTML;
  UI.citizenHTML = function (p) {
    let h = base.call(this, p);
    if (p.dead == null) {
      const marker = '<div class="card now"';
      const i = h.indexOf(marker);
      const btn = `<div class="row center" style="margin-top:10px"><button class="btn btn-sm btn-green" data-act="locate" data-id="${p.id}">📍 Find on map</button></div>`;
      if (i > 0) h = h.slice(0, i) + btn + h.slice(i);
    }
    return h;
  };
  // camera follows a citizen
  const baseFrame = Render.frame;
  Render.frame = function (ts) {
    const f = this.follow;
    if (f) {
      if (Date.now() > f.until || Input.pointers.size) this.follow = null;
      else {
        const a = Commute.agents.find(x => x.pid === f.pid);
        const w = Workers.list.find(x => x.pid === f.pid);
        const pos = a ? Commute.pos(a) : w ? Workers.pos(w) : null;
        if (pos) { const wp = this.tileToWorld(pos[0], pos[1]); this.camTarget = { x: wp[0], y: wp[1] - 20 }; }
        else this.follow = null;
      }
    }
    return baseFrame.call(this, ts);
  };
  // cloud status dot on the settings button
  const baseHUD = UI.updateHUD;
  UI.updateHUD = function () {
    baseHUD.call(this);
    const dot = document.getElementById('badge-cloud');
    if (dot && Game.s && Game.s.cloud) {
      const on = Cloud.enabled();
      dot.classList.toggle('on', on);
      dot.classList.toggle('ok', on && Cloud.status === 'ok');
      dot.classList.toggle('err', on && Cloud.status === 'error');
    }
  };
})();

Events.on('lifeNews', () => { if (!Life.quiet && UI.tickerIdx > 0) UI.tickerIdx = 0; });
setInterval(() => UI.updateTicker(), 5500);
setTimeout(() => {
  const t = document.getElementById('ticker');
  if (t) t.onclick = () => { Audio2.play('open'); UI.openRegistry('news'); };
}, 0);
