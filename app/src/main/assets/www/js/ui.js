/* MRB World — HUD, panels, popovers, placement & interaction flow. */
'use strict';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const em = e => `<span class="em">${e}</span>`;
const COIN = '<span class="coin sm"></span>';
const GEM = em('💎');
const REPEAT_PLACE = new Set(['field', 'road', 'path', 'tree', 'pine', 'flowers', 'bush', 'lamp', 'bench']);

function b_collect(o, hit) {
  if (o.reg >= 1 && (hit.bubble || o.reg >= BUILDINGS[o.type].biz.cap * 0.15)) { Game.bizCollect(o); Audio2.play('coin'); return true; }
  return false;
}

const UI = {
  mode: null,            // null | 'plant' | 'place' | 'edit'
  plantCrop: null,
  panel: null,           // {name, sig, render}
  ctxB: null,
  modalQueue: [], modalOpen: false,
  thumbs: {},
  dragBatch: { n: 0, items: {} },

  init() {
    $('#btn-shop').onclick = () => { Audio2.play('open'); this.openShop(); };
    $('#btn-orders').onclick = () => { Audio2.play('open'); this.openOrders(); };
    $('#btn-barn').onclick = () => { Audio2.play('open'); this.openBarn(); };
    $('#btn-edit').onclick = () => { Audio2.play('click'); this.mode === 'edit' ? this.exitMode() : this.enterEdit(); };
    $('#btn-quests').onclick = () => { Audio2.play('open'); this.openQuests(); };
    $('#quest-mini').onclick = () => { Audio2.play('open'); this.openQuests(); };
    $('#btn-daily').onclick = () => { Audio2.play('open'); this.openDaily(); };
    $('#btn-settings').onclick = () => { Audio2.play('open'); this.openSettings(); };
    $('#pill-coins').onclick = () => { Audio2.play('open'); this.openBank(); };
    $('#pill-gems').onclick = () => { Audio2.play('open'); this.openBank(); };
    $('#pill-pop').onclick = () => { Audio2.play('open'); this.openRegistry(); };
    Events.on('month', () => { Render.syncCitizens(); });
    $('#lvl').onclick = () => { Audio2.play('open'); this.openOffice(); };
    $('#btn-ach').onclick = () => { Audio2.play('open'); this.openAchievements(); };
    $('#btn-permits').onclick = () => { Audio2.play('open'); this.openPermits(); };
    $('#pill-happy').onclick = () => { Audio2.play('open'); this.openOffice('office'); };
    Events.on('thup', () => { this.thumbs2 = {}; });

    $('#sheet-wrap').addEventListener('click', e => {
      if (e.target.closest('[data-close]')) { Audio2.play('close'); this.closeSheet(); return; }
      this.dispatch(e);
    });
    $('#popover').addEventListener('click', e => this.dispatch(e));
    $('#modebar').addEventListener('click', e => this.dispatch(e));
    $('#modal').addEventListener('click', e => this.dispatch(e));
    $('#modal-wrap .modal-backdrop').addEventListener('click', () => { if (this.modalClosable !== false) { Audio2.play('close'); this.closeModal(); } });
    $('#sheet-tabs').addEventListener('click', e => {
      const t = e.target.closest('[data-tab]'); if (!t || !this.panel) return;
      Audio2.play('click');
      this.panel.tab = t.dataset.tab; this.renderPanel(true);
    });

    Events.on('hud', () => this.updateHUD());
    Events.on('inv', () => this.updateHUD());
    Events.on('quests', () => this.updateQuestMini());
    Events.on('toast', d => { this.toast(d.text, d.icon, d.bad); if (d.bad) Audio2.play('error'); });
    Events.on('barnfull', () => { this.toast('Barn is full! Sell goods or upgrade it.', '📦', true); Audio2.play('error'); });
    Events.on('reward', d => this.flyReward(d.r, d.gx, d.gy));
    Events.on('levelup', d => this.showLevelUp(d.level, d.reward));
    Events.on('harvested', d => { Render.burst(d.b.gx + 0.5, d.b.gy + 0.5, 'spark', 6); });
    Events.on('collected', d => {
      Render.burst(d.gx, d.gy, 'spark', 10);
      for (const k in d.items) { Render.floatText(d.gx, d.gy, `+${d.items[k]} ${ITEMS[k].icon}`); this.flyItem(ITEMS[k].icon, d.gx, d.gy, Math.min(4, d.items[k])); }
    });

    setInterval(() => this.tick(), 500);
    this.updateHUD();
    this.updateQuestMini();
  },

  dispatch(e) {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = this.acts[el.dataset.act];
    if (fn) { fn.call(this, el.dataset, el); if (window.AndroidBridge && AndroidBridge.haptic) try { AndroidBridge.haptic(); } catch (err) { /* ignore */ } }
  },

  /* ================= HUD ================= */
  updateHUD() {
    const s = Game.s; if (!s) return;
    const set = (id, v) => { const el = document.getElementById(id); if (el.textContent !== String(v)) { el.textContent = v; const p = el.closest('.pill'); if (p) { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } } };
    set('coins', fmt(s.coins)); set('gems', fmt(s.gems));
    $('#pop').textContent = Life.ready ? fmt(Life.livingCount) : `${Game.population()}/${Game.popCap()}`;
    $('#lvl-num').textContent = s.level;
    const need = xpForLevel(s.level);
    $('#xp-fill').style.width = (s.level >= MAX_LEVEL ? 100 : Math.min(100, s.xp / need * 100)) + '%';
    $('#xp-text').textContent = s.level >= MAX_LEVEL ? 'MAX' : `${s.xp}/${need}`;
    $('#town-name').textContent = s.town || 'My Town';
    $('#clock').textContent = World.clockIcon();
    const hap = Game.happiness();
    $('#happy').textContent = hap + '%';
    $('#happy-face').textContent = Game.happyFace(hap);
    this.badge('badge-ach', Game.achReady());
    if (Life.ready) this.badge('badge-permits', Life.pendingPermits().length);
    const used = Game.barnUsed(), cap = Game.barnCap();
    $('#barn-fill').style.width = Math.min(100, used / cap * 100) + '%';
    $('#barn-fill').parentElement.classList.toggle('full', used >= cap);
    this.badge('badge-orders', Game.readyOrders());
    this.badge('badge-quests', Game.questsReady());
    $('#badge-daily').classList.toggle('on', Game.dailyAvailable());
  },
  badge(id, n) { const b = document.getElementById(id); b.textContent = n; b.classList.toggle('on', n > 0); },
  updateQuestMini() {
    const q = Game.s.quests.active;
    const el = $('#quest-mini');
    const done = q.find(x => x.p >= x.n);
    const cur = done || q[0];
    if (!cur) { el.classList.remove('on'); return; }
    el.classList.add('on');
    el.classList.toggle('done', !!done);
    el.innerHTML = done ? `<div class="qm-t">✅ ${esc(cur.text)}</div><div class="muted" style="font-size:11px">Tap to claim reward!</div>`
      : `<div class="qm-t">${esc(cur.text)}</div><div class="qm-bar"><i style="width:${cur.p / cur.n * 100}%"></i></div>`;
    this.updateHUD();
  },

  tick() {
    if (!Game.s) return;
    Game.update();
    Life.update();
    this.updateHUD();
    // live countdowns
    document.querySelectorAll('[data-end]').forEach(el => {
      const left = (+el.dataset.end - Date.now()) / 1000;
      if (el.dataset.dur) {
        const p = Math.max(0, Math.min(1, 1 - left / +el.dataset.dur));
        const i = el.querySelector('i'); if (i) i.style.width = (p * 100) + '%';
        const sp = el.querySelector('span'); if (sp) sp.textContent = left > 0 ? fmtTime(left) : 'Done!';
      } else el.textContent = left > 0 ? fmtTime(left) : 'Done!';
    });
    document.querySelectorAll('[data-gemcost]').forEach(el => {
      const left = +el.dataset.gemcost - Date.now();
      const c = el.querySelector('b'); if (c) c.textContent = Game.speedCost(left);
    });
    if (this.panel && this.panel.sig) {
      const sig = this.panel.sig();
      if (sig !== this.panel.lastSig) this.renderPanel(false);
    }
    if (this.popSig) { const sig = this.popSig(); if (sig !== this.popLastSig) this.closePopover(); }
    if (Render.ghost) this.updatePlaceBar(true);
  },

  toast(text, icon = 'ℹ️', bad = false) {
    const t = document.createElement('div');
    t.className = 'toast' + (bad ? ' bad' : '');
    t.innerHTML = `${em(icon)}<span>${esc(text)}</span>`;
    const box = $('#toasts');
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), 2600);
  },

  /* ================= flying rewards ================= */
  flyTo(html, fromX, fromY, target, delay = 0) {
    const tgt = typeof target === 'string' ? $(target) : target;
    if (!tgt) return;
    const r = tgt.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const el = document.createElement('div');
    el.className = 'fly'; el.innerHTML = html;
    $('#fly-layer').appendChild(el);
    const sx = fromX + (Math.random() - 0.5) * 30, sy = fromY + (Math.random() - 0.5) * 20;
    const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 80, my = Math.min(sy, ty) - 40 - Math.random() * 40;
    const anim = el.animate([
      { transform: `translate(${sx - 15}px, ${sy - 15}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${sx - 15}px, ${sy - 35}px) scale(1.1)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${mx - 15}px, ${my - 15}px) scale(1)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${tx - 15}px, ${ty - 15}px) scale(.6)`, opacity: 0.9 },
    ], { duration: 850, delay, easing: 'ease-in', fill: 'both' });
    anim.onfinish = () => {
      el.remove();
      tgt.classList.remove('bump'); void tgt.offsetWidth; tgt.classList.add('bump');
    };
  },
  screenOf(gx, gy) {
    if (gx === undefined) return [Render.W / 2, Render.H / 2];
    const s = Render.tileToScreen(gx, gy); return [s[0], s[1] - 30];
  },
  flyItem(icon, gx, gy, n = 1) {
    const [x, y] = this.screenOf(gx, gy);
    for (let i = 0; i < n; i++) this.flyTo(icon, x, y, '#btn-barn', i * 90);
  },
  flyReward(r, gx, gy) {
    if (!r) return;
    const [x, y] = this.screenOf(gx, gy);
    let delay = 0, texts = [];
    if (r.coins) { for (let i = 0; i < Math.min(5, 1 + Math.floor(r.coins / 20)); i++) this.flyTo('<span class="coin"></span>', x, y, '#pill-coins', delay += 70); texts.push(`+${r.coins}●`); Audio2.play('coin'); }
    if (r.xp) { for (let i = 0; i < Math.min(3, 1 + Math.floor(r.xp / 10)); i++) this.flyTo('⭐', x, y, '#lvl', delay += 70); texts.push(`+${r.xp}★`); }
    if (r.gems) { for (let i = 0; i < Math.min(4, r.gems); i++) this.flyTo('💎', x, y, '#pill-gems', delay += 90); texts.push(`+${r.gems}💎`); }
    for (const k in r) if (ITEMS[k] && r[k]) { this.flyTo(ITEMS[k].icon, x, y, '#btn-barn', delay += 90); texts.push(`+${r[k]} ${ITEMS[k].icon}`); }
    if (gx !== undefined && texts.length) {
      texts.forEach((t, i) => setTimeout(() => Render.floatText(gx, gy - i * 0.0, t, t.includes('★') ? '#ffe066' : t.includes('●') ? '#ffd23f' : '#ffffff'), i * 180));
    }
  },

  /* ================= tap handling ================= */
  handleTap(sx, sy) {
    const hadPop = !$('#popover').classList.contains('hidden');
    this.closePopover();
    const g = Render.ghost;
    if (g) {
      const d = BUILDINGS[g.type];
      const t = Render.screenToTile(sx, sy);
      g.gx = Math.max(0, Math.min(MAP - d.w, Math.round(t[0] - d.w / 2)));
      g.gy = Math.max(0, Math.min(MAP - d.h, Math.round(t[1] - d.h / 2)));
      this.updatePlaceBar();
      Audio2.play('click');
      return;
    }
    if (this.mode === 'zone') {
      const t = Render.screenToTile(sx, sy);
      this.paintZone(Math.floor(t[0]), Math.floor(t[1])); Audio2.play('click');
      return;
    }
    if (!this.mode && World.hitMayor(sx, sy)) { this.mayorTap(); return; }
    if (!this.mode) {
      const w = Render.pickCitizen(sx, sy);
      if (w) { Audio2.play('pop'); this.nav = []; this.openCitizen(w); return; }
    }
    const hit = Render.pick(sx, sy);
    const o = hit.obj;
    if (this.mode === 'edit') {
      if (o && BUILDINGS[o.type] && !this.isObstacle(o)) { Audio2.play('pop'); this.startMove(o); }
      return;
    }
    if (this.mode === 'plant') {
      if (o && o.type === 'field') {
        const st = Game.fieldState(o);
        if (st === 'empty') this.plantField(o);
        else if (st === 'ready') this.harvestField(o);
        else this.fieldPopover(o, sx, sy);
        return;
      }
      this.exitMode();
    }
    if (!o) {
      const t = Render.screenToTile(sx, sy);
      const gx = Math.floor(t[0]), gy = Math.floor(t[1]);
      if (gx >= 0 && gy >= 0 && gx < MAP && gy < MAP && !Game.isUnlocked(gx, gy)) {
        const cx = Math.floor(gx / CHUNK), cy = Math.floor(gy / CHUNK);
        if (Game.chunkBuyable(cx, cy)) { Audio2.play('open'); this.openExpand(cx, cy); }
        else { Audio2.play('click'); this.toast('Expand the land next to your town first.', '🌲'); }
      } else if (hadPop) { /* just closed popover */ }
      return;
    }
    if (this.isObstacle(o)) { Audio2.play('click'); this.obstaclePopover(o, sx, sy); return; }
    const d = BUILDINGS[o.type];
    if (o.cons !== undefined) {
      if (o.owner) {
        const ow = Life.get(o.owner);
        const [ax, ay] = this.anchor(o);
        this.popover(ax, ay, `<h4>🚧 ${o.ent ? esc(o.ent.name) : d.name}</h4><div class="muted">${o.priv ? `${esc(ow ? Life.name(ow) : 'A citizen')} is building a private ${d.name.toLowerCase()}.` : `The ${esc(ow ? ow.ln : '')} family is building their new home.`}</div><div class="bar" data-end="${o.cons}" data-dur="${(Math.ceil((d.build || 10) / 15) + 1) * 30}" style="margin:0 0 6px"><i></i><span></span></div>${ow ? `<div class="row">${this.chipP(ow.id)}</div>` : ''}`);
        this.tick(); return;
      }
      if (Game.consState(o) === 'ready') { this.finishBuild(o); }
      else { Audio2.play('click'); this.consPopover(o, sx, sy); }
      return;
    }
    if (o.type === 'field') {
      const st = Game.fieldState(o);
      if (st === 'ready') this.harvestField(o);
      else if (st === 'empty') { Audio2.play('pop'); this.cropPopover(o, sx, sy); }
      else { Audio2.play('click'); this.fieldPopover(o, sx, sy); }
      return;
    }
    if (o.priv) { Audio2.play('open'); this.nav = []; this.openEnterprise(o); return; }
    if (d.cat === 'factory') { Audio2.play('open'); if (o.done.length) Game.collectFactory(o); this.openFactory(o); return; }
    if (d.animal) { this.tapPen(o, sx, sy); return; }
    if (d.cat === 'house') {
      if (Game.rentReady(o)) { Game.collectRent(o); Audio2.play('coin'); Render.burst(o.gx + 1, o.gy + 1, 'spark', 8); }
      else { Audio2.play('click'); this.housePopover(o, sx, sy); }
      return;
    }
    if (o.type === 'barn') { Audio2.play('open'); this.openBarn(); return; }
    if (o.type === 'orders') { Audio2.play('open'); this.openOrders(); return; }
    if (o.type === 'townhall') {
      if (Game.thUpgradeState() === 'ready') { if (Game.finishThUpgrade()) this.celebrateTH(); return; }
      if (hit.bubble && Game.collectTreasury()) { Audio2.play('coin'); return; }
      Audio2.play('open'); this.openOffice(); return;
    }
    if (d.biz) {
      if (b_collect(o, hit)) return;
      Audio2.play('open'); this.openBusiness(o); return;
    }
    Audio2.play('click');
    this.decorPopover(o, sx, sy);
  },
  isObstacle(o) { return !!OBSTACLES[o.type] && Game.s.obstacles.includes(o); },

  harvestField(b, drag) {
    const crop = b.crop;
    if (!Game.harvest(b)) return;
    Audio2.play('harvest');
    const icon = ITEMS[crop].icon;
    Render.floatText(b.gx + 0.5, b.gy + 0.5, `+${CROP_YIELD} ${icon}`, '#fff');
    if (drag) { this.dragBatch.n++; if (this.dragBatch.n % 2 === 1) this.flyItem(icon, b.gx + 0.5, b.gy + 0.5, 1); }
    else this.flyItem(icon, b.gx + 0.5, b.gy + 0.5, 2);
  },
  plantField(b, drag) {
    const crop = this.plantCrop;
    if (!crop) return;
    if (Game.fieldState(b) !== 'empty') return;
    if (Game.plant(b, crop)) {
      Audio2.play('plant');
      Render.burst(b.gx + 0.5, b.gy + 0.5, 'dust', 4);
    } else if (!drag) Audio2.play('error');
  },
  afterDragBatch() { this.dragBatch = { n: 0, items: {} }; },

  finishBuild(b) {
    if (Game.finishConstruction(b)) {
      const d = BUILDINGS[b.type];
      Audio2.play('unlock');
      Render.burst(b.gx + d.w / 2, b.gy + d.h / 2, 'confetti', 30);
      this.toast(`${d.name} is ready!`, '🎉');
      Render.syncCitizens();
    }
  },

  tapPen(b, sx, sy) {
    const d = BUILDINGS[b.type];
    const A = ANIMALS[d.animal];
    if (Game.collectPen(b)) { Audio2.play(d.animal === 'chicken' ? 'cluck' : d.animal === 'cow' ? 'moo' : 'baa'); return; }
    const hungry = b.animals.filter(a => Game.animalState(a) === 'hungry').length;
    if (hungry && Game.count(A.feed) > 0) {
      const n = Game.feedPen(b);
      Audio2.play(d.animal === 'chicken' ? 'cluck' : d.animal === 'cow' ? 'moo' : 'baa');
      Render.floatText(b.gx + 1.5, b.gy + 1.5, `Fed ${n} ${A.icon}`);
      return;
    }
    Audio2.play('open');
    this.openPen(b);
  },

  /* ================= popovers ================= */
  popover(sx, sy, html, sig) {
    const p = $('#popover');
    p.innerHTML = html;
    p.classList.remove('hidden');
    const below = sy < 230;
    p.classList.toggle('below', below);
    const w = Math.min(250, Math.max(150, p.offsetWidth));
    p.style.left = Math.max(w / 2 + 8, Math.min(Render.W - w / 2 - 8, sx)) + 'px';
    p.style.top = (below ? sy + 10 : sy - 16) + 'px';
    this.popSig = sig || null; this.popLastSig = sig ? sig() : null;
  },
  closePopover() { $('#popover').classList.add('hidden'); this.popSig = null; },
  anchor(b) {
    const d = BUILDINGS[b.type] || { w: 1, h: 1 };
    const s = Render.tileToScreen(b.gx + d.w / 2, b.gy + d.h / 2);
    return [s[0], s[1] - (d.w > 1 ? 50 : 22) * Render.cam.zoom];
  },

  cropPopover(b) {
    const [sx, sy] = this.anchor(b);
    const lv = Game.s.level;
    const crops = Object.keys(CROPS).filter(c => CROPS[c].level <= lv);
    const next = Object.keys(CROPS).find(c => CROPS[c].level > lv);
    let h = `<h4>Plant a crop</h4><div class="grid sm" style="grid-template-columns:repeat(${Math.min(3, crops.length + (next ? 1 : 0))},1fr);gap:6px">`;
    for (const c of crops) {
      h += `<button class="card tap" style="padding:6px 4px" data-act="pickCrop" data-crop="${c}" data-id="${b.id}">
        <span class="em" style="font-size:30px">${ITEMS[c].icon}</span>
        <span style="font-size:12px">${ITEMS[c].name}</span>
        <span class="muted" style="font-size:11px">⏱ ${fmtTime(CROPS[c].time)}</span>
        <span style="font-size:12px">${CROPS[c].cost ? tkS(CROPS[c].cost) : 'Free'}</span></button>`;
    }
    if (next) h += `<div class="card locked" style="padding:6px 4px"><span class="em" style="font-size:30px">${ITEMS[next].icon}</span><span style="font-size:11px">Lv ${CROPS[next].level}</span></div>`;
    h += '</div>';
    this.popover(sx, sy, h);
  },
  fieldPopover(b) {
    const [sx, sy] = this.anchor(b);
    const c = CROPS[b.crop];
    this.popover(sx, sy, `<h4>${ITEMS[b.crop].icon} ${ITEMS[b.crop].name}</h4>
      <div class="bar" data-end="${b.end}" data-dur="${c.time}" style="margin:6px 0 8px"><i></i><span></span></div>
      <div class="row"><button class="btn btn-purple btn-sm" data-act="speedField" data-id="${b.id}" data-gemcost="${b.end}">⚡ Grow now ${GEM}<b>${Game.speedCost(b.end - Date.now())}</b></button></div>`,
      () => Game.fieldState(b));
    this.tick();
  },
  consPopover(b) {
    const [sx, sy] = this.anchor(b);
    const d = BUILDINGS[b.type];
    this.popover(sx, sy, `<h4>🚧 ${d.name}</h4><div class="muted">Under construction</div>
      <div class="bar" data-end="${b.cons}" data-dur="${d.build}" style="margin:0 0 8px"><i></i><span></span></div>
      <div class="row"><button class="btn btn-purple btn-sm" data-act="speedCons" data-id="${b.id}" data-gemcost="${b.cons}">⚡ Finish ${GEM}<b>${Game.speedCost(b.cons - Date.now())}</b></button></div>`,
      () => Game.consState(b));
    this.tick();
  },
  housePopover(b) {
    const [sx, sy] = this.anchor(b);
    const d = BUILDINGS[b.type];
    this.popover(sx, sy, `<h4>${d.name}</h4><div class="muted">😊 ${d.pop} residents · Rent ${tkS(Game.rentAmount(b))}</div>
      <div class="bar" data-end="${b.rentAt}" data-dur="${RENT_TIME}" style="margin:0 0 4px"><i></i><span></span></div>
      <div class="row" style="margin-top:8px"><button class="btn btn-sm btn-grey" data-act="moveB" data-id="${b.id}">✋ Move</button></div>`,
      () => Game.rentReady(b));
    this.tick();
  },
  decorPopover(b) {
    const [sx, sy] = this.anchor(b);
    const d = BUILDINGS[b.type];
    const sell = Game.canSell(b);
    this.popover(sx, sy, `<h4>${d.name}</h4><div class="muted">${esc(d.desc || '')}</div>
      <div class="row"><button class="btn btn-sm btn-grey" data-act="moveB" data-id="${b.id}">✋ Move</button>
      ${sell ? `<button class="btn btn-sm btn-red" data-act="sellB" data-id="${b.id}">Sell ${Game.sellValue(b) ? tkS(Game.sellValue(b)) : ''}</button>` : ''}</div>`);
  },
  obstaclePopover(o) {
    const [sx, sy] = this.anchor(o);
    const d = OBSTACLES[o.type];
    this.popover(sx, sy, `<h4>${d.name}</h4><div class="muted">Clear it to free up space.<br>May drop building materials!</div>
      <div class="row"><button class="btn btn-green btn-sm" data-act="clearO" data-id="${o.id}">🪓 Clear ${tkS(d.cost)}</button></div>`);
  },

  /* ================= actions ================= */
  acts: {
    pickCrop(d) {
      const b = UI.byId(d.id);
      UI.closePopover();
      UI.plantCrop = d.crop;
      UI.plantField(b);
      UI.enterPlant(d.crop);
    },
    speedField(d) { const b = UI.byId(d.id); if (Game.speedUpField(b)) { Audio2.play('unlock'); UI.closePopover(); } },
    speedCons(d) { const b = UI.byId(d.id); if (Game.speedUpConstruction(b)) { UI.closePopover(); Audio2.play('unlock'); const bd = BUILDINGS[b.type]; Render.burst(b.gx + bd.w / 2, b.gy + bd.h / 2, 'confetti', 30); Render.syncCitizens(); } },
    clearO(d) {
      const o = Game.s.obstacles.find(x => x.id === +d.id);
      UI.closePopover();
      if (o && Game.clearObstacle(o)) { Audio2.play('build'); Render.burst(o.gx + 0.5, o.gy + 0.5, 'dust', 14); }
    },
    moveB(d) { const b = UI.byId(d.id); UI.closePopover(); UI.startMove(b); },
    sellB(d) {
      const b = UI.byId(d.id); UI.closePopover();
      UI.confirm('Sell building?', `Sell ${BUILDINGS[b.type].name}${Game.sellValue(b) ? ' for ' + Game.sellValue(b) + ' coins' : ''}?`, 'Sell', () => {
        if (Game.sellBuilding(b)) { Audio2.play('coin'); Render.burst(b.gx + 0.5, b.gy + 0.5, 'dust', 10); Render.syncCitizens(); }
      });
    },
    // placement
    placeOk() { UI.confirmPlace(); },
    placeNo() { Audio2.play('close'); UI.cancelPlace(); },
    placeSell() { const g = Render.ghost; if (!g || !g.moving) return; const b = g.moving; UI.cancelPlace(); UI.acts.sellB({ id: b.id }); },
    exitMode() { Audio2.play('close'); UI.exitMode(); },
    // shop
    buy(d) {
      const why = Game.buyBlock(d.type);
      if (why) { UI.toast(why, '🔒', true); Audio2.play('error'); return; }
      const bd = BUILDINGS[d.type];
      if (bd.gems ? Game.s.gems < Game.priceOf(d.type) : Game.s.coins < Game.priceOf(d.type)) { UI.toast(bd.gems ? 'Not enough gems!' : 'Not enough coins!', bd.gems ? '💎' : '💰', true); Audio2.play('error'); return; }
      Audio2.play('pop');
      UI.closeSheet();
      UI.startPlace(d.type);
    },
    // factory
    make(d) {
      const b = UI.ctxB, r = RECIPES[b.type][+d.r];
      const res = Game.queueRecipe(b, +d.r);
      if (res === 'ok') { Audio2.play('pop'); UI.renderPanel(false); }
      else if (res === 'full') { UI.toast('Production queue is full', '⏳', true); Audio2.play('error'); }
      else if (res === 'missing') {
        const miss = Object.keys(r.in).filter(k => Game.count(k) < r.in[k]).map(k => `${ITEMS[k].icon} ${ITEMS[k].name}`).join(', ');
        UI.toast('Missing: ' + miss, '❗', true); Audio2.play('error');
      }
    },
    collectF() { if (Game.collectFactory(UI.ctxB)) { Audio2.play('coin'); UI.renderPanel(false); } },
    speedF() { if (Game.speedUpFactory(UI.ctxB)) { Audio2.play('unlock'); Game.collectFactory(UI.ctxB); UI.renderPanel(false); } },
    buySlot() { if (Game.buySlot(UI.ctxB)) { Audio2.play('unlock'); UI.renderPanel(false); } },
    // pen
    feed() {
      const b = UI.ctxB, A = ANIMALS[BUILDINGS[b.type].animal];
      if (Game.count(A.feed) < 1) { UI.toast(`No ${ITEMS[A.feed].name}! Make it at the Feed Mill.`, ITEMS[A.feed].icon, true); Audio2.play('error'); return; }
      Game.feedPen(b); Audio2.play('pop'); UI.renderPanel(false);
    },
    collectP() { if (Game.collectPen(UI.ctxB)) { Audio2.play('coin'); UI.renderPanel(false); } },
    speedP() { if (Game.speedUpPen(UI.ctxB)) { Audio2.play('unlock'); UI.renderPanel(false); } },
    // orders
    deliver(d) {
      const o = Game.s.orders.find(x => x.id === +d.id);
      if (o && Game.deliverOrder(o)) { Audio2.play('deliver'); UI.renderPanel(false); }
      else { UI.toast('You need more goods for this order', '📦', true); Audio2.play('error'); }
    },
    trash(d) {
      const o = Game.s.orders.find(x => x.id === +d.id);
      UI.confirm('Skip order?', 'A new order will arrive in 45 seconds.', 'Skip', () => { Game.discardOrder(o); Audio2.play('close'); UI.renderPanel(false); });
    },
    rushOrder(d) {
      const o = Game.s.orders.find(x => x.id === +d.id);
      if (o && Game.spendGems(1)) { o.wait = 0; Audio2.play('unlock'); UI.renderPanel(false); }
    },
    // barn
    sellItem(d) { UI.sellDialog(d.item); },
    sellN(d) {
      const n = d.n === 'all' ? Game.count(d.item) : +d.n;
      if (Game.sell(d.item, n)) { Audio2.play('coin'); UI.closeModal(); UI.renderPanel(false); }
    },
    upgradeBarn() { if (Game.upgradeBarn()) { Audio2.play('levelup'); UI.toast(`Barn upgraded! Capacity ${Game.barnCap()}`, '📦'); UI.renderPanel(false); } },
    buyMat(d) { if (Game.buyMaterialWithGems(d.item)) { Audio2.play('pop'); UI.renderPanel(false); } },
    // quests & daily
    claimQ(d) {
      const q = Game.s.quests.active[+d.i];
      if (q && Game.claimQuest(q)) { Audio2.play('levelup'); UI.renderPanel(false); UI.updateQuestMini(); }
    },
    claimDaily() {
      const r = Game.claimDaily();
      if (r) { Audio2.play('levelup'); UI.closeModal(); UI.updateHUD(); }
    },
    // expand
    expand(d) {
      if (Game.expand(+d.cx, +d.cy)) {
        Audio2.play('levelup'); UI.closeModal();
        Render.burst(+d.cx * CHUNK + CHUNK / 2, +d.cy * CHUNK + CHUNK / 2, 'confetti', 40);
        Render.centerOn(+d.cx * CHUNK + CHUNK / 2, +d.cy * CHUNK + CHUNK / 2);
      }
    },
    // bank
    exchange(d) {
      const g = +d.g, c = +d.c;
      if (Game.spendGems(g)) { Game.grant({ coins: c }); Audio2.play('coin'); UI.renderPanel(false); }
    },
    // settings
    toggleSound(d, el) { const s = Game.s.settings; s.sound = !s.sound; Audio2.setSound(s.sound); el.classList.toggle('on', s.sound); Audio2.play('click'); Game.save(); },
    toggleMusic(d, el) { const s = Game.s.settings; s.music = !s.music; Audio2.setMusic(s.music); el.classList.toggle('on', s.music); Game.save(); },
    rename() { UI.closeSheet(); UI.askTownName(false); },
    help() { UI.showHelp(); },
    reset() {
      UI.confirm('Start over?', 'This deletes your whole town and progress. This cannot be undone!', 'Delete town', () => {
        UI.confirm('Are you really sure?', 'Everything will be lost.', 'Yes, start over', () => { MRB.resetGame(); });
      });
    },
    // modal
    closeModal() { Audio2.play('close'); UI.closeModal(); },
    confirmYes() { const f = UI._confirmFn; UI.closeModal(); if (f) f(); },
    saveName() {
      const v = ($('#town-input').value || '').trim().slice(0, 20);
      Game.s.town = v || TOWN_NAMES[Math.floor(Math.random() * TOWN_NAMES.length)];
      Game.save(); UI.updateHUD(); UI.closeModal(); Audio2.play('unlock');
      if (UI._afterName) { const f = UI._afterName; UI._afterName = null; f(); }
    },
    gotoOrders() { UI.closeModal(); UI.openOrders(); },
  },
  byId(id) { return Game.s.buildings.find(b => b.id === +id); },

  /* ================= modes ================= */
  setModebar(html) {
    const m = $('#modebar');
    if (!html) { m.classList.add('hidden'); document.body.classList.remove('hide-hud'); return; }
    m.innerHTML = html; m.classList.remove('hidden');
    document.body.classList.add('hide-hud');
  },
  enterPlant(crop) {
    this.mode = 'plant'; this.plantCrop = crop;
    this.setModebar(`<div class="lbl">${em(ITEMS[crop].icon)}<span>Tap or drag over empty fields</span></div><button class="rnd no" data-act="exitMode">✕</button>`);
  },
  enterEdit() {
    this.exitMode();
    this.mode = 'edit';
    $('#btn-edit').classList.add('active');
    this.setModebar(`<div class="lbl">${em('✋')}<span>Tap or drag a building to move it</span></div><button class="rnd ok" data-act="exitMode">✓</button>`);
  },
  exitMode() {
    if (Render.ghost) this.cancelPlace(true);
    this.mode = null; this.plantCrop = null;
    Render.selected = null;
    $('#btn-edit').classList.remove('active');
    this.setModebar(null);
  },

  startPlace(type) {
    this.closePopover();
    const prev = this.mode === 'edit' ? 'edit' : null;
    this.exitMode();
    this.prevMode = prev;
    const c = Render.screenToTile(Render.W / 2, Render.H / 2);
    const spot = Game.findSpot(type, c[0], c[1]) || { gx: Math.floor(c[0]), gy: Math.floor(c[1]) };
    Render.ghost = { type, gx: spot.gx, gy: spot.gy, moving: null };
    this.mode = 'place';
    Render.centerOn(spot.gx + BUILDINGS[type].w / 2, spot.gy + BUILDINGS[type].h / 2);
    this.updatePlaceBar();
  },
  startMove(b) {
    if (!b || !BUILDINGS[b.type]) return;
    this.closePopover();
    const prev = this.mode === 'edit' ? 'edit' : null;
    if (this.mode === 'plant') this.exitMode();
    this.prevMode = prev;
    Render.ghost = { type: b.type, gx: b.gx, gy: b.gy, moving: b };
    this.mode = 'place';
    this.updatePlaceBar();
  },
  updatePlaceBar(quiet) {
    const g = Render.ghost; if (!g) return;
    const d = BUILDINGS[g.type];
    const ok = Game.canPlace(g.type, g.gx, g.gy, g.moving);
    const key = `${g.type}|${g.moving ? g.moving.id : ''}|${ok}|${Game.s.coins}`;
    if (quiet && key === this._pbKey) return;
    this._pbKey = key;
    const price = g.moving ? '' : (d.gems ? `${GEM} ${Game.priceOf(g.type)}` : `${tkS(Game.priceOf(g.type))}`);
    const icon = g.moving ? '✋' : '🏗️';
    this.setModebar(`<div class="lbl">${em(icon)}<span>${d.name}</span> <span class="row" style="gap:3px">${price}</span></div>
      ${g.moving && Game.canSell(g.moving) ? `<button class="rnd alt" data-act="placeSell" title="Sell">🗑️</button>` : ''}
      <button class="rnd no" data-act="placeNo">✕</button>
      <button class="rnd ok ${ok ? '' : 'disabled'}" data-act="placeOk">✓</button>`);
  },
  confirmPlace() {
    const g = Render.ghost; if (!g) return;
    if (g.moving) {
      if (Game.moveBuilding(g.moving, g.gx, g.gy)) {
        Audio2.play('build'); const d = BUILDINGS[g.type];
        Render.burst(g.gx + d.w / 2, g.gy + d.h / 2, 'dust', 10);
        this.endPlace();
      } else { Audio2.play('error'); this.toast("Can't place it there", '⛔', true); }
      return;
    }
    const b = Game.placeNew(g.type, g.gx, g.gy);
    if (!b) { Audio2.play('error'); return; }
    const d = BUILDINGS[g.type];
    Audio2.play('build');
    Render.burst(g.gx + d.w / 2, g.gy + d.h / 2, 'dust', 12);
    if (!d.build) Render.floatText(g.gx + d.w / 2, g.gy + d.h / 2, `+${d.xp || 0}★`, '#ffe066');
    if (REPEAT_PLACE.has(g.type) && !Game.buyBlock(g.type) && (d.gems ? Game.s.gems : Game.s.coins) >= Game.priceOf(g.type)) {
      // continue placing next to it
      const tries = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1]];
      for (const [dx, dy] of tries) {
        if (Game.canPlace(g.type, g.gx + dx * d.w, g.gy + dy * d.h)) { g.gx += dx * d.w; g.gy += dy * d.h; this.updatePlaceBar(); return; }
      }
      const s = Game.findSpot(g.type, g.gx, g.gy);
      if (s) { g.gx = s.gx; g.gy = s.gy; this.updatePlaceBar(); return; }
    }
    this.endPlace();
    if (d.build) this.toast(`Building ${d.name}… tap it when it's done!`, '🚧');
  },
  cancelPlace(silent) { Render.ghost = null; this.mode = null; if (!silent) this.endPlace(); },
  endPlace() {
    Render.ghost = null; this.mode = null;
    this.setModebar(null);
    Render.syncCitizens();
    if (this.prevMode === 'edit') { this.prevMode = null; this.enterEdit(); }
  },

  /* ================= sheet panels ================= */
  openSheet(icon, title, render, opts = {}) {
    this.closePopover();
    $('#sheet-icon').textContent = icon;
    $('#sheet-title').textContent = title;
    $('#sheet-wrap').classList.remove('hidden');
    document.body.classList.add('sheet-open');
    this.panel = { render, sig: opts.sig || null, tabs: opts.tabs || null, tab: opts.tab || (opts.tabs ? opts.tabs[0].id : null) };
    this.renderPanel(true);
  },
  renderPanel(resetScroll) {
    const p = this.panel; if (!p) return;
    const tabs = $('#sheet-tabs');
    tabs.innerHTML = p.tabs ? p.tabs.map(t => `<button class="tab ${t.id === p.tab ? 'on' : ''}" data-tab="${t.id}">${em(t.icon)}${t.name}</button>`).join('') : '';
    { const on = tabs.querySelector('.tab.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    const body = $('#sheet-body');
    const st = body.scrollTop;
    body.innerHTML = p.render(p.tab);
    body.scrollTop = resetScroll ? 0 : st;
    if (p.sig) p.lastSig = p.sig();
    this.updateHUD();
    this.tick();
  },
  closeSheet() { $('#sheet-wrap').classList.add('hidden'); document.body.classList.remove('sheet-open'); this.panel = null; this.ctxB = null; Render.selected = null; },

  thumb(type) {
    if (this.thumbs[type]) return this.thumbs[type];
    const src = Sprites.building(type).canvas;
    // crop to the visible pixels so every building fills its card nicely
    const data = src.getContext('2d').getImageData(0, 0, src.width, src.height).data;
    let x0 = src.width, y0 = src.height, x1 = 0, y1 = 0;
    for (let y = 0; y < src.height; y += 2) for (let x = 0; x < src.width; x += 2) {
      if (data[(y * src.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = src.width; y1 = src.height; }
    const w = x1 - x0 + 4, h = y1 - y0 + 4;
    const scale = 150 / Math.max(w, h);
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    c.getContext('2d').drawImage(src, x0 - 2, y0 - 2, w, h, 0, 0, c.width, c.height);
    return (this.thumbs[type] = c.toDataURL());
  },

  openShop(tab) {
    this.openSheet('🛒', 'Shop', t => {
      const types = Object.keys(BUILDINGS).filter(k => BUILDINGS[k].cat === t && !BUILDINGS[k].privateOnly);
      types.sort((a, b) => BUILDINGS[a].level - BUILDINGS[b].level);
      let h = '<div class="grid">';
      if (t === 'road') h += `<button class="card tap" data-act="zoneTool"><div class="ic th" style="font-size:46px">🏘️</div><div class="nm">Zones</div><div class="ds">Paint 🏘️ homes, 🏭 industry or 🏪 shops & offices zones. Citizens build each kind in its own zone.</div><div class="pr">Free</div></button>`;
      for (const k of types) {
        const d = BUILDINGS[k];
        const why = Game.buyBlock(k);
        const lockedLv = d.level > Game.s.level;
        const price = Game.priceOf(k);
        const owned = Game.ownedCount(k), max = Game.maxOwned(k);
        let extra = '';
        if (d.pop) extra = `<span class="chip ok">🛏️ ${d.pop} beds · rent</span>`;
        if (d.cap) extra = `<span class="chip ok">👥 limit +${d.cap}</span>`;
        if (d.needPop) extra = `<span class="chip ${Game.population() >= Game.needPop(k) ? 'ok' : 'bad'}">👥 ${Game.needPop(k)} citizens</span>`;
        if (JOBS[k] && JOBS[k][0] >= 1) extra += `<span class="chip">💼 ${JOBS[k][0]} jobs</span>`;
        if (d.biz) extra += d.biz.tourism ? `<span class="chip">🧳 Tourism income</span>` : `<span class="chip">${d.biz.accepts.slice(0, 5).map(i => ITEMS[i].icon).join('')}</span>`;
        if (d.happy) extra = `<span class="chip ok">😄 +${d.happy} happiness</span>`;
        h += `<button class="card tap ${why ? 'locked' : ''}" data-act="buy" data-type="${k}">
          ${max !== Infinity ? `<span class="owned">${owned}/${max}</span>` : ''}
          <div class="ic th"><img src="${this.thumb(k)}" alt=""></div>
          <div class="nm">${d.name}</div>
          <div class="ds">${esc(d.desc || '')}</div>
          ${extra}
          ${lockedLv ? `<span class="chip">🔒 Level ${d.level}</span>` : `<div class="pr">${d.gems ? GEM + ' ' + fmt(price) : tkS(price)}${d.build ? ` <span class="muted">· ⏱ ${fmtTime(d.build)}</span>` : ''}</div>`}
          ${!lockedLv && why && !d.needPop ? `<span class="chip bad">${esc(why)}</span>` : ''}
        </button>`;
      }
      return h + '</div>';
    }, { tabs: SHOP_TABS, tab: tab || 'farm' });
  },

  ingredientChips(req, mult = 1) {
    return Object.keys(req).map(k => {
      const have = Game.count(k), need = req[k] * mult;
      return `<span class="chip ${have >= need ? 'ok' : 'bad'}">${em(ITEMS[k].icon)}${have}/${need}</span>`;
    }).join('');
  },

  openFactory(b) {
    this.ctxB = b; Render.selected = b;
    const d = BUILDINGS[b.type];
    this.openSheet(ITEMS[RECIPES[b.type][0].out].icon, d.name, () => {
      Game.factoryTick(b, Date.now());
      let h = `<div class="section-title">⏳ Production <span class="muted">(${b.queue.length}/${b.slots})</span></div><div class="queue">`;
      b.done.forEach(ri => { const r = RECIPES[b.type][ri]; h += `<button class="slot done" data-act="collectF">${em(ITEMS[r.out].icon)}<span class="t">Collect</span></button>`; });
      b.queue.forEach((q, i) => {
        const r = RECIPES[b.type][q.r];
        if (i === 0) h += `<div class="slot active">${em(ITEMS[r.out].icon)}<div class="bar" data-end="${q.end}" data-dur="${r.time}"><i></i></div><span class="t" data-end="${q.end}"></span></div>`;
        else h += `<div class="slot">${em(ITEMS[r.out].icon)}<span class="t">waiting</span></div>`;
      });
      for (let i = b.queue.length; i < b.slots; i++) h += `<div class="slot"><span class="t">empty</span></div>`;
      if (b.slots < 6) h += `<button class="slot buy" data-act="buySlot">+ slot<br>${GEM} ${Game.slotCost(b)}</button>`;
      h += '</div>';
      if (b.queue.length) h += `<div class="row" style="justify-content:flex-end;gap:8px;margin-top:-2px">${b.done.length ? `<button class="btn btn-gold btn-sm" data-act="collectF">Collect all</button>` : ''}<button class="btn btn-purple btn-sm" data-act="speedF" data-gemcost="${b.queue[0].end}">⚡ Finish now ${GEM}<b>${Game.speedCost(b.queue[0].end - Date.now())}</b></button></div>`;
      else if (b.done.length) h += `<div class="row" style="justify-content:flex-end"><button class="btn btn-gold btn-sm" data-act="collectF">Collect all</button></div>`;
      h += `<div class="section-title">📖 Recipes</div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">`;
      RECIPES[b.type].forEach((r, i) => {
        const lock = r.level > Game.s.level;
        const can = !lock && Game.hasItems(r.in) && (!r.coins || Game.s.coins >= r.coins);
        h += `<div class="card recipe ${lock ? 'locked' : ''}">
          <div class="ic">${ITEMS[r.out].icon}</div>
          <div class="body"><div class="row between"><span class="nm">${ITEMS[r.out].name}${r.qty > 1 ? ' ×' + r.qty : ''}</span><span class="muted">⏱ ${fmtTime(r.time)}</span></div>
          <div class="ins">${this.ingredientChips(r.in)}${r.coins ? `<span class="chip ${Game.s.coins >= r.coins ? 'ok' : 'bad'}">${tkS(r.coins)}</span>` : ''}${r.out === 'gem' ? '<span class="chip ok">→ 💎 gems</span>' : ''}</div></div>
          ${lock ? `<span class="chip" style="flex:none">🔒 Lv ${r.level}</span>` : `<button class="btn btn-sm ${can ? 'btn-green' : 'btn-grey'}" data-act="make" data-r="${i}">Make</button>`}
        </div>`;
      });
      return h + '</div>';
    }, { sig: () => { Game.factoryTick(b, Date.now()); return `${b.queue.length}|${b.done.length}|${b.slots}`; } });
  },

  openPen(b) {
    this.ctxB = b; Render.selected = b;
    const d = BUILDINGS[b.type], A = ANIMALS[d.animal];
    this.openSheet(A.icon, d.name, () => {
      let h = `<div class="muted" style="margin-bottom:10px">Feed your ${A.name.toLowerCase()}s ${ITEMS[A.feed].icon} ${ITEMS[A.feed].name} and collect ${ITEMS[A.product].icon} ${ITEMS[A.product].name} after ${fmtTime(A.time)}.</div><div class="grid sm">`;
      for (const a of b.animals) {
        const st = Game.animalState(a);
        h += `<div class="card"><div class="ic">${A.icon}</div>`;
        if (st === 'hungry') h += `<span class="chip bad">Hungry</span>`;
        else if (st === 'ready') h += `<span class="chip ok">${ITEMS[A.product].icon} Ready!</span>`;
        else h += `<div class="bar" style="width:100%" data-end="${a.end}" data-dur="${A.time}"><i></i><span></span></div>`;
        h += '</div>';
      }
      h += '</div>';
      const hungry = b.animals.filter(a => Game.animalState(a) === 'hungry').length;
      const ready = b.animals.filter(a => Game.animalState(a) === 'ready').length;
      const producing = b.animals.filter(a => Game.animalState(a) === 'producing');
      h += `<div class="row wrap center" style="margin-top:14px;gap:10px">`;
      if (ready) h += `<button class="btn btn-gold" data-act="collectP">Collect ${ITEMS[A.product].icon} ×${ready}</button>`;
      if (hungry) h += `<button class="btn ${Game.count(A.feed) ? 'btn-green' : 'btn-grey'}" data-act="feed">Feed ${em(ITEMS[A.feed].icon)} <span>(have ${Game.count(A.feed)})</span></button>`;
      if (producing.length) { const end = Math.max(...producing.map(a => a.end)); h += `<button class="btn btn-purple" data-act="speedP" data-gemcost="${end}">⚡ Finish ${GEM}<b>${Game.speedCost(end - Date.now())}</b></button>`; }
      h += '</div>';
      if (hungry && !Game.count(A.feed)) h += `<p class="muted" style="text-align:center;margin-top:12px">Make ${ITEMS[A.feed].icon} ${ITEMS[A.feed].name} at the Feed Mill.</p>`;
      return h;
    }, { sig: () => b.animals.map(a => Game.animalState(a)).join() });
  },

  openOrders() {
    this.openSheet('📋', 'Order Board', () => {
      let h = '<div class="orders">';
      for (const o of Game.s.orders) {
        if (o.wait > Date.now()) {
          h += `<div class="order"><div class="wait">${em('🚚')}<span>New order in</span><b data-end="${o.wait}"></b>
            <button class="btn btn-purple btn-sm" data-act="rushOrder" data-id="${o.id}">⚡ Now ${GEM} 1</button></div></div>`;
          continue;
        }
        const ok = Game.hasItems(o.items);
        h += `<div class="order ${ok ? 'ready' : ''}"><span class="who">${o.who}</span><button class="trash" data-act="trash" data-id="${o.id}">🗑️</button><div class="its">`;
        for (const k in o.items) {
          const have = Game.count(k);
          h += `<div class="it">${em(ITEMS[k].icon)}<small class="${have >= o.items[k] ? 'ok' : 'bad'}">${have}/${o.items[k]}</small></div>`;
        }
        h += `</div><div class="rw"><span class="row" style="gap:3px">${tkS(o.coins)}</span><span>⭐${o.xp}</span></div>
          <button class="btn btn-sm ${ok ? 'btn-green' : 'btn-grey'}" data-act="deliver" data-id="${o.id}">${ok ? 'Deliver' : 'Not yet'}</button></div>`;
      }
      return h + `</div><p class="muted" style="text-align:center;margin:14px 0 2px">More order slots unlock as you level up (${Game.orderSlots()}/9).</p>`;
    }, { sig: () => Game.s.orders.map(o => o.wait > Date.now() ? 'w' : 'r').join('') });
  },

  openBarn() {
    const groups = [
      { id: 'crop', name: 'Crops', icon: '🌾', kinds: ['crop'] },
      { id: 'good', name: 'Goods', icon: '🍞', kinds: ['good', 'animal'] },
      { id: 'feed', name: 'Feed', icon: '🌰', kinds: ['feed'] },
      { id: 'material', name: 'Materials', icon: '🧱', kinds: ['material'] },
    ];
    this.openSheet('📦', 'Barn', t => {
      const g = groups.find(x => x.id === t);
      const used = Game.barnUsed(), cap = Game.barnCap();
      let h = `<div class="card" style="flex-direction:row;gap:12px;margin-bottom:12px;text-align:left">
        <div class="ic">📦</div><div style="flex:1"><div class="row between"><span class="nm">Storage</span><span class="muted">Lv ${Game.s.barnLv + 1}</span></div>
        <div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, used / cap * 100)}%;${used >= cap ? 'background:linear-gradient(#ff8d84,#f05a4f)' : ''}"></i><span>${used} / ${cap}</span></div></div></div>`;
      if (t === 'material') {
        const c = Game.barnUpgradeCost();
        h += `<div class="card" style="margin-bottom:12px"><div class="nm">Upgrade to ${cap + BARN_STEP} capacity</div>
          <div class="row wrap center">${this.ingredientChips(c.mats)}<span class="chip">${tkS(c.coins)}</span></div>
          <button class="btn btn-green btn-sm" data-act="upgradeBarn" style="margin-top:6px">Upgrade Barn</button>
          <div class="muted" style="margin-top:4px">Materials drop from harvests, orders and clearing land.</div>
          <div class="row wrap center" style="margin-top:4px">${MATERIALS.map(m => `<button class="btn btn-purple btn-sm" data-act="buyMat" data-item="${m}">+1 ${em(ITEMS[m].icon)} ${GEM}4</button>`).join('')}</div></div>`;
      }
      const items = Object.keys(ITEMS).filter(k => g.kinds.includes(ITEMS[k].kind) && Game.count(k) > 0);
      if (!items.length) return h + `<p class="muted" style="text-align:center;margin:24px 0">Nothing here yet.</p>`;
      h += '<div class="grid sm">';
      for (const k of items) h += `<button class="card tap inv-item" data-act="sellItem" data-item="${k}"><span class="cnt">${Game.count(k)}</span><div class="ic">${ITEMS[k].icon}</div><div class="nm" style="font-size:13px">${ITEMS[k].name}</div><div class="pr" style="font-size:12px">${tkS(ITEMS[k].price)}</div></button>`;
      return h + '</div>';
    }, { tabs: groups });
  },
  sellDialog(item) {
    const n = Game.count(item), p = ITEMS[item].price;
    this.showModal(`<div class="big-ic">${ITEMS[item].icon}</div><h2>${ITEMS[item].name}</h2>
      <p>You have <b>${n}</b>. Sells for ${tkS(p)} each.<br><span style="font-size:13px">Tip: orders pay much more!</span></p>
      <div class="actions"><button class="btn btn-gold" data-act="sellN" data-item="${item}" data-n="1">Sell 1 · ${p}</button>
      ${n >= 5 ? `<button class="btn btn-gold" data-act="sellN" data-item="${item}" data-n="5">Sell 5 · ${p * 5}</button>` : ''}
      <button class="btn btn-red" data-act="sellN" data-item="${item}" data-n="all">Sell all · ${p * n}</button></div>
      <div class="actions"><button class="btn btn-grey btn-sm" data-act="closeModal">Cancel</button></div>`, true);
  },

  openQuests() {
    this.openSheet('📜', 'Quests', () => {
      let h = '';
      Game.s.quests.active.forEach((q, i) => {
        const done = q.p >= q.n;
        const icon = q.item && ITEMS[q.item] ? ITEMS[q.item].icon : q.item && BUILDINGS[q.item] ? '🏗️' : { orders: '📋', level: '⭐', expand: '🗺️', clear: '🪓', rent: '💰', build: '🏗️', tax: '🏛️', stock: '📦', thup: '🏛️', policy: '📜' }[q.t] || '🎯';
        const rw = Object.keys(q.r).filter(k => q.r[k]).map(k => k === 'coins' ? `<span class="chip">${tkS(q.r[k])}</span>` : k === 'xp' ? `<span class="chip">⭐${q.r[k]}</span>` : k === 'gems' ? `<span class="chip">💎${q.r[k]}</span>` : `<span class="chip">${ITEMS[k].icon}${q.r[k]}</span>`).join('');
        h += `<div class="card quest ${done ? 'done' : ''}"><div class="ic">${icon}</div><div class="body">
          <div class="nm">${esc(q.text)}</div><div class="tip">${esc(q.tip || '')}</div>
          <div class="bar"><i style="width:${Math.min(100, q.p / q.n * 100)}%"></i><span>${Math.min(q.p, q.n)} / ${q.n}</span></div>
          <div class="row wrap" style="gap:4px">${rw}</div></div>
          ${done ? `<button class="btn btn-gold btn-sm" data-act="claimQ" data-i="${i}">Claim</button>` : ''}</div>`;
      });
      return h;
    }, { sig: () => Game.s.quests.active.map(q => q.p).join() });
  },

  openDaily() {
    const avail = Game.dailyAvailable();
    const idx = avail ? Game.dailyIndex() : Game.s.daily.streak;
    let h = `<div class="ribbon">Daily Gift</div><p>Come back every day for bigger rewards!</p><div class="daily">`;
    DAILY_REWARDS.forEach((r, i) => {
      const k = Object.keys(r);
      const label = k.map(x => x === 'coins' ? `<span class="coin sm"></span> ${r[x]}` : x === 'gems' ? `💎 ${r[x]}` : `${ITEMS[x].icon}${r[x]}`).join(' ');
      const ic = r.gems ? '💎' : r.coins ? '💰' : '🧱';
      h += `<div class="day ${i < idx || (!avail && i === idx) ? 'got' : ''} ${avail && i === idx ? 'today' : ''}"><b>Day ${i + 1}</b>${em(ic)}<span class="row" style="gap:2px;flex-wrap:wrap;justify-content:center">${label}</span></div>`;
    });
    h += '</div><div class="actions">';
    h += avail ? `<button class="btn btn-green btn-xl" data-act="claimDaily">Claim!</button>` : `<span class="muted">Come back tomorrow!</span><button class="btn btn-grey" data-act="closeModal">OK</button>`;
    h += '</div>';
    this.showModal(h, true);
  },

  openSettings() {
    const s = Game.s.settings;
    this.openSheet('⚙️', 'Settings', () => `
      <div class="setting"><span>🔊 Sound effects</span><button class="toggle ${s.sound ? 'on' : ''}" data-act="toggleSound"></button></div>
      <div class="setting"><span>🎵 Music</span><button class="toggle ${s.music ? 'on' : ''}" data-act="toggleMusic"></button></div>
      <div class="setting"><span>🌙 Day & night cycle</span><button class="toggle ${s.daynight ? 'on' : ''}" data-act="toggleDayNight"></button></div>
      <div class="setting"><span>🌧️ Weather (rain helps crops)</span><button class="toggle ${s.weather ? 'on' : ''}" data-act="toggleWeather"></button></div>
      <div class="setting"><span>☁️ Online database</span><button class="btn btn-sm btn-green" data-act="openCloud">${Cloud.enabled() ? 'Live ●' : 'Set up'}</button></div>
      <div class="setting"><span>📰 Citizen news pop-ups</span><button class="toggle ${s.lifeToasts !== false ? 'on' : ''}" data-act="toggleLifeToasts"></button></div>
      <div class="setting"><span>🏷️ Town name</span><button class="btn btn-sm" data-act="rename">Rename</button></div>
      <div class="setting"><span>❓ How to play</span><button class="btn btn-sm btn-green" data-act="help">Open</button></div>
      <div class="setting"><span>🗑️ Start a new town</span><button class="btn btn-sm btn-red" data-act="reset">Reset</button></div>
      <p class="muted" style="text-align:center;margin-top:14px">MRB World v10.10.0 · Your town saves automatically.</p>`);
  },

  openBank() {
    this.openSheet('🏦', 'Bank', () => {
      const packs = [[5, 300], [15, 1000], [40, 3000], [100, 8000]];
      let h = `<div class="section-title">Exchange gems for coins</div><div class="grid">`;
      for (const [g, c] of packs) h += `<div class="card"><div class="ic">💰</div><div class="nm row" style="gap:4px">${tkS(c)}</div><button class="btn btn-purple btn-sm" data-act="exchange" data-g="${g}" data-c="${c}">${GEM} ${g}</button></div>`;
      h += `</div><div class="section-title">How to earn 💎 gems</div>
        <div class="card" style="text-align:left;align-items:flex-start"><div class="muted" style="font-size:14px;line-height:1.6">⭐ Level up (+3, +10 every 5 levels)<br>🎁 Daily gifts<br>📜 Quest rewards<br>📋 Lucky order bonuses</div></div>`;
      return h;
    });
  },

  openTown() {
    const s = Game.s;
    this.openSheet('🏛️', s.town || 'My Town', () => {
      const st = [
        ['⭐', 'Level', s.level], ['😊', 'Residents', `${Game.population()} / ${Game.popCap()}`],
        ['🏠', 'Buildings', s.buildings.filter(b => !['road', 'path', 'field'].includes(b.type)).length], ['🌾', 'Fields', Game.ownedCount('field')],
        ['🧺', 'Crops harvested', s.stats.harvested], ['🏭', 'Goods produced', s.stats.produced],
        ['📋', 'Orders delivered', s.stats.orders], ['🗺️', 'Land expansions', s.expansions],
      ];
      return `<div class="grid sm">${st.map(([i, n, v]) => `<div class="card"><div class="ic" style="font-size:30px;height:36px">${i}</div><div class="nm">${v}</div><div class="ds">${n}</div></div>`).join('')}</div>
        <div class="row center" style="margin-top:14px"><button class="btn btn-sm" data-act="rename">🏷️ Rename town</button></div>`;
    });
  },

  openExpand(cx, cy) {
    const c = Game.expandCost();
    const lock = Game.s.level < c.level;
    this.showModal(`<div class="big-ic">🗺️</div><h2>Expand your land</h2>
      <p>Clear this forest to get <b>${CHUNK * CHUNK}</b> new tiles of land for your town.</p>
      <div class="rewards"><div class="reward">${tkS(c.coins)}</div>${lock ? `<div class="reward">🔒 Level ${c.level}</div>` : ''}</div>
      <div class="actions"><button class="btn btn-grey" data-act="closeModal">Later</button>
      <button class="btn btn-green ${lock || Game.s.coins < c.coins ? 'disabled' : ''}" data-act="expand" data-cx="${cx}" data-cy="${cy}">Expand</button></div>`, true);
  },

  /* ================= modals ================= */
  showModal(html, closable = true) {
    if (this.modalOpen) { this.modalQueue.push([html, closable]); return; }
    this.modalOpen = true; this.modalClosable = closable;
    $('#modal').innerHTML = html;
    $('#modal-wrap').classList.remove('hidden');
    const m = $('#modal'); m.style.animation = 'none'; void m.offsetWidth; m.style.animation = '';
  },
  closeModal() {
    $('#modal-wrap').classList.add('hidden');
    this.modalOpen = false;
    const n = this.modalQueue.shift();
    if (n) setTimeout(() => this.showModal(n[0], n[1]), 120);
  },
  confirm(title, text, yes, fn) {
    this._confirmFn = fn;
    this.showModal(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button class="btn btn-grey" data-act="closeModal">Cancel</button><button class="btn btn-red" data-act="confirmYes">${esc(yes)}</button></div>`);
  },
  showLevelUp(level, reward) {
    const un = [];
    for (const k in BUILDINGS) if (BUILDINGS[k].level === level && BUILDINGS[k].cat !== 'special') un.push(`<span class="chip"><img src="${this.thumb(k)}" style="width:26px;height:22px;object-fit:contain">${BUILDINGS[k].name}</span>`);
    for (const k in CROPS) if (CROPS[k].level === level) un.push(`<span class="chip">${em(ITEMS[k].icon)}${ITEMS[k].name}</span>`);
    for (const f in RECIPES) for (const r of RECIPES[f]) if (r.level === level) un.push(`<span class="chip">${em(ITEMS[r.out].icon)}${ITEMS[r.out].name}</span>`);
    setTimeout(() => { Audio2.play('levelup'); Render.burst(Render.worldToTile ? 24 : 24, 24, 'confetti', 0); }, 50);
    this.showModal(`<div class="ribbon">Level Up!</div>
      <div class="shine" style="margin:14px 0 6px"><div class="lvl-badge" style="width:90px;height:90px;margin:auto"><span class="lvl-star" style="font-size:78px">★</span><b style="font-size:30px">${level}</b></div></div>
      <div class="rewards"><div class="reward">${tkS(reward.coins)}</div><div class="reward">${em('💎')} ${reward.gems}</div></div>
      ${un.length ? `<p style="margin-bottom:4px">New unlocks:</p><div class="unlocks">${un.join('')}</div>` : ''}
      <div class="actions"><button class="btn btn-green btn-xl" data-act="closeModal">Great!</button></div>`, true);
    this.updateQuestMini();
  },
  askTownName(first) {
    const cur = Game.s.town || TOWN_NAMES[Math.floor(Math.random() * TOWN_NAMES.length)];
    this.showModal(`${first ? '<div class="big-ic">👋</div><h2>Welcome, Mayor!</h2><p>A new town of real people is about to begin. They will work, buy land, build homes and businesses and grow into a country — all with their own money. You are the government.</p>' : '<h2>Rename your town</h2>'}
      <input id="town-input" class="text" maxlength="20" value="${esc(cur)}" placeholder="Town name">
      <div class="actions"><button class="btn btn-green btn-xl" data-act="saveName">${first ? "Let's go!" : 'Save'}</button></div>`, !first);
  },
  showHelp() {
    this.showModal(`<h2>How it works</h2><div style="text-align:left;font-size:14px;line-height:1.55;color:var(--ink-soft);font-weight:500">
      👥 <b>Citizens</b> are real people. They are born, marry, have children, work, earn, pay taxes and die. Tap anyone to see their full record.<br>
      🗺️ <b>Land first:</b> to build anything, a citizen must own the land (or their parents must). They buy plots from the state or from other citizens, then build.<br>
      🏗️ <b>Citizens build the country</b> with their own money: homes, rental homes, farms, shops, factories, schools, clinics, new streets and new land.<br>
      📝 <b>Permits:</b> businesses and public buildings need your permission. Approve or reject; after 10 minutes a permit is approved automatically, except public buildings, state loans and sales of government land: those wait for you.<br>
      🔄 <b>Economy:</b> farms → feed, milk, eggs & meat → bakeries, dairies, textile mills → shops. Families buy food first. Prices follow supply and demand; shortages are imported and tell citizens what to produce next (Registry › Market).<br>
      💼 <b>Work:</b> people work for the state, for private owners or for themselves (vendors, rickshaws, tea stalls, tailors, family farms, building sites). Salaries are paid every month.<br>
      🏛️ <b>Government:</b> the treasury (৳) collects income tax, business tax, VAT, property & land tax and stamp duty. You set the rates, pay state salaries, and can support the poor, the elderly and children.<br>
      📋 <b>Registry:</b> every citizen, rich & poor ranking, land owners, businesses, census and news.<br>
      ⏳ <b>Time:</b> 1 month = 30 s, 1 year = 6 min, adults at 20 (2 h), life ≈ 80 years (8 h). Life goes on while the app is closed.<br>
      🔍 <b>Camera:</b> drag to pan, pinch to zoom in and watch people at work.</div>
      <div class="actions"><button class="btn btn-green" data-act="closeModal">Got it!</button></div>`);
  },

  onBack() {
    if (this.modalOpen) { if (this.modalClosable !== false) { this.closeModal(); } return true; }
    if (!$('#popover').classList.contains('hidden')) { this.closePopover(); return true; }
    if (this.panel && this.nav.length > 1) { this.acts.navBack(); return true; }
    if (this.panel) { this.closeSheet(); return true; }
    if (this.mode || Render.ghost) { this.exitMode(); return true; }
    return false;
  },
};

