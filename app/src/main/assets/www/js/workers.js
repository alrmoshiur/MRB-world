/* MRB World — visible working life: farmers in fields, builders on construction
   sites, factory hands carrying crates, shopkeepers, ranchers and children at school.
   Every figure is a real citizen; walkers now leave and enter buildings by the door. */
'use strict';

const Workers = {
  list: [], lastPick: 0, lastPay: 0,

  /* ---------- a richer person renderer with poses ---------- */
  drawPerson(ctx, wx, wy, o) {
    const look = o.look || [0, 0, 0];
    const skin = LOOK.skin[look[0] % 5], hair = o.old ? '#d6d6d6' : LOOK.hair[look[1] % 5], shirt = LOOK.shirt[look[2] % 8];
    const pants = PANTS[look[1] % PANTS.length], dress = DRESS[look[2] % DRESS.length];
    const t = o.t || 0, pose = o.pose || 'walk';
    const s = (o.kid ? 0.72 : 1) * (o.scale || 1) * 1.3;   // people are drawn a bit larger than life so their work is easy to see
    const walk = pose === 'walk' || pose === 'carry';
    const swing = walk ? Math.sin(t) : 0;
    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.translate(wx, wy - (walk ? Math.abs(swing) * 0.8 : 0));
    ctx.scale(s * (o.flip ? -1 : 1), s);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 0.8, 4.5, 1.9, 0, 0, 7); ctx.fill();
    const bend = pose === 'hoe' ? 2.2 : 0;
    // legs
    ctx.lineCap = 'round';
    ctx.strokeStyle = o.fem && !o.kid ? skin : pants; ctx.lineWidth = 1.9;
    if (pose === 'sit' || pose === 'sew' || pose === 'read') {
      // seated on a low stool: thighs forward, shins down
      ctx.fillStyle = '#8a5a32'; ctx.fillRect(-3, -4.2, 5, 1.2); ctx.fillRect(-2.6, -3, 0.8, 3); ctx.fillRect(1, -3, 0.8, 3);
      ctx.beginPath(); ctx.moveTo(-0.8, -5); ctx.lineTo(3, -5); ctx.lineTo(3.2, 0); ctx.moveTo(0.9, -5); ctx.lineTo(4.2, -5); ctx.lineTo(4.4, 0); ctx.stroke();
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(2.6, -0.6, 2, 1.2); ctx.fillRect(3.8, -0.6, 2, 1.2);
      ctx.translate(0, 1.2);
    } else {
      ctx.beginPath(); ctx.moveTo(-0.8, -6); ctx.lineTo(-0.8 + swing * 1.6, 0); ctx.moveTo(0.9, -6); ctx.lineTo(0.9 - swing * 1.6, 0); ctx.stroke();
      ctx.fillStyle = '#2b2b2b'; ctx.fillRect(-1.6 + swing * 1.6, -0.6, 2, 1.2); ctx.fillRect(0.1 - swing * 1.6, -0.6, 2, 1.2);
    }
    ctx.translate(bend, 0);
    if (o.fem) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(-0.6, -14.5, 3.3, 4.6, 0, 0, 7); ctx.fill(); }
    // torso
    if (o.fem && !o.kid) {
      ctx.fillStyle = dress;
      ctx.beginPath(); ctx.moveTo(-2.6, -12.5); ctx.lineTo(2.6, -12.5); ctx.lineTo(3.6, -4.5); ctx.lineTo(-3.6, -4.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-3.3, -6.2, 6.6, 0.9);
    } else {
      ctx.fillStyle = o.vest || shirt; ctx.beginPath(); ctx.moveTo(-2.5, -12.5); ctx.lineTo(2.5, -12.5); ctx.lineTo(2.4, -6); ctx.lineTo(-2.4, -6); ctx.closePath(); ctx.fill();
      if (o.vest) { ctx.fillStyle = '#fffb'; ctx.fillRect(-2.4, -9.6, 4.8, 0.8); }
      ctx.fillStyle = pants; ctx.fillRect(-2.4, -6.5, 4.8, 1.2);
    }
    if (o.bag) { ctx.fillStyle = '#c0392b'; ctx.fillRect(-4.2, -12, 2.2, 5); }
    // arms by pose
    const armCol = o.fem && !o.kid ? dress : (o.vest || shirt);
    ctx.strokeStyle = armCol; ctx.lineWidth = 1.5;
    const hand = (x, y) => { ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, y, 0.85, 0, 7); ctx.fill(); };
    if (pose === 'hoe') {
      const up = (Math.sin(t) + 1) / 2;               // 0 = down, 1 = raised
      const hx = 4 + up * 1.5, hy = -9 - up * 4;
      ctx.beginPath(); ctx.moveTo(-2, -11.5); ctx.lineTo(hx - 1, hy + 1); ctx.moveTo(2.2, -11.5); ctx.lineTo(hx, hy); ctx.stroke();
      hand(hx, hy);
      ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx - 3, hy + 3); ctx.lineTo(hx + 4, hy - 4 + up * 9); ctx.stroke();
      ctx.strokeStyle = '#9aa3ab'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(hx + 4, hy - 4 + up * 9); ctx.lineTo(hx + 5.5, hy - 1.5 + up * 9); ctx.stroke();
    } else if (pose === 'hammer') {
      const a = Math.abs(Math.sin(t * 1.6));
      const hx = 3.5, hy = -10 - a * 4;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(hx, hy); ctx.stroke();
      hand(-3, -7.2); hand(hx, hy);
      ctx.strokeStyle = '#7a4e2d'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 1.5, hy - 4); ctx.stroke();
      ctx.fillStyle = '#5d6d7e'; ctx.fillRect(hx, hy - 5.2, 3.2, 1.8);
    } else if (pose === 'carry') {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.6); ctx.lineTo(-2.6, -9.2); ctx.moveTo(2.4, -11.6); ctx.lineTo(2.6, -9.2); ctx.stroke();
      ctx.fillStyle = '#c8955a'; ctx.fillRect(-3.6, -13, 7.2, 4.6); ctx.strokeStyle = 'rgba(80,50,20,.6)'; ctx.lineWidth = 0.6; ctx.strokeRect(-3.6, -13, 7.2, 4.6);
      ctx.beginPath(); ctx.moveTo(-3.6, -10.7); ctx.lineTo(3.6, -10.7); ctx.stroke();
    } else if (pose === 'sweep') {
      const a = Math.sin(t * 0.8) * 2;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(1 + a, -8); ctx.moveTo(2.4, -11.8); ctx.lineTo(2 + a, -7); ctx.stroke();
      ctx.strokeStyle = '#a0703f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1 + a, -10); ctx.lineTo(3 + a * 1.5, 0); ctx.stroke();
      ctx.fillStyle = '#e0c060'; ctx.beginPath(); ctx.moveTo(1.6 + a * 1.5, 0); ctx.lineTo(4.6 + a * 1.5, 0); ctx.lineTo(3.4 + a * 1.5, -2.4); ctx.closePath(); ctx.fill();
    } else if (pose === 'bucket') {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(3.2, -7); ctx.stroke();
      hand(-3, -7.2);
      ctx.fillStyle = '#95a5a6'; ctx.fillRect(2, -7.5, 3, 3.2); ctx.strokeStyle = '#7f8c8d'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(3.5, -7.5, 1.6, Math.PI, 0); ctx.stroke();
    } else if (pose === 'water') {
      const tilt = Math.sin(t * 0.6) * 0.2 + 0.5;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(4, -8.5); ctx.stroke();
      hand(-3, -7.2); hand(4, -8.3);
      ctx.save(); ctx.translate(5, -8); ctx.rotate(tilt);
      ctx.fillStyle = '#4caf50'; ctx.fillRect(-1, -2, 4, 3.4); ctx.fillRect(3, -1.4, 3, 0.8);
      ctx.restore();
      ctx.fillStyle = 'rgba(120,190,255,.8)';
      for (let k = 0; k < 3; k++) { const yy = ((t * 6 + k * 3) % 8); ctx.fillRect(9 + k * 0.6, -6 + yy, 0.7, 1.2); }
    } else if (pose === 'harvest') {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.6); ctx.lineTo(-2.8, -8.6); ctx.moveTo(2.4, -11.6); ctx.lineTo(2.8, -8.6); ctx.stroke();
      ctx.fillStyle = '#b5793f'; ctx.beginPath(); ctx.moveTo(-4, -9.5); ctx.lineTo(4, -9.5); ctx.lineTo(3, -5.5); ctx.lineTo(-3, -5.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = o.cropCol || '#f1c40f'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.arc(k * 1.4, -10, 1.2, 0, 7); ctx.fill(); }
    } else if (pose === 'pick') {
      const a = Math.abs(Math.sin(t * 1.4));
      const hx = 3, hy = -9.5 - a * 5;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(hx - 1, hy + 1); ctx.moveTo(2.4, -11.8); ctx.lineTo(hx, hy); ctx.stroke();
      hand(hx, hy);
      ctx.strokeStyle = '#7a4e2d'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 3, hy - 3 + a * 6); ctx.stroke();
      ctx.strokeStyle = '#7f8c8d'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(hx + 1, hy - 5 + a * 6); ctx.quadraticCurveTo(hx + 4, hy - 4 + a * 6, hx + 5.5, hy - 1 + a * 6); ctx.stroke();
    } else if (pose === 'stir') {
      const a = Math.sin(t * 1.2) * 1.2;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(4 + a, -7.5); ctx.stroke();
      hand(-3, -7.2); hand(4 + a, -7.5);
      ctx.strokeStyle = '#7a4e2d'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(4 + a, -7.5); ctx.lineTo(5.5 + a * 0.5, -3); ctx.stroke();
    } else if (pose === 'hang') {
      const a = Math.sin(t * 0.8);
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-1.5, -17.5 - a); ctx.moveTo(2.4, -11.8); ctx.lineTo(3.2, -17.5 + a); ctx.stroke();
      hand(-1.5, -17.7 - a); hand(3.2, -17.7 + a);
    } else if (pose === 'talk') {
      const a = Math.sin(t * 1.5);
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(4.5, -10 - a * 1.5); ctx.stroke();
      hand(-3, -7.2); hand(4.5, -10 - a * 1.5);
    } else if (pose === 'survey') {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(4, -10); ctx.stroke();
      hand(-3, -7.2); hand(4, -10);
      for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#ffffff' : '#e53935'; ctx.fillRect(4.6, -20 + k * 3.4, 1.2, 3.4); }
    } else if (pose === 'sell') {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(1.5, -8.5); ctx.moveTo(2.4, -11.8); ctx.lineTo(4.5, -8.8); ctx.stroke();
      hand(1.5, -8.5); hand(4.5, -8.8);
    } else if (pose === 'sew' || pose === 'read') {
      const a = pose === 'sew' ? Math.sin(t * 3) * 0.6 : 0;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(2.5, -8.6 + a); ctx.moveTo(2.4, -11.8); ctx.lineTo(4.8, -8.6 - a); ctx.stroke();
      hand(2.5, -8.6 + a); hand(4.8, -8.6 - a);
      if (pose === 'read') { ctx.fillStyle = '#f4f1e6'; ctx.fillRect(1.6, -12.4, 4.6, 4); ctx.fillStyle = '#9aa0a6'; for (let k = 0; k < 3; k++) ctx.fillRect(2.1, -11.6 + k * 1.1, 3.4, 0.4); }
    } else if (pose === 'sit') {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(1.5, -7.6); ctx.moveTo(2.4, -11.8); ctx.lineTo(3.5, -7.6); ctx.stroke();
      hand(1.5, -7.5); hand(3.5, -7.5);
    } else if (pose === 'wave') {
      const a = Math.sin(t * 2) * 1.5;
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-3, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(4 + a, -15); ctx.stroke();
      hand(-3, -7.2); hand(4 + a, -15.2);
    } else {
      ctx.beginPath(); ctx.moveTo(-2.4, -11.8); ctx.lineTo(-2.8 - swing * 1.4, -7.4); ctx.moveTo(2.4, -11.8); ctx.lineTo(2.8 + swing * 1.4, -7.4); ctx.stroke();
      hand(-2.8 - swing * 1.4, -7.2); hand(2.8 + swing * 1.4, -7.2);
    }
    // head
    ctx.fillStyle = skin; ctx.fillRect(-0.7, -13.8, 1.4, 1.5);
    ctx.beginPath(); ctx.arc(0, -15.8, 2.7, 0, 7); ctx.fill();
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(0, -16.4, 2.8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    if (!o.fem) ctx.fillRect(-2.8, -17, 1.1, 2.2);
    ctx.fillStyle = '#2a1a10'; ctx.fillRect(1.1, -16.1, 0.7, 0.7);
    if (o.cap) { ctx.fillStyle = o.cap; ctx.beginPath(); ctx.arc(0, -16.8, 2.9, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -17.2, 3.6, 0.9); }
    if (o.helmet) { ctx.fillStyle = o.helmetCol || '#f5c518'; ctx.beginPath(); ctx.arc(0, -16.6, 3.1, Math.PI, 0); ctx.fill(); ctx.fillRect(-3.6, -16.8, 7.2, 0.9); }
    if (o.strawHat) { ctx.fillStyle = '#e6c26b'; ctx.beginPath(); ctx.ellipse(0, -17.4, 5, 1.4, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, -17.6, 2.4, Math.PI, 0); ctx.fill(); }
    if (o.old && pose === 'walk') { ctx.strokeStyle = '#7a5537'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(3.4 + swing, -7); ctx.lineTo(4, 0); ctx.stroke(); }
    ctx.restore();
  },

  /* ---------- who is visibly working where ---------- */
  pick() {
    this.list = [];
    if (!Life.ready || Render.cam.zoom < 0.55) return;
    const part = Life.dayPart();
    if (part === 'night') return;
    const view = Render.view;
    if (!view) return;
    const visible = b => { const d = BUILDINGS[b.type]; const w = Render.tileToWorld(b.gx + d.w / 2, b.gy + d.h / 2); return Render.inView(w[0], w[1], view, 60, 80); };
    const busy = new Set(Commute.agents.map(a => a.pid));
    const take = arr => arr.filter(p => !busy.has(p.id) && Life.alive(p));
    const add = (p, b, kind, gx, gy, extra = {}) => {
      if (this.list.length >= 90) return;
      busy.add(p.id);
      this.list.push(Object.assign({ pid: p.id, b: b.id, kind, gx, gy, ph: Math.random() * 6, look: p.look, fem: p.g === 'f', kid: Life.age(p) < 13, old: Life.age(p) >= 65, age: 0 }, extra));
    };
    const working = part === 'day' || part === 'morning' || part === 'evening';
    // 1) construction sites: the owning family and town builders
    for (const b of Game.s.buildings) {
      if (b.cons === undefined || b.type === 'road' || b.type === 'path' || !visible(b)) continue;
      const d = BUILDINGS[b.type];
      const owner = Life.get(b.owner);
      let crew = owner ? take([owner, ...Life.living.filter(x => x.home === owner.home && Life.age(x) >= 18)]) : [];
      if (crew.length < 2) crew = crew.concat(take(Life.living.filter(x => Life.age(x) >= 18 && Life.age(x) < 60 && !x.job)).slice(0, 2 - crew.length));
      if (crew.length < 2) crew = crew.concat(take(Life.living.filter(x => Life.age(x) >= 18 && Life.age(x) < 60 && !crew.includes(x))).slice(0, 2 - crew.length));
      crew.slice(0, Math.max(2, Math.min(3, d.w + 1))).forEach((p, i) => add(p, b, 'build', b.gx + 0.3 + (i * 0.7) % d.w, b.gy + d.h + 0.15, { helmet: true, vest: '#ff8c1a' }));
    }
    if (!working) return;
    // 2) workplaces
    const fields = Game.s.buildings.filter(b => b.type === 'field' && visible(b));
    const farmers = take(Life.workers.get('farm') || []);
    fields.forEach((f, i) => {
      const p = farmers[i]; if (!p || busy.has(p.id)) return;
      const st = Game.fieldState(f);
      add(p, f, st === 'ready' ? 'harvest' : st === 'growing' ? 'water' : 'farm', f.gx + 0.5, f.gy + 0.55, { strawHat: true, cropCol: f.crop ? '#f1c40f' : null });
    });
    for (const b of Game.s.buildings) {
      if (b.cons !== undefined || !visible(b)) continue;
      const d = BUILDINGS[b.type];
      const staff = take(Life.workers.get(b.id) || []);
      if (b.type === 'school') {
        const kids = take(Life.living.filter(x => Life.isStudent(x) === 'school')).slice(0, part === 'day' ? 6 : 0);
        kids.forEach((p, i) => add(p, b, 'play', b.gx + d.w / 2, b.gy + d.h + 0.6, { r: 0.6 + (i % 3) * 0.25, bag: false }));
      }
      if (!staff.length) continue;
      if (b.type === 'farmplot') {
        const cyc = ((Life.month() % 3) + (Date.now() - Game.s.life.lastReal) / LIFE.MONTH_MS) / 3;
        const kind = cyc < 0.3 ? 'farm' : cyc < 0.85 ? 'water' : 'harvest';
        const owner = Life.get(b.owner);
        const crew = owner && !busy.has(owner.id) && Life.alive(owner) ? [owner, ...staff] : staff;
        crew.slice(0, 4).forEach((p, i) => add(p, b, kind, b.gx + 0.4 + (i % 2) * 1.0, b.gy + 0.5 + Math.floor(i / 2) * 0.9, { strawHat: true }));
        continue;
      }
      if (b.type === 'mine') { staff.slice(0, 3).forEach((p, i) => add(p, b, 'pick', b.gx + 0.8 + i * 0.6, b.gy + d.h + 0.1, { helmet: true, helmetCol: '#e67e22' })); continue; }
      if (b.type === 'hospital') { staff.slice(0, 2).forEach((p, i) => add(p, b, 'stand', b.gx + d.w * (0.4 + i * 0.3), b.gy + d.h + 0.2, { vest: '#ffffff' })); continue; }
      if (b.type === 'police') { staff.slice(0, 2).forEach((p, i) => add(p, b, i ? 'wave' : 'stand', b.gx + d.w * (0.4 + i * 0.3), b.gy + d.h + 0.2, { vest: '#2d4f80', cap: '#1d3557' })); continue; }
      if (b.type === 'firehouse') { staff.slice(0, 2).forEach((p, i) => add(p, b, 'stand', b.gx + d.w * (0.4 + i * 0.3), b.gy + d.h + 0.2, { vest: '#c0392b', helmet: true, helmetCol: '#c0392b' })); continue; }
      if (b.type === 'school' || b.type === 'university') { add(staff[0], b, 'wave', b.gx + d.w * 0.3, b.gy + d.h + 0.3, { vest: '#6c5ce7' }); continue; }
      else if (d.animal) add(staff[0], b, 'ranch', b.gx + 1.6, b.gy + 0.9);
      else if (d.cat === 'factory') {
        add(staff[0], b, 'carry', b.gx + d.w * 0.5, b.gy + d.h + 0.2, { span: 1.1, vest: '#2e86de' });
        if (staff[1]) add(staff[1], b, 'hammer', b.gx + d.w * 0.85, b.gy + d.h + 0.15, { vest: '#2e86de' });
        if (staff[2]) add(staff[2], b, 'carry', b.gx + d.w + 0.2, b.gy + d.h * 0.5, { span: 0.8, vest: '#2e86de' });
        if (staff[3]) add(staff[3], b, 'stand', b.gx + d.w * 0.2, b.gy + d.h + 0.2, { vest: '#2e86de' });
      } else if (d.biz) {
        add(staff[0], b, 'sweep', b.gx + d.w * 0.35, b.gy + d.h + 0.18, { vest: '#ffffff' });
        if (staff[1]) add(staff[1], b, 'wave', b.gx + d.w * 0.75, b.gy + d.h + 0.16, { vest: '#ffffff' });
        if (staff[2]) add(staff[2], b, 'carry', b.gx + d.w * 0.5, b.gy + d.h + 0.35, { span: 0.6 });
      } else if (d.cat === 'community' || b.type === 'townhall' || b.type === 'barn' || b.type === 'orders') {
        add(staff[0], b, b.type === 'barn' || b.type === 'orders' ? 'carry' : 'stand', b.gx + d.w * 0.6, b.gy + d.h + 0.2, { span: 0.8 });
      }
    }
  },

  update(dt) {
    if (!Life.ready) return;
    const now = performance.now();
    if (now - this.lastPick > 2500) { this.lastPick = now; this.pick(); }
    for (const w of this.list) w.age += dt;
    // show citizens earning: a coin pop-up above someone at work
    if (now - this.lastPay > 3500 && this.list.length && Render.cam.zoom > 0.7) {
      this.lastPay = now;
      const w = this.list[Math.floor(Math.random() * this.list.length)];
      const p = Life.get(w.pid);
      if (p && w.kind !== 'play') {
        const wage = Math.max(1, Math.round((Life.wageFor ? Life.wageFor(p) : 600) / 12));
        const [gx, gy] = this.pos(w);
        Render.floatText(gx, gy - 0.6, `+${wage} ${w.kind === 'build' ? '🔨' : '💵'}`, '#ffe066');
      }
    }
  },
  pos(w) {
    const t = Render.t + w.ph;
    switch (w.kind) {
      case 'farm': case 'water': case 'harvest': return [w.gx + Math.sin(t * 0.25) * 0.25, w.gy];
      case 'carry': return [w.gx + Math.sin(t * 0.45) * (w.span || 1), w.gy];
      case 'play': return [w.gx + Math.cos(t * 0.9) * w.r, w.gy + Math.sin(t * 0.9) * w.r * 0.6];
      case 'build': return [w.gx + Math.sin(t * 0.2) * 0.15, w.gy];
      default: return [w.gx, w.gy];
    }
  },
  draw(ctx, w) {
    const [gx, gy] = this.pos(w);
    const p = Render.tileToWorld(gx, gy);
    const t = Render.t * 3 + w.ph;
    const pose = { farm: 'hoe', water: 'water', harvest: 'harvest', pick: 'pick', hammer: 'hammer', build: 'hammer', carry: 'carry', sweep: 'sweep', ranch: 'bucket', wave: 'wave', play: 'walk', stand: 'stand' }[w.kind];
    const dx = w.kind === 'carry' ? Math.cos((Render.t + w.ph) * 0.45) : w.kind === 'play' ? -Math.sin((Render.t + w.ph) * 0.9) : 1;
    this.drawPerson(ctx, p[0], p[1], Object.assign({}, w, { pose, t: w.kind === 'play' || w.kind === 'carry' ? Render.t * 8 + w.ph : t, flip: dx < 0, alpha: Math.min(1, w.age / 0.6) }));
    if (w.kind === 'build' && Math.random() < 0.04) Render.particles.push({ x: p[0] + 5, y: p[1] - 12, vx: (Math.random() - 0.5) * 30, vy: -20, g: 80, life: 0, max: 0.4, c: '#ffd23f', s: 1.2, kind: 'spark' });
    if (w.kind === 'farm' && Math.random() < 0.03) Render.particles.push({ x: p[0] + 6, y: p[1], vx: (Math.random() - 0.5) * 20, vy: -12, g: 50, life: 0, max: 0.5, c: '#8a5a2e', s: 1.4, kind: 'dust' });
    // job icon above the head when zoomed in
    if (Render.cam.zoom > 1.3) {
      const icon = { farm: '🌱', water: '💧', harvest: '🧺', pick: '⛏️', hammer: '🔧', build: '🔨', carry: '📦', sweep: '🧹', ranch: '🐄', wave: '👋', play: '⚽', stand: '💼' }[w.kind];
      const img = Sprites.emoji(icon, 24);
      ctx.globalAlpha = 0.9; ctx.drawImage(img, p[0] - 5, p[1] - 33, 10, 10); ctx.globalAlpha = 1;
    }
  },
};

/* ---------- integrate: draw workers, door fades, tapping ---------- */
(function patch() {
  Commute.target = function () {
    const base = { morning: 14, day: 5, evening: 12, night: 2 }[Life.dayPart()];
    return Math.min(base, Math.ceil(Life.livingCount * 0.4));
  };
  // highlight for proposed streets / land shown from the Permits Office
  const baseFlat = Render.drawFlat;
  Render.drawFlat = function (ctx, view) {
    baseFlat.call(this, ctx, view);
    const hl = this.hl;
    if (hl && Date.now() < hl.until) {
      const a = 0.35 + Math.sin(this.t * 6) * 0.15;
      ctx.fillStyle = `rgba(255,210,60,${a})`;
      for (const [x, y] of hl.tiles) {
        const P = (p, q) => this.tileToWorld(p, q);
        ctx.beginPath(); ctx.moveTo(...P(x, y)); ctx.lineTo(...P(x + 1, y)); ctx.lineTo(...P(x + 1, y + 1)); ctx.lineTo(...P(x, y + 1)); ctx.closePath(); ctx.fill();
      }
    } else this.hl = null;
  };
  // walkers use the richer renderer and fade in/out at doors
  Commute.drawAgent = function (ctx, a) {
    const [gx, gy] = this.pos(a);
    if (a.mode === 'car') {
      ctx.save(); ctx.globalAlpha = a.alpha == null ? 1 : a.alpha;
      this.drawVehicle(ctx, a, gx, gy); ctx.restore(); return;
    }
    const w = Render.tileToWorld(gx, gy);
    Workers.drawPerson(ctx, w[0], w[1], { look: a.look, fem: a.fem, kid: a.kid, old: a.old, bag: a.student, pose: 'walk', t: Render.t * 8 + a.ph, flip: (a.dir[0] - a.dir[1]) < 0, alpha: a.alpha });
  };
  const baseMake = Commute.makeAgent;
  Commute.makeAgent = function (p, path, mode, dest, origin) {
    const a = baseMake.call(this, p, path, mode, dest);
    a.pts = path.map(([x, y]) => [x + 0.5, y + 0.5]);
    const door = (b, ref) => { if (!b) return null; const d = BUILDINGS[b.type]; return [R.clamp(ref[0], b.gx + 0.3, b.gx + d.w - 0.3), R.clamp(ref[1], b.gy + 0.3, b.gy + d.h - 0.3)]; };
    if (mode === 'walk') {
      const s = door(origin, a.pts[0]), e = door(dest, a.pts[a.pts.length - 1]);
      if (s) a.pts.unshift(s);
      if (e) a.pts.push(e);
    }
    a.x = a.pts[0][0]; a.y = a.pts[0][1]; a.i = 0; a.age = 0; a.alpha = 0;
    return a;
  };
  const baseSpawn = Commute.spawn;
  Commute.spawn = function () {
    // remember the origin building of the trip so the walker can come out of its door
    const baseTrip = this.trip;
    let origin = null;
    this.trip = function (p) { const tr = baseTrip.call(this, p); origin = tr ? tr[0] : null; return tr; };
    const baseMk = this.makeAgent;
    this.makeAgent = function (p, path, mode, dest) { return baseMk.call(this, p, path, mode, dest, origin); };
    try { baseSpawn.call(this); } finally { this.trip = baseTrip; this.makeAgent = baseMk; }
  };
  Commute.update = function (dt) {
    if (!Life.ready) return;
    this.ensure();
    if (this.agents.length < this.target() && Math.random() < dt * 3) this.spawn();
    for (const a of this.agents) {
      a.age = (a.age || 0) + dt;
      const pts = a.pts;
      const nxt = pts[a.i + 1];
      if (!nxt) {                       // arrived: step through the door
        a.leave = (a.leave || 0) + dt;
        a.alpha = Math.max(0, 1 - a.leave / 0.6);
        if (a.leave > 0.6) a.done = true;
        continue;
      }
      a.alpha = Math.min(1, a.age / 0.6);
      const dx = nxt[0] - a.x, dy = nxt[1] - a.y, d = Math.hypot(dx, dy);
      if (d < 0.02) { a.i++; continue; }
      a.dir = [Math.sign(Math.round(dx * 10)), Math.sign(Math.round(dy * 10))];
      const step = Math.min(d, a.speed * dt);
      a.x += dx / d * step; a.y += dy / d * step;
    }
    this.agents = this.agents.filter(a => !a.done && Life.alive(Life.get(a.pid)));
    if (this.agents.length > this.target() + 8) {
      // too many after a change of day-part: let the extras walk in rather than pop away
      for (const a of this.agents.slice(0, this.agents.length - this.target() - 8)) a.pts.length = Math.min(a.pts.length, a.i + 1);
    }
  };
  Commute.pos = function (a) {
    const near = a.pts && (a.i === 0 || a.i >= a.pts.length - 2);
    const off = a.mode === 'car' ? 0.17 : near ? 0 : 0.34 * a.side;
    const [dx, dy] = a.dir;
    return [a.x + dy * off, a.y - dx * off];
  };

  // draw workers in the depth-sorted pass
  const baseAdd = World.addDrawables;
  World.addDrawables = function (list, view) {
    baseAdd.call(this, list, view);
    for (const w of Workers.list) {
      const [gx, gy] = Workers.pos(w);
      list.push({ k: gx + gy + 0.25, fn: ctx => Workers.draw(ctx, w) });
    }
  };
  const baseUpd = World.update;
  World.update = function (dt) { baseUpd.call(this, dt); Workers.update(dt); };

  // tapping anybody (walker or worker) opens their profile
  const basePick = Render.pickCitizen;
  Render.pickCitizen = function (sx, sy) {
    let best = basePick.call(this, sx, sy), bd = 1e9;
    if (best) return best;
    bd = Math.max(16, 18 * this.cam.zoom);
    for (const w of Workers.list) {
      const [gx, gy] = Workers.pos(w);
      const s = this.tileToScreen(gx, gy);
      const d = Math.hypot(sx - s[0], sy - (s[1] - 10 * this.cam.zoom));
      if (d < bd) { bd = d; best = w.pid; }
    }
    return best;
  };
})();
