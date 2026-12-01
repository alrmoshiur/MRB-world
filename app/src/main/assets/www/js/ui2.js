/* MRB World — Mayor's Office, businesses, achievements and mayor interactions. */
'use strict';

Object.assign(UI, {
  /* crop any sprite into a thumbnail data URL */
  sprThumb(spr, key, size = 150) {
    this.thumbs2 = this.thumbs2 || {};
    if (this.thumbs2[key]) return this.thumbs2[key];
    const src = spr.canvas;
    const scale = size / Math.max(src.width, src.height);
    const c = document.createElement('canvas');
    c.width = Math.round(src.width * scale); c.height = Math.round(src.height * scale);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return (this.thumbs2[key] = c.toDataURL());
  },
  mayorPortrait(scale = 5) {
    const m = Game.s.mayor;
    const key = `mayor:${m.skin}:${m.suit}:${m.hat}:${scale}`;
    this.thumbs2 = this.thumbs2 || {};
    if (this.thumbs2[key]) return this.thumbs2[key];
    const c = document.createElement('canvas'); c.width = 30 * scale; c.height = 34 * scale;
    const x = c.getContext('2d');
    x.translate(15 * scale, 31 * scale); x.scale(scale, scale);
    World.drawPerson(x, MAYOR_OPTIONS.skin[m.skin], MAYOR_OPTIONS.suit[m.suit], m.hat, 0, false);
    return (this.thumbs2[key] = c.toDataURL());
  },
  thThumb(lv) { return this.sprThumb(Sprites.building('townhall', lv), 'th' + lv, 170); },

  /* ================= Mayor's Office ================= */
  openOffice(tab) {
    const th = Game.townHall();
    if (th) Render.selected = th;
    const tabs = [
      { id: 'office', name: 'Office', icon: '🏛️' },
      { id: 'upgrade', name: 'Upgrade', icon: '⬆️' },
      { id: 'policy', name: 'Policies', icon: '📜' },
      { id: 'mayor', name: 'Mayor', icon: '🎩' },
    ];
    this.openSheet('🏛️', `Mayor's Office`, t => this['office_' + t](), {
      tabs, tab: tab || 'office',
      sig: () => `${Math.floor(Game.s.th.treasury / 5)}|${Game.thUpgradeState()}|${Game.s.th.lv}|${Game.s.policies.join()}|${Game.mayorGiftReady()}`,
    });
  },
  office_office() {
    const s = Game.s, info = Game.thInfo();
    const h = Game.happiness();
    const tre = s.th.treasury;
    let html = `<div class="card office-hero">
      <img class="portrait" src="${this.mayorPortrait()}" alt="">
      <div class="body"><div class="muted">Mayor of</div><div class="nm" style="font-size:20px">${esc(s.town || 'My Town')}</div>
      <div class="row wrap" style="gap:6px;margin-top:4px"><span class="chip">🏛️ ${info.name}</span><span class="chip">${'★'.repeat(s.th.lv)}${'☆'.repeat(TOWNHALL.length - s.th.lv)}</span></div></div>
      <img class="th-img" src="${this.thThumb(s.th.lv)}" alt=""></div>`;
    html += `<div class="card" style="margin-top:10px;text-align:left;align-items:stretch">
      <div class="row between"><span class="nm">💰 Treasury</span><span class="muted">+${Math.round(Game.taxPerMin())} coins/min</span></div>
      <div class="bar" style="margin:6px 0"><i style="width:${Math.min(100, tre / info.treasury * 100)}%;background:linear-gradient(#ffe27a,#f5b400)"></i><span>${Math.floor(tre)} / ${info.treasury}</span></div>
      <div class="row between"><span class="muted" style="font-size:12px">Taxes grow with residents & happiness.</span>
      <button class="btn btn-gold btn-sm ${tre < 1 ? 'disabled' : ''}" data-act="collectTax">Collect</button></div></div>`;
    html += `<div class="grid sm" style="margin-top:10px">
      <div class="card"><div class="ic" style="font-size:30px;height:36px">😊</div><div class="nm">${Game.population()} / ${Game.popCap()}</div><div class="ds">Residents</div></div>
      <div class="card"><div class="ic" style="font-size:30px;height:36px">${Game.happyFace(h)}</div><div class="nm">${h}%</div><div class="ds">Happiness</div></div>
      <div class="card"><div class="ic" style="font-size:30px;height:36px">📜</div><div class="nm">${s.policies.length} / ${Game.policySlots()}</div><div class="ds">Policies</div></div>
      <div class="card"><div class="ic" style="font-size:30px;height:36px">⭐</div><div class="nm">${s.level}</div><div class="ds">Town level</div></div></div>`;
    html += `<div class="section-title">${Game.happyFace(h)} Happiness ×${Game.happyMult().toFixed(2)} income</div><div class="card" style="text-align:left;align-items:stretch;gap:6px">`;
    for (const p of Game.happinessParts()) html += `<div class="row between"><span>${p.icon} ${p.name}</span><b style="color:${p.v < 0 ? 'var(--red)' : 'var(--green-dark)'}">${p.v > 0 ? '+' : ''}${p.v}</b></div>`;
    html += `<div class="muted" style="font-size:12px">Decorations, community buildings and shops make residents happier. Happy towns pay more rent, taxes and shop income.</div></div>`;
    html += `<div class="row center" style="margin-top:12px;gap:8px"><button class="btn btn-sm" data-act="rename">🏷️ Rename town</button><button class="btn btn-sm btn-grey" data-act="moveTH">✋ Move hall</button></div>`;
    return html;
  },
  office_upgrade() {
    const s = Game.s, lv = s.th.lv;
    const cur = TOWNHALL[lv - 1], next = TOWNHALL[lv];
    let html = `<div class="th-compare"><div class="card"><img src="${this.thThumb(lv)}" alt=""><div class="nm">${cur.name}</div><div class="ds">Level ${lv}</div></div>`;
    if (!next) return html + `</div><p class="muted" style="text-align:center;margin-top:12px">👑 Your Capitol Palace is fully upgraded. Magnificent, Mayor!</p>`;
    html += `<div class="arrow">➜</div><div class="card"><img src="${this.thThumb(lv + 1)}" alt=""><div class="nm">${next.name}</div><div class="ds">Level ${lv + 1}</div></div></div>`;
    const perk = (icon, name, a, b) => `<div class="row between"><span>${icon} ${name}</span><span><span class="muted">${a}</span> → <b style="color:var(--green-dark)">${b}</b></span></div>`;
    const hats = MAYOR_OPTIONS.hat.filter(hh => hh.th === lv + 1).map(hh => hh.name).join(', ');
    html += `<div class="card" style="text-align:left;align-items:stretch;gap:6px;margin-top:10px">
      ${perk('👥', 'Population limit', '+' + cur.cap, '+' + next.cap)}
      ${perk('💰', 'Treasury size', cur.treasury, next.treasury)}
      ${perk('📈', 'Tax rate', '×' + cur.tax, '×' + next.tax)}
      ${perk('📜', 'Policy slots', cur.policies, next.policies)}
      ${hats ? `<div class="row between"><span>🎩 New mayor style</span><b style="color:var(--green-dark)">${hats}</b></div>` : ''}</div>`;
    const st = Game.thUpgradeState();
    if (st === 'building') {
      html += `<div class="card" style="margin-top:10px"><div class="nm">🚧 Upgrading…</div>
        <div class="bar" style="width:100%" data-end="${s.th.upEnd}" data-dur="${next.build}"><i></i><span></span></div>
        <button class="btn btn-purple btn-sm" data-act="speedTH" data-gemcost="${s.th.upEnd}">⚡ Finish now ${GEM}<b>${Game.speedCost(s.th.upEnd - Date.now())}</b></button></div>`;
    } else if (st === 'ready') {
      html += `<div class="row center" style="margin-top:14px"><button class="btn btn-green btn-xl" data-act="finishTH">🎉 Open ${next.name}!</button></div>`;
    } else {
      const r = next.req;
      const mats = { brick: r.brick, bolt: r.bolt, paint: r.paint };
      html += `<div class="section-title">Requirements</div><div class="row wrap center" style="gap:6px">
        <span class="chip ${s.level >= r.level ? 'ok' : 'bad'}">⭐ Level ${r.level}</span>
        <span class="chip ${s.coins >= r.coins ? 'ok' : 'bad'}">${COIN} ${fmt(r.coins)}</span>${this.ingredientChips(mats)}
        <span class="chip">⏱ ${fmtTime(next.build)}</span></div>
        <div class="row center" style="margin-top:14px"><button class="btn btn-green ${Game.thUpgradeBlock() ? 'disabled' : ''}" data-act="upgradeTH">⬆️ Upgrade Town Hall</button></div>
        <p class="muted" style="text-align:center;margin-top:8px">Get 🧱🔩🎨 from the Mine, orders and clearing land.</p>`;
    }
    return html;
  },
  office_policy() {
    const slots = Game.policySlots(), used = Game.s.policies.length;
    let html = `<div class="card" style="flex-direction:row;gap:10px;text-align:left;margin-bottom:10px"><div class="ic" style="font-size:32px;height:auto">📜</div>
      <div style="flex:1"><div class="nm">Policy slots: ${used} / ${slots}</div><div class="muted" style="font-size:12px">${slots ? 'Enact policies to shape your town. You can change them any time.' : 'Upgrade the Town Hall to unlock policies.'}</div></div></div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">`;
    for (const id in POLICIES) {
      const p = POLICIES[id], on = Game.hasPolicy(id);
      html += `<div class="card recipe ${on ? 'policy-on' : ''}"><div class="ic">${p.icon}</div><div class="body"><div class="nm">${p.name}</div><div class="ds">${p.desc}</div></div>
        <button class="btn btn-sm ${on ? 'btn-red' : slots > used ? 'btn-green' : 'btn-grey'}" data-act="policy" data-id="${id}">${on ? 'Repeal' : 'Enact'}</button></div>`;
    }
    return html + '</div>';
  },
  office_mayor() {
    const m = Game.s.mayor, lv = Game.s.th.lv;
    let html = `<div class="row center"><img class="portrait big" src="${this.mayorPortrait(6)}" alt=""></div>`;
    html += `<div class="section-title">🎨 Skin tone</div><div class="row wrap" style="gap:8px">${MAYOR_OPTIONS.skin.map((c, i) => `<button class="swatch ${m.skin === i ? 'on' : ''}" style="background:${c}" data-act="mayorSet" data-k="skin" data-v="${i}"></button>`).join('')}</div>`;
    html += `<div class="section-title">👔 Suit</div><div class="row wrap" style="gap:8px">${MAYOR_OPTIONS.suit.map((c, i) => `<button class="swatch ${m.suit === i ? 'on' : ''}" style="background:${c}" data-act="mayorSet" data-k="suit" data-v="${i}"></button>`).join('')}</div>`;
    html += `<div class="section-title">🎩 Hat</div><div class="row wrap" style="gap:8px">${MAYOR_OPTIONS.hat.map(hh => {
      const locked = hh.th > lv;
      return `<button class="btn btn-sm ${m.hat === hh.id ? 'btn-gold' : locked ? 'btn-grey disabled' : 'btn-grey'}" data-act="mayorSet" data-k="hat" data-v="${hh.id}">${locked ? '🔒 ' : ''}${hh.name}${locked ? ` (Hall ${hh.th})` : ''}</button>`;
    }).join('')}</div>`;
    const ready = Game.mayorGiftReady();
    html += `<div class="card" style="margin-top:14px;flex-direction:row;gap:10px;text-align:left"><div class="ic" style="font-size:32px;height:auto">🎁</div>
      <div style="flex:1"><div class="nm">Mayor's gift</div><div class="muted" style="font-size:12px">${ready ? 'Tap your Mayor walking around the Town Hall to receive a gift!' : 'Next gift in <b data-end="' + Game.s.mayor.giftAt + '"></b>'}</div></div></div>`;
    return html;
  },

  mayorTap() {
    const r = Game.mayorGift();
    const m = World.mayor;
    if (r) {
      Audio2.play('levelup');
      Game.grant(r, m.x, m.y);
      Render.burst(m.x, m.y, 'confetti', 18);
      this.toast(['Here is a little something, Mayor!', 'Our town is thriving!', 'Keep up the great work!'][Math.floor(Math.random() * 3)], '🎩');
      return;
    }
    Audio2.play('pop');
    const tips = [
      'Happy residents pay more rent and taxes. Add decorations!',
      'Businesses sell your goods while you are away.',
      'Upgrade the Town Hall to unlock policies and bigger treasuries.',
      'The Mine digs up materials for upgrades.',
      'Rain makes crops grow faster. Plant before a shower!',
      'Policies can change any time in my office.',
    ];
    const p = World.mayorScreen();
    this.popover(p[0], p[1] - 20, `<h4>🎩 Mayor</h4><div class="muted">“${tips[Math.floor(Math.random() * tips.length)]}”</div>
      <div class="row"><button class="btn btn-sm btn-green" data-act="openOffice">🏛️ Office</button></div>`);
  },

  /* ================= businesses ================= */
  openBusiness(b) {
    this.ctxB = b; Render.selected = b;
    const d = BUILDINGS[b.type], biz = d.biz;
    this.openSheet(d.name.includes('Hotel') ? '🏨' : '🏪', d.name, () => {
      Game.bizTick(b, Date.now());
      let html = `<div class="card" style="text-align:left;align-items:stretch">
        <div class="row between"><span class="nm">💰 Cash register</span><span class="muted">${Game.happyFace()} ×${Game.happyMult().toFixed(2)}${Game.hasPolicy('commerce') ? ' · 🛍️ +25%' : ''}</span></div>
        <div class="bar" style="margin:6px 0"><i style="width:${Math.min(100, b.reg / biz.cap * 100)}%;background:linear-gradient(#ffe27a,#f5b400)"></i><span>${Math.floor(b.reg)} / ${biz.cap}</span></div>
        <div class="row between"><span class="muted" style="font-size:12px">${biz.tourism ? `Guests pay about ${Math.round(biz.tourism * Game.happyMult() * (0.5 + Game.happiness() / 100))} coins/min — happiness matters!` : `Sells 1 item every ${biz.sell}s for ${Math.round(Game.bizMult() * 100)}% of its price.`}</span>
        <button class="btn btn-gold btn-sm ${b.reg < 1 ? 'disabled' : ''}" data-act="bizCollect">Collect</button></div></div>`;
      if (biz.tourism) {
        html += `<div class="card" style="margin-top:10px"><div class="ic">🧳</div><div class="nm">Tourists love happy towns</div><div class="ds">Raise happiness with decorations, parks and community buildings to earn more.</div></div>`;
        return html;
      }
      html += `<div class="section-title">🛒 Shelves (${b.stock.length}/${Game.bizSlots(b)})</div><div class="queue">`;
      b.stock.forEach((st, i) => {
        html += `<div class="slot ${i === 0 ? 'active' : ''}">${em(ITEMS[st.item].icon)}<span class="t">${st.n} / ${Game.bizSlotCap()}</span>${i === 0 ? `<div class="bar" data-end="${Game.bizNextSale(b)}" data-dur="${biz.sell}"><i></i></div>` : ''}</div>`;
      });
      for (let i = b.stock.length; i < Game.bizSlots(b); i++) html += `<div class="slot"><span class="t">empty</span></div>`;
      if ((b.extra || 0) < 3) html += `<button class="slot buy" data-act="bizSlot">+ shelf<br>${GEM} ${5 + (b.extra || 0) * 5}</button>`;
      html += `</div><div class="section-title">📦 Stock from your barn</div><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">`;
      for (const it of biz.accepts) {
        const have = Game.count(it);
        const each = Math.round(ITEMS[it].price * Game.bizMult());
        html += `<div class="card ${have ? '' : 'locked'}" style="padding:8px"><div class="row" style="gap:8px;width:100%"><span class="em" style="font-size:30px">${ITEMS[it].icon}</span>
          <div style="flex:1;text-align:left"><div class="nm" style="font-size:13px">${ITEMS[it].name}</div><div class="muted" style="font-size:11px">have ${have} · ${COIN}${each} each</div></div></div>
          <div class="row" style="gap:6px"><button class="btn btn-sm ${have ? 'btn-green' : 'btn-grey'}" data-act="bizAdd" data-item="${it}" data-n="1">+1</button>
          <button class="btn btn-sm ${have >= 2 ? 'btn-green' : 'btn-grey'}" data-act="bizAdd" data-item="${it}" data-n="5">+5</button></div></div>`;
      }
      return html + '</div>';
    }, { sig: () => { Game.bizTick(b, Date.now()); return `${b.stock.map(x => x.item + x.n).join()}|${Math.floor(b.reg / 5)}`; } });
  },

  /* ================= achievements ================= */
  openAchievements() {
    this.openSheet('🏆', 'Achievements', () => {
      let html = '';
      for (const a of ACHIEVEMENTS) {
        const st = Game.achState(a);
        const stars = [0, 1, 2].map(i => i < st.tier ? '★' : '☆').join('');
        const rw = st.done ? '' : ACH_REWARDS[st.tier];
        html += `<div class="card quest ${st.claimable ? 'done' : ''}"><div class="ic">${a.icon}</div><div class="body">
          <div class="row between"><span class="nm">${a.name}</span><span class="stars">${stars}</span></div>
          <div class="tip">${st.done ? 'Completed — legendary!' : `Reach ${fmt(st.target)} ${a.what}`}</div>
          ${st.done ? '' : `<div class="bar"><i style="width:${Math.min(100, st.v / st.target * 100)}%"></i><span>${fmt(Math.min(st.v, st.target))} / ${fmt(st.target)}</span></div>
          <div class="row wrap" style="gap:4px"><span class="chip">${COIN}${rw.coins}</span><span class="chip">💎${rw.gems}</span></div>`}</div>
          ${st.claimable ? `<button class="btn btn-gold btn-sm" data-act="claimAch" data-id="${a.id}">Claim</button>` : ''}</div>`;
      }
      return html;
    }, { sig: () => ACHIEVEMENTS.map(a => Game.achState(a).claimable).join() });
  },
});

Object.assign(UI.acts, {
  collectTax() { if (Game.collectTreasury()) { Audio2.play('coin'); UI.renderPanel(false); } },
  upgradeTH() { if (Game.startThUpgrade()) { Audio2.play('build'); UI.toast('Town Hall upgrade started!', '🏗️'); UI.renderPanel(false); } else Audio2.play('error'); },
  speedTH() { if (Game.speedThUpgrade()) { UI.celebrateTH(); UI.renderPanel(false); } },
  finishTH() { if (Game.finishThUpgrade()) { UI.celebrateTH(); UI.renderPanel(false); } },
  policy(d) { if (Game.togglePolicy(d.id)) { Audio2.play(Game.hasPolicy(d.id) ? 'unlock' : 'close'); UI.renderPanel(false); } else Audio2.play('error'); },
  mayorSet(d) {
    const m = Game.s.mayor;
    if (d.k === 'hat') { const h = MAYOR_OPTIONS.hat.find(x => x.id === d.v); if (!h || h.th > Game.s.th.lv) return; m.hat = d.v; }
    else m[d.k] = +d.v;
    Audio2.play('click'); Game.save(); UI.renderPanel(false);
  },
  openOffice() { UI.closePopover(); UI.openOffice(); },
  moveTH() { const b = Game.townHall(); UI.closeSheet(); UI.startMove(b); },
  bizCollect() { if (Game.bizCollect(UI.ctxB)) { Audio2.play('coin'); UI.renderPanel(false); } },
  bizAdd(d) { const n = Game.bizStock(UI.ctxB, d.item, +d.n); if (n) { Audio2.play('pop'); UI.renderPanel(false); } else Audio2.play('error'); },
  bizSlot() { if (Game.buyBizSlot(UI.ctxB)) { Audio2.play('unlock'); UI.renderPanel(false); } },
  claimAch(d) { const a = ACHIEVEMENTS.find(x => x.id === d.id); if (a && Game.claimAch(a)) { Audio2.play('levelup'); UI.renderPanel(false); UI.updateHUD(); } },
  toggleDayNight(d, el) { const s = Game.s.settings; s.daynight = !s.daynight; el.classList.toggle('on', s.daynight); Audio2.play('click'); Game.save(); },
  toggleWeather(d, el) { const s = Game.s.settings; s.weather = !s.weather; el.classList.toggle('on', s.weather); Audio2.play('click'); Game.save(); },
});

UI.celebrateTH = function () {
  const b = Game.townHall();
  const lv = Game.s.th.lv;
  Audio2.play('levelup');
  if (b) { Render.burst(b.gx + 1.5, b.gy + 1.5, 'confetti', 50); Render.centerOn(b.gx + 1.5, b.gy + 1.5); }
  const unlockedHats = MAYOR_OPTIONS.hat.filter(h => h.th === lv).map(h => h.name);
  this.showModal(`<div class="ribbon">${TOWNHALL[lv - 1].name}!</div>
    <div class="shine" style="margin:8px 0"><img src="${this.thThumb(lv)}" style="width:170px;height:auto" alt=""></div>
    <p>Your Town Hall is now level ${lv}. Population limit +${TOWNHALL[lv - 1].cap}, ${TOWNHALL[lv - 1].policies} policy slot${TOWNHALL[lv - 1].policies === 1 ? '' : 's'}, bigger treasury.${unlockedHats.length ? ' New mayor style: ' + unlockedHats.join(', ') + '!' : ''}</p>
    <div class="actions"><button class="btn btn-green btn-xl" data-act="closeModal">Wonderful!</button></div>`);
};
