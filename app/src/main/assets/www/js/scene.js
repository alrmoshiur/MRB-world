/* MRB World — the living town on the map.
   Everyone is shown where they are and what they do: state & family farmers in the
   fields, builders on every site, factory and shop staff, vendors with carts, tea
   stalls, rickshaw pullers, tailors, women and men doing house work, children
   playing, the elderly resting, job seekers at the Town Hall and surveyors pegging
   out land that was just bought. People also think out loud (thought bubbles).
   Only a few people walk on the roads. */
'use strict';

const Scene = {
  ricks: [], bubbles: [], lastBubble: 0, plotCache: null, plotSig: '',

  hash(n) { return ((n * 2654435761) >>> 0) / 4294967296; },

  /* ---------- tiles near a home where a vendor sets up on the pavement ---------- */
  roadSpot(p, home) {
    const used = this._stalls || (this._stalls = new Set());
    if (p.stall != null && !used.has(p.stall)) {
      const x = p.stall % MAP, y = Math.floor(p.stall / MAP), o = Game.at(x, y);
      if (o && o.type === 'road') { used.add(p.stall); return [x, y]; }
    }
    if (!home) return null;
    const d = BUILDINGS[home.type];
    let best = null, bd = 1e9;
    for (let y = home.gy - 6; y < home.gy + d.h + 6; y++) for (let x = home.gx - 6; x < home.gx + d.w + 6; x++) {
      const o = Game.at(x, y);
      if (!o || o.type !== 'road' || used.has(y * MAP + x)) continue;
      const dd = Math.hypot(x - home.gx - d.w / 2, y - home.gy - d.h / 2) + this.hash(p.id + x * 7 + y * 13) * 2;
      if (dd < bd) { bd = dd; best = [x, y]; }
    }
    if (best) { p.stall = best[1] * MAP + best[0]; used.add(p.stall); }
    return best;
  },

  /* ---------- who is where, doing what ---------- */
  pick() {
    const list = [];
    this._stalls = new Set();
    Workers.list = list;
    if (!Life.ready || Render.cam.zoom < 0.5) return;
    const part = Life.dayPart();
    const view = Render.view;
    if (!view) return;
    const inV = (gx, gy) => { const w = Render.tileToWorld(gx, gy); return Render.inView(w[0], w[1], view, 60, 80); };
    const visible = b => { const d = BUILDINGS[b.type]; return inV(b.gx + d.w / 2, b.gy + d.h / 2); };
    const busy = new Set(Commute.agents.map(a => a.pid));
    for (const r of this.ricks) busy.add(r.pid);
    const ok = p => p && Life.alive(p) && !busy.has(p.id);
    const take = arr => arr.filter(ok);
    // lists of people are made once per pick (they were re-filtered for every building)
    const memo = new Map();
    const L = (key, f) => { let v = memo.get(key); if (!v) memo.set(key, v = Life.living.filter(f)); return v; };
    const MAX = 170;
    const add = (p, b, kind, gx, gy, extra = {}) => {
      if (list.length >= MAX || !ok(p)) return false;
      busy.add(p.id);
      const age = Life.age(p);
      list.push(Object.assign({ pid: p.id, b: b ? b.id : null, kind, gx, gy, ph: this.hash(p.id) * 6, look: p.look, fem: p.g === 'f', kid: age < 13, old: age >= 65, age: 0 }, extra));
      return true;
    };
    const night = part === 'night';
    const day = part === 'day';
    const working = day || part === 'morning';
    const m = Life.month();

    // 1) building sites: hired construction workers, the owner's family, then the state builders
    for (const b of Game.s.buildings) {
      if (b.cons === undefined || b.type === 'road' || b.type === 'path' || night || !visible(b)) continue;
      const d = BUILDINGS[b.type];
      const owner = Life.get(b.owner);
      let crew = take(L('builders', x => x.job === 'self' && x.self === 'builder').filter(x => x.site === b.id));
      if (owner && crew.length < 3) crew = crew.concat(take([owner]));
      if (crew.length < 2) crew = crew.concat(take(L('builders', x => x.job === 'self' && x.self === 'builder')).slice(0, 2 - crew.length));
      if (crew.length < 2) crew = crew.concat(take(L('idle', x => Life.age(x) >= 18 && Life.age(x) < 60 && !x.job).filter(x => !crew.includes(x))).slice(0, 2 - crew.length));
      crew.slice(0, 4).forEach((p, i) => add(p, b, i % 3 === 2 ? 'carry' : 'build', b.gx + 0.3 + (i * 0.7) % d.w, b.gy + d.h + 0.15, { helmet: true, vest: '#ff8c1a', span: 0.5 }));
    }
    // 2) land bought in the last two months: the new owner pegs it out with a surveyor
    if (!night) for (const e of Land.events()) {
      if (m - e.m > 2 || !inV(e.x + e.w / 2, e.y + e.h / 2)) continue;
      const p = Life.get(e.by);
      if (p) add(p, null, 'survey', e.x + Math.min(1.2, e.w * 0.4), e.y + e.h - 0.3, { pegs: [e.x, e.y, e.w, e.h], cap: '#2e86de' });
    }
    if (night) { this.pickNight(list, add, visible); return; }

    // 3) state farm fields (each farmer looks after two fields)
    const fields = Game.s.buildings.filter(b => b.type === 'field' && b.cons === undefined).sort((a, c) => a.id - c.id);
    const farmers = (Life.workers.get('farm') || []).filter(ok);
    if (working) fields.forEach((f, i) => {
      const p = farmers[Math.floor(i / 2)];
      if (!p || i % 2 || !visible(f)) return;
      const st = Game.fieldState(f);
      add(p, f, st === 'ready' ? 'harvest' : st === 'growing' ? 'water' : 'farm', f.gx + 0.5, f.gy + 0.6, { strawHat: true, cropCol: f.crop ? '#f1c40f' : null });
    });
    // 4) every workplace
    for (const b of Game.s.buildings) {
      if (b.cons !== undefined || !visible(b)) continue;
      const d = BUILDINGS[b.type];
      if (d.cat === 'house' || d.cat === 'road' || d.cat === 'decor' || b.type === 'field') continue;
      const staff = take(Life.workers.get(b.id) || []);
      if (b.type === 'school' || b.type === 'university') {
        const st = b.type === 'school' ? 'school' : 'university';
        const pupils = day ? take(L('st:' + st, x => Life.isStudent(x) === st)).slice(0, 8) : [];
        pupils.forEach((p, i) => add(p, b, i % 3 === 0 ? 'chat' : 'play', b.gx + d.w / 2 + (i % 2 ? 0.4 : -0.4), b.gy + d.h + 0.6, { r: 0.5 + (i % 3) * 0.25, bag: true }));
        if (staff[0] && working) add(staff[0], b, 'wave', b.gx + d.w * 0.3, b.gy + d.h + 0.3, { vest: '#6c5ce7' });
        if (staff[1] && working) add(staff[1], b, 'chat', b.gx + d.w * 0.75, b.gy + d.h + 0.25, { vest: '#6c5ce7' });
        continue;
      }
      if (b.type === 'townhall') {
        if (working) staff.slice(0, 2).forEach((p, i) => add(p, b, i ? 'chat' : 'stand', b.gx + d.w * (0.35 + i * 0.35), b.gy + d.h + 0.2, { vest: '#34495e' }));
        // job seekers queue at the Town Hall
        if (day) take(L('seekers', x => !x.job && Life.ageM(x) >= 216 && Life.age(x) < LIFE.RETIRE && !Life.isStudent(x))).slice(0, 5)
          .forEach((p, i) => add(p, b, 'queue', b.gx + d.w + 0.35, b.gy + 0.4 + i * 0.5));
        continue;
      }
      if (!working && part !== 'evening') continue;
      if (part === 'evening' && !d.biz) continue;          // shops stay open in the evening
      if (!staff.length) continue;
      if (b.type === 'farmplot') {
        const cyc = ((m % 3) + (Date.now() - Game.s.life.lastReal) / LIFE.MONTH_MS) / 3;
        const kind = cyc < 0.3 ? 'farm' : cyc < 0.85 ? 'water' : 'harvest';
        const own = Life.get(b.owner);
        const crew = ok(own) ? [own, ...staff.filter(x => x !== own)] : staff;
        crew.slice(0, 4).forEach((p, i) => add(p, b, kind, b.gx + 0.4 + (i % 2) * 1.0, b.gy + 0.5 + Math.floor(i / 2) * 0.9, { strawHat: true }));
        continue;
      }
      if (b.type === 'mine') { staff.slice(0, 4).forEach((p, i) => add(p, b, i === 3 ? 'carry' : 'pick', b.gx + 0.7 + i * 0.6, b.gy + d.h + 0.1, { helmet: true, helmetCol: '#e67e22', span: 0.6 })); continue; }
      if (b.type === 'hospital') { staff.slice(0, 3).forEach((p, i) => add(p, b, i === 2 ? 'chat' : 'stand', b.gx + d.w * (0.3 + i * 0.25), b.gy + d.h + 0.2, { vest: '#ffffff' })); continue; }
      if (b.type === 'police') { staff.slice(0, 2).forEach((p, i) => add(p, b, i ? 'wave' : 'stand', b.gx + d.w * (0.4 + i * 0.3), b.gy + d.h + 0.2, { vest: '#2d4f80', cap: '#1d3557' })); continue; }
      if (b.type === 'firehouse') { staff.slice(0, 3).forEach((p, i) => add(p, b, i === 2 ? 'water' : 'stand', b.gx + d.w * (0.3 + i * 0.25), b.gy + d.h + 0.2, { vest: '#c0392b', helmet: true, helmetCol: '#c0392b' })); continue; }
      if (d.animal || d.cat === 'farm') { staff.slice(0, 2).forEach((p, i) => add(p, b, i ? 'carry' : 'ranch', b.gx + 1.6 + i * 0.6, b.gy + 0.9 + i * 0.8, { strawHat: true, span: 0.5 })); continue; }
      if (d.cat === 'factory' || b.type === 'barn' || b.type === 'orders') {
        add(staff[0], b, 'carry', b.gx + d.w * 0.5, b.gy + d.h + 0.2, { span: 1.1, vest: '#2e86de' });
        if (staff[1]) add(staff[1], b, 'hammer', b.gx + d.w * 0.85, b.gy + d.h + 0.15, { vest: '#2e86de' });
        if (staff[2]) add(staff[2], b, 'carry', b.gx + d.w + 0.2, b.gy + d.h * 0.5, { span: 0.8, vest: '#2e86de' });
        if (staff[3]) add(staff[3], b, 'stand', b.gx + d.w * 0.2, b.gy + d.h + 0.2, { vest: '#2e86de' });
        continue;
      }
      if (d.biz || d.cat === 'business') {
        add(staff[0], b, 'sell', b.gx + d.w * 0.35, b.gy + d.h + 0.18, { vest: '#ffffff', counter: true });
        if (staff[1]) add(staff[1], b, 'sweep', b.gx + d.w * 0.75, b.gy + d.h + 0.16, { vest: '#ffffff' });
        if (staff[2]) add(staff[2], b, 'carry', b.gx + d.w * 0.5, b.gy + d.h + 0.35, { span: 0.6 });
        // customers
        take(L('free16', x => !x.job && Life.age(x) >= 16).filter(x => this.hash(x.id + m) < 0.1)).slice(0, 2)
          .forEach((p, i) => add(p, b, 'chat', b.gx + d.w * 0.35 + 0.5 + i * 0.4, b.gy + d.h + 0.45));
        continue;
      }
      staff.slice(0, 2).forEach((p, i) => add(p, b, i ? 'chat' : 'stand', b.gx + d.w * (0.4 + i * 0.3), b.gy + d.h + 0.2));
    }
    // 5) the informal economy: family farmers, vendors, tea stalls, tailors
    const plots = this.plots();
    for (const p of Life.living) {
      if (list.length >= MAX) break;
      if (p.job !== 'self' || !ok(p)) continue;
      const home = p.home ? Life.bmap.get(p.home) : null;
      if (p.self === 'farmer') {
        if (!working) continue;
        const fam = Land.famIds(p);
        const t = plots.farm.find(q => fam.has(q.o));
        if (!t || !inV(t.x + 0.5, t.y + 0.5)) continue;
        const cyc = ((m % 4) + (Date.now() - Game.s.life.lastReal) / LIFE.MONTH_MS) / 4;
        add(p, null, cyc < 0.25 ? 'farm' : cyc < 0.8 ? 'water' : 'harvest', t.x + 0.5, t.y + 0.6, { strawHat: true, cropCol: '#7bc043' });
        continue;
      }
      if (p.self === 'rickshaw' || p.self === 'builder') continue;
      if (!home || (!working && part !== 'evening')) continue;
      if (p.self === 'tailor') {
        const d = BUILDINGS[home.type];
        if (inV(home.gx + 1, home.gy + d.h)) add(p, home, 'sew', home.gx + 0.45, home.gy + d.h - 0.25, { prop: 'machine' });
        continue;
      }
      const spot = this.roadSpot(p, home);
      if (!spot || !inV(spot[0] + 0.5, spot[1] + 0.5)) continue;
      const kind = p.self === 'tea' ? 'tea' : 'vend';
      const sx = spot[0] + 0.25 + this.hash(p.id) * 0.5, sy = spot[1] + 0.2;
      if (add(p, null, kind, sx, sy, { prop: kind === 'tea' ? 'stall' : 'cart', pcol: ['#e74c3c', '#2e86de', '#27ae60', '#f39c12'][p.id % 4] })) {
        // a customer or two
        take(Life.living.filter(x => !x.job && Life.age(x) >= 14 && this.hash(x.id * 3 + m + p.id) < 0.06)).slice(0, kind === 'tea' ? 2 : 1)
          .forEach((c, i) => add(c, null, kind === 'tea' ? 'sit' : 'chat', sx + 0.45 + i * 0.35, sy + 0.25));
      }
    }
    // 6) at home: house work, children playing, the elderly resting; evenings in the yard
    for (const b of Game.s.buildings) {
      if (list.length >= MAX) break;
      const d = BUILDINGS[b.type];
      if (d.cat !== 'house' || b.cons !== undefined || !visible(b)) continue;
      const res = take(Life.residentsOf(b)).filter(p => {
        if (part === 'evening') return true;
        const st = Life.isStudent(p);
        if (p.job || (st && Life.has(st === 'school' ? 'school' : 'university'))) return false;
        return true;
      });
      const slots = Math.min(res.length, d.w >= 2 ? 4 : 2);
      const yardY = b.gy + d.h - 0.22;
      let n = 0;
      for (const p of res) {
        if (n >= slots) break;
        const age = Life.age(p), h = this.hash(p.id + (part === 'evening' ? 99 : 0));
        const x = b.gx + 0.3 + (n % 3) * 0.6;
        let kind;
        if (age < 13) kind = 'play';
        else if (age >= LIFE.RETIRE) kind = h < 0.45 ? 'sit' : h < 0.7 ? 'read' : h < 0.85 ? 'garden' : 'chat';
        else if (part === 'evening') kind = h < 0.4 ? 'sit' : h < 0.7 ? 'chat' : 'cook';
        else kind = ['cook', 'laundry', 'sweep', 'garden', 'cook', 'chat'][Math.floor(h * 6)];
        const extra = { r: 0.35 };
        if (kind === 'cook') extra.prop = 'stove';
        if (kind === 'laundry') extra.prop = 'line';
        if (add(p, b, kind, kind === 'play' ? b.gx + d.w / 2 : x, kind === 'play' ? yardY + 0.05 : yardY, extra)) n++;
      }
    }
    // 7) parks & squares: the elderly and children who have time
    if (day) for (const b of Game.s.buildings) {
      if (list.length >= MAX) break;
      if (!['playground', 'fountain', 'gazebo', 'pond', 'bench', 'statue'].includes(b.type) || !visible(b)) continue;
      const d = BUILDINGS[b.type];
      const who = take(Life.living.filter(x => (Life.age(x) >= LIFE.RETIRE || (Life.age(x) >= 4 && Life.age(x) < 13 && !Life.isStudent(x))) && this.hash(x.id * 5 + b.id) < 0.25)).slice(0, b.type === 'playground' ? 4 : 2);
      who.forEach((p, i) => add(p, b, Life.age(p) < 13 ? 'play' : i % 2 ? 'chat' : 'sit', b.gx + d.w / 2 + (i % 2 ? 0.5 : -0.4), b.gy + d.h + 0.1, { r: 0.45 }));
    }
  },
  pickNight(list, add, visible) {
    // night: police on patrol, a tea stall open late
    for (const b of Game.s.buildings) {
      if (b.type !== 'police' || !visible(b)) continue;
      const s = (Life.workers.get(b.id) || [])[0];
      const d = BUILDINGS[b.type];
      if (s) add(s, b, 'stand', b.gx + d.w * 0.5, b.gy + d.h + 0.2, { vest: '#2d4f80', cap: '#1d3557' });
    }
  },

  /* ---------- rickshaws on the roads ---------- */
  updateRicks(dt) {
    if (!Life.ready) return;
    Commute.ensure();
    const part = Life.dayPart();
    const pullers = Life.living.filter(p => p.job === 'self' && p.self === 'rickshaw');
    const want = part === 'night' ? 0 : Math.min(pullers.length, part === 'day' ? 14 : 9);
    this.ricks = this.ricks.filter(r => Life.alive(Life.get(r.pid)) && !r.gone);
    if (this.ricks.length < want && Math.random() < dt * 2) {
      const have = new Set(this.ricks.map(r => r.pid));
      const p = pullers.find(x => !have.has(x.id) && !Commute.agents.some(a => a.pid === x.id));
      const roads = Game.s.buildings.filter(b => b.type === 'road');
      if (p && roads.length) {
        const home = p.home ? Life.bmap.get(p.home) : null;
        const r0 = home ? roads.slice().sort((a, b) => Math.hypot(a.gx - home.gx, a.gy - home.gy) - Math.hypot(b.gx - home.gx, b.gy - home.gy))[Math.floor(Math.random() * 3)] || roads[0] : roads[Math.floor(Math.random() * roads.length)];
        this.ricks.push({ pid: p.id, x: r0.gx + 0.5, y: r0.gy + 0.5, tx: r0.gx, ty: r0.gy, dir: [1, 0], speed: 0.8 + Math.random() * 0.3, col: ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db', '#9b59b6', '#ff6fae'][p.id % 6], pax: Math.random() < 0.6, paxLook: [R.int(0, 4), R.int(0, 4), R.int(0, 7)], ttl: 25 + Math.random() * 30, ph: Math.random() * 6, look: p.look });
      }
    }
    const road = Commute.road;
    const isRoad = (x, y) => x >= 0 && y >= 0 && x < MAP && y < MAP && road[y * MAP + x];
    for (const r of this.ricks) {
      r.ttl -= dt;
      if (this.ricks.length > want + 2 && r.ttl > 2) r.ttl = 2;
      const cx = r.tx + 0.5, cy = r.ty + 0.5;
      const dx = cx - r.x, dy = cy - r.y, d = Math.hypot(dx, dy);
      if (d < 0.03) {
        if (r.ttl <= 0) { r.gone = true; continue; }
        const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => isRoad(r.tx + a, r.ty + b));
        let nx = opts.filter(([a, b]) => !(a === -r.dir[0] && b === -r.dir[1]));
        if (!nx.length) nx = opts;
        if (!nx.length) { r.gone = true; continue; }
        const straight = nx.find(([a, b]) => a === r.dir[0] && b === r.dir[1]);
        const pick = straight && Math.random() < 0.7 ? straight : nx[Math.floor(Math.random() * nx.length)];
        r.dir = pick; r.tx += pick[0]; r.ty += pick[1];
        continue;
      }
      const step = Math.min(d, r.speed * dt);
      r.x += dx / d * step; r.y += dy / d * step;
    }
  },
  rickPos(r) { const off = 0.2; return [r.x + r.dir[1] * off, r.y - r.dir[0] * off]; },
  drawRick(ctx, r) {
    const [gx, gy] = this.rickPos(r);
    const w = Render.tileToWorld(gx, gy);
    const sx = (r.dir[0] - r.dir[1]);          // screen x direction of travel
    const flip = sx < 0 ? -1 : 1;
    const t = Render.t * 6 + r.ph;
    ctx.save(); ctx.translate(w[0], w[1]); ctx.scale(flip, 1);
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, 1, 10, 3.2, 0, 0, 7); ctx.fill();
    // wheels
    ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1.1;
    for (const [x, rr] of [[-5.5, 3], [6.5, 2.6]]) { ctx.beginPath(); ctx.arc(x, -rr, rr, 0, 7); ctx.stroke(); ctx.save(); ctx.translate(x, -rr); ctx.rotate(t); ctx.beginPath(); ctx.moveTo(-rr, 0); ctx.lineTo(rr, 0); ctx.moveTo(0, -rr); ctx.lineTo(0, rr); ctx.stroke(); ctx.restore(); }
    // frame & passenger seat
    ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5.5, -3); ctx.lineTo(6.5, -3); ctx.lineTo(5, -9); ctx.stroke();
    ctx.fillStyle = r.col; ctx.fillRect(-9, -9, 7.5, 4.6);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-9, -9, 7.5, 1);
    // colourful hood
    ctx.fillStyle = '#1d3557'; ctx.beginPath(); ctx.moveTo(-9.5, -9); ctx.quadraticCurveTo(-9.5, -19, -3.5, -18); ctx.lineTo(-2, -9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = r.col; ctx.fillRect(-9.2, -13, 6.5, 1.3);
    ctx.fillStyle = '#ffd23f'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-8 + k * 2.2, -16 + k * 0.4, 0.7, 0, 7); ctx.fill(); }
    ctx.restore();
    if (r.pax) Workers.drawPerson(ctx, w[0] - 5 * flip, w[1] - 4.5, { look: r.paxLook, pose: 'sit', t: 0, flip: flip < 0, scale: 0.8 });
    // the puller pedals at the front
    Workers.drawPerson(ctx, w[0] + 4 * flip, w[1] - 5, { look: r.look, pose: 'walk', t, flip: flip < 0, scale: 0.85 });
  },

  /* ---------- privately owned land: tint, fences, crops, signs ---------- */
  plots() {
    const sig = `${Land.ver}|${Game.s.buildings.length}|${Game.s.obstacles.length}|${Life.month()}|${Object.keys(Game.s.lease || {}).length}`;
    if (this.plotCache && this.plotSig === sig) return this.plotCache;
    Game.rebuildGrid();
    const a = Land.arr(), sale = Land.sale();
    const vac = [], farm = [], signs = new Map();
    const farmers = new Set();
    for (const p of Life.living) if (p.job === 'self' && p.self === 'farmer') for (const id of Land.famIds(p)) farmers.add(id);
    for (let i = 0; i < a.length; i++) {
      const o = a[i];
      if (!o || Game.grid[i]) continue;
      const x = i % MAP, y = Math.floor(i / MAP);
      const t = { x, y, o, sale: !!sale[i] };
      vac.push(t);
      if (farmers.has(o) && !sale[i]) farm.push(t);
      const s = signs.get(o);
      if (!s || x + y < s.x + s.y) signs.set(o, t);
    }
    // unused state land farmed by landless families (khas land)
    const lease = Game.s.lease || {};
    for (const k in lease) { const i = +k; if (Game.grid[i]) continue; farm.push({ x: i % MAP, y: Math.floor(i / MAP), o: lease[k], lease: true }); }
    this.plotCache = { vac, farm, signs: [...signs.values()] };
    this.plotSig = sig;
    return this.plotCache;
  },
  ownerCol(id) { const p = Life.get(id); return p ? LOOK.shirt[p.look[2] % 8] : '#ff8c42'; },
  drawPlots(ctx, view) {
    if (!Life.ready) return;
    const P = (x, y) => Render.tileToWorld(x, y);
    const { vac } = this.plots();
    const own = (x, y) => Land.owner(x, y);
    for (const t of vac) {
      const c = P(t.x + 0.5, t.y + 0.5);
      if (!Render.inView(c[0], c[1], view)) continue;
      const col = this.ownerCol(t.o);
      ctx.globalAlpha = t.sale ? 0.12 : 0.2;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(...P(t.x, t.y)); ctx.lineTo(...P(t.x + 1, t.y)); ctx.lineTo(...P(t.x + 1, t.y + 1)); ctx.lineTo(...P(t.x, t.y + 1)); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      // boundary where the neighbouring tile has another owner
      ctx.strokeStyle = t.sale ? 'rgba(255,255,255,.7)' : 'rgba(120,80,40,.75)'; ctx.lineWidth = 1.1;
      ctx.setLineDash(t.sale ? [3, 3] : []);
      const e = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(...P(x0, y0)); ctx.lineTo(...P(x1, y1)); ctx.stroke(); };
      if (own(t.x, t.y - 1) !== t.o) e(t.x, t.y, t.x + 1, t.y);
      if (own(t.x + 1, t.y) !== t.o) e(t.x + 1, t.y, t.x + 1, t.y + 1);
      if (own(t.x, t.y + 1) !== t.o) e(t.x, t.y + 1, t.x + 1, t.y + 1);
      if (own(t.x - 1, t.y) !== t.o) e(t.x, t.y, t.x, t.y + 1);
      ctx.setLineDash([]);
    }
  },
  addPlotDrawables(list, view) {
    if (!Life.ready || Render.cam.zoom < 0.6) return;
    const { farm, signs } = this.plots();
    const m = Life.month();
    const cyc = ((m % 4) + (Date.now() - Game.s.life.lastReal) / LIFE.MONTH_MS) / 4;
    for (const t of farm) {
      const c = Render.tileToWorld(t.x + 0.5, t.y + 0.5);
      if (!Render.inView(c[0], c[1], view)) continue;
      list.push({ k: t.x + t.y + 0.4, st: 1, fn: ctx => this.drawCrops(ctx, t, cyc) });
    }
    for (const s of signs) {
      const c = Render.tileToWorld(s.x + 0.5, s.y + 0.5);
      if (!Render.inView(c[0], c[1], view)) continue;
      list.push({ k: s.x + s.y + 0.6, st: 1, fn: ctx => this.drawSign(ctx, s) });
    }
    // pegs on land that was just bought
    for (const e of Land.events()) {
      if (m - e.m > 2) continue;
      for (const [x, y] of [[e.x, e.y], [e.x + e.w, e.y], [e.x, e.y + e.h], [e.x + e.w, e.y + e.h]]) {
        const c = Render.tileToWorld(x, y);
        if (!Render.inView(c[0], c[1], view)) continue;
        list.push({ k: x + y - 0.2, fn: ctx => { ctx.strokeStyle = '#7a4e2d'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(c[0], c[1] - 9); ctx.stroke(); ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.moveTo(c[0], c[1] - 9); ctx.lineTo(c[0] + 5, c[1] - 7.5); ctx.lineTo(c[0], c[1] - 6); ctx.fill(); } });
      }
    }
  },
  drawCrops(ctx, t, cyc) {
    const P = (x, y) => Render.tileToWorld(x, y);
    // ploughed rows
    ctx.fillStyle = 'rgba(138,90,46,.55)';
    ctx.beginPath(); ctx.moveTo(...P(t.x + 0.08, t.y + 0.08)); ctx.lineTo(...P(t.x + 0.92, t.y + 0.08)); ctx.lineTo(...P(t.x + 0.92, t.y + 0.92)); ctx.lineTo(...P(t.x + 0.08, t.y + 0.92)); ctx.closePath(); ctx.fill();
    if (cyc < 0.12) return;
    const g = Math.min(1, (cyc - 0.12) / 0.6);
    const ripe = cyc > 0.8;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const w = P(t.x + 0.2 + i * 0.3, t.y + 0.2 + j * 0.3);
      const h = 2 + g * 6;
      ctx.strokeStyle = ripe ? '#c9a227' : '#4caf50'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0] - 1.5, w[1] - h); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0] + 1.5, w[1] - h); ctx.moveTo(w[0], w[1]); ctx.lineTo(w[0], w[1] - h - 1); ctx.stroke();
      if (ripe) { ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.arc(w[0], w[1] - h - 1.5, 1.3, 0, 7); ctx.fill(); }
    }
  },
  drawSign(ctx, s) {
    const c = Render.tileToWorld(s.x + 0.35, s.y + 0.55);
    const p = Life.get(s.o);
    ctx.fillStyle = '#7a4e2d'; ctx.fillRect(c[0] - 0.8, c[1] - 14, 1.6, 14);
    ctx.fillStyle = s.sale ? '#fff3c4' : '#f6e2b3'; ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = 0.8;
    ctx.fillRect(c[0] - 7, c[1] - 20, 14, 8); ctx.strokeRect(c[0] - 7, c[1] - 20, 14, 8);
    ctx.fillStyle = s.sale ? '#c0392b' : this.ownerCol(s.o); ctx.fillRect(c[0] - 5.5, c[1] - 17.5, 11, 3);
    const z = Render.cam.zoom;
    if (z > 1.0 && p) {
      ctx.save(); ctx.translate(c[0], c[1] - 23); ctx.scale(1 / z, 1 / z);
      ctx.font = '600 10px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const txt = s.sale ? `For sale · ${p.ln}` : `${p.ln} land`;
      const tw = ctx.measureText(txt).width + 10;
      Render.roundRect(ctx, -tw / 2, -8, tw, 15, 6, 'rgba(255,250,240,.92)', 'rgba(150,110,60,.6)');
      ctx.fillStyle = s.sale ? '#b03a2e' : '#5a3b22'; ctx.fillText(txt, 0, 0);
      ctx.restore();
    }
  },

  /* ---------- props drawn with the person ---------- */
  drawProp(ctx, w, wx, wy) {
    const t = Render.t;
    switch (w.prop) {
      case 'stove': {   // clay stove with a pot
        const x = wx + 6, y = wy;
        ctx.fillStyle = '#a0522d'; ctx.beginPath(); ctx.ellipse(x, y - 1.5, 4.2, 2.4, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#7a3e1d'; ctx.fillRect(x - 4.2, y - 4, 8.4, 2.6);
        ctx.fillStyle = `rgba(255,${140 + Math.sin(t * 9) * 40 | 0},40,.9)`; ctx.beginPath(); ctx.arc(x, y - 2.4, 1.4, 0, 7); ctx.fill();
        ctx.fillStyle = '#5d6d7e'; ctx.beginPath(); ctx.ellipse(x, y - 5.5, 3.4, 1.6, 0, 0, 7); ctx.fill(); ctx.fillRect(x - 3.4, y - 7.5, 6.8, 2);
        if (Math.random() < 0.05) Render.smoke(x, y - 9);
        break;
      }
      case 'line': {    // clothes line with washing
        const x = wx - 4, y = wy - 18;
        ctx.strokeStyle = '#7a4e2d'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 6, wy); ctx.lineTo(x - 6, y); ctx.moveTo(x + 14, wy - 2); ctx.lineTo(x + 14, y - 2); ctx.stroke();
        ctx.strokeStyle = '#ddd'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(x - 6, y + 1); ctx.quadraticCurveTo(x + 4, y + 3, x + 14, y - 1); ctx.stroke();
        const cols = ['#e74c3c', '#3498db', '#f1c40f', '#ff6fae', '#2ecc71'];
        for (let k = 0; k < 4; k++) { const sw = Math.sin(t * 2 + k) * 0.6; ctx.fillStyle = cols[(w.pid + k) % 5]; ctx.fillRect(x - 3 + k * 4 + sw, y + 1.6, 3, 4.5); }
        break;
      }
      case 'machine': {
        const x = wx + 6, y = wy;
        ctx.fillStyle = '#8a5a32'; ctx.fillRect(x - 3.5, y - 6, 7, 1.4); ctx.fillRect(x - 3, y - 4.6, 1, 4.6); ctx.fillRect(x + 2, y - 4.6, 1, 4.6);
        ctx.fillStyle = '#2b2b2b'; ctx.fillRect(x - 2.6, y - 9.5, 5.2, 3.5); ctx.fillRect(x + 1.4, y - 11, 1.4, 2);
        ctx.fillStyle = w.pcol || '#e84393'; ctx.fillRect(x - 3.2, y - 6.8, 3, 0.9);
        break;
      }
      case 'cart': {    // vegetable / fruit cart with a striped umbrella
        const x = wx + 7, y = wy + 1;
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 8, 2.6, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x - 4, y - 2, 2, 0, 7); ctx.arc(x + 4, y - 2, 2, 0, 7); ctx.stroke();
        ctx.fillStyle = '#b07a43'; ctx.fillRect(x - 7, y - 7, 14, 4.5); ctx.fillStyle = '#8a5a32'; ctx.fillRect(x - 7, y - 3.2, 14, 1);
        const f = ['#e74c3c', '#f39c12', '#27ae60', '#f1c40f'];
        for (let k = 0; k < 6; k++) { ctx.fillStyle = f[(k + w.pid) % 4]; ctx.beginPath(); ctx.arc(x - 5.5 + k * 2.2, y - 7.8, 1.3, 0, 7); ctx.fill(); }
        ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y - 20); ctx.stroke();
        for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#fff' : (w.pcol || '#e74c3c'); ctx.beginPath(); ctx.moveTo(x, y - 21); ctx.lineTo(x - 9 + k * 3, y - 16); ctx.lineTo(x - 6 + k * 3, y - 16); ctx.closePath(); ctx.fill(); }
        break;
      }
      case 'stall': {   // tea stall: counter, tin roof, kettle on a stove
        const x = wx + 7, y = wy + 1;
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 2.8, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#9c6b3c'; ctx.fillRect(x - 8, y - 7, 16, 7); ctx.fillStyle = '#7a4e2d'; ctx.fillRect(x - 8, y - 7.8, 16, 1.2);
        ctx.strokeStyle = '#6b4226'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 7.5, y - 7); ctx.lineTo(x - 7.5, y - 19); ctx.moveTo(x + 7.5, y - 7); ctx.lineTo(x + 7.5, y - 19); ctx.stroke();
        ctx.fillStyle = '#95a5a6'; ctx.beginPath(); ctx.moveTo(x - 10, y - 18); ctx.lineTo(x + 10, y - 20); ctx.lineTo(x + 10, y - 17.5); ctx.lineTo(x - 10, y - 15.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.fillRect(x - 6, y - 16, 12, 2.4);
        ctx.fillStyle = '#bdc3c7'; ctx.beginPath(); ctx.ellipse(x + 3, y - 9.5, 2.4, 1.8, 0, 0, 7); ctx.fill(); ctx.fillRect(x + 4.6, y - 10.5, 2, 0.8);
        ctx.fillStyle = '#fff'; for (let k = 0; k < 3; k++) ctx.fillRect(x - 6 + k * 2, y - 9.4, 1.2, 1.6);
        if (Math.random() < 0.06) Render.smoke(x + 3, y - 12);
        break;
      }
    }
  },

  /* ---------- thoughts ---------- */
  thought(p) {
    const wi = Life.wish(p);
    return { i: wi.i, t: wi.t.length > 34 ? wi.t.slice(0, 33) + '…' : wi.t };
  },
  updateBubbles(dt) {
    const now = performance.now();
    this.bubbles = this.bubbles.filter(b => now - b.t0 < 3800);
    if (Render.cam.zoom < 0.85 || now - this.lastBubble < 2600) return;
    this.lastBubble = now;
    const cands = Workers.list.filter(w => !w.kid && !this.bubbles.some(b => b.pid === w.pid));
    if (!cands.length) return;
    const w = cands[Math.floor(Math.random() * cands.length)];
    const p = Life.get(w.pid);
    if (!p) return;
    this.bubbles.push({ pid: w.pid, w, t0: now, th: this.thought(p) });
  },
  drawBubble(ctx, b) {
    const [gx, gy] = Workers.pos(b.w);
    const c = Render.tileToWorld(gx, gy);
    const z = Render.cam.zoom;
    const age = (performance.now() - b.t0) / 1000;
    const a = Math.min(1, age * 4, (3.8 - age) * 3);
    ctx.save(); ctx.globalAlpha = Math.max(0, a);
    ctx.translate(c[0], c[1] - 24); ctx.scale(1 / z, 1 / z);
    ctx.font = '600 11px Fredoka, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const txt = b.th.t, tw = ctx.measureText(txt).width;
    const W = tw + 30, H = 20, x = -W / 2, y = -H - 12;
    ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.strokeStyle = 'rgba(80,80,110,.35)'; ctx.lineWidth = 1;
    Render.roundRect(ctx, x, y, W, H, 10, 'rgba(255,255,255,.96)', 'rgba(80,80,110,.35)');
    ctx.beginPath(); ctx.arc(-3, -9, 3, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(-1, -3.5, 1.8, 0, 7); ctx.fill();
    const img = Sprites.emoji(b.th.i, 28);
    ctx.drawImage(img, x + 5, y + 3, 14, 14);
    ctx.fillStyle = '#3d3a55'; ctx.fillText(txt, x + 22, y + H / 2 + 0.5);
    ctx.restore();
  },
};

/* ================= auto farming of the state fields ================= */
const Farm = {
  last: 0,
  tick() {
    const t = Date.now();
    if (t - this.last < 900 || !Life.ready) return;
    this.last = t;
    const fields = Game.s.buildings.filter(b => b.type === 'field' && b.cons === undefined).sort((a, c) => a.id - c.id);
    const farmers = (Life.workers.get('farm') || []).length;
    const worked = fields.slice(0, farmers * 2);
    const night = Life.dayPart() === 'night';
    const crops = Object.keys(CROPS).filter(c => CROPS[c].level <= Game.s.level);
    for (const f of worked) {
      const st = Game.fieldState(f);
      if (st === 'empty' && !night) {
        const c = crops[(f.id + Life.month()) % crops.length];
        f.crop = c; f.planted = t; f.end = t + Math.max(45, CROPS[c].time * 0.6) * 1000;
      } else if (st === 'ready' && !night) {
        if (!f.harvestAt) f.harvestAt = t + 5000;
        else if (t >= f.harvestAt) {
          const v = ITEMS[f.crop] ? ITEMS[f.crop].price * CROP_YIELD * 4 : 8;
          f.crop = null; f.end = 0; delete f.harvestAt;
          if (Render.cam.zoom > 0.7) { Render.floatText(f.gx + 0.5, f.gy + 0.5, `🌾 ${tkS(v)}`, '#fff6b0'); Render.burst(f.gx + 0.5, f.gy + 0.5, 'spark', 5); }
        }
      }
    }
  },
};

/* ================= wiring ================= */
(function wire() {
  Workers.pick = function () { Scene.pick(); };
  Commute.target = function () {
    const base = { morning: 6, day: 2, evening: 6, night: 1 }[Life.dayPart()];
    return Math.min(base, Math.ceil(Life.livingCount * 0.12));
  };
  const basePos = Workers.pos;
  Workers.pos = function (w) {
    const t = Render.t + w.ph;
    if (w.kind === 'queue' || w.kind === 'sit' || w.kind === 'read' || w.kind === 'sew' || w.kind === 'vend' || w.kind === 'tea' || w.kind === 'cook' || w.kind === 'laundry') return [w.gx, w.gy];
    if (w.kind === 'chat') return [w.gx + Math.sin(t * 0.3) * 0.04, w.gy];
    if (w.kind === 'garden') return [w.gx + Math.sin(t * 0.2) * 0.2, w.gy];
    if (w.kind === 'survey') return [w.gx + Math.sin(t * 0.15) * 0.5, w.gy];
    return basePos.call(this, w);
  };
  Workers.draw = function (ctx, w) {
    const [gx, gy] = this.pos(w);
    const p = Render.tileToWorld(gx, gy);
    const pose = { farm: 'hoe', water: 'water', harvest: 'harvest', pick: 'pick', hammer: 'hammer', build: 'hammer', carry: 'carry', sweep: 'sweep', ranch: 'bucket', wave: 'wave', play: 'walk', stand: 'stand',
      sit: 'sit', read: 'read', sew: 'sew', chat: 'talk', cook: 'stir', laundry: 'hang', garden: 'water', vend: 'sell', tea: 'stir', survey: 'survey', queue: 'stand' }[w.kind] || 'stand';
    const moving = w.kind === 'play' || w.kind === 'carry' || w.kind === 'survey';
    const dx = w.kind === 'carry' ? Math.cos((Render.t + w.ph) * 0.45) : w.kind === 'play' ? -Math.sin((Render.t + w.ph) * 0.9) : w.kind === 'survey' ? Math.cos((Render.t + w.ph) * 0.15) : 1;
    if (w.prop && (w.prop === 'cart' || w.prop === 'stall')) Scene.drawProp(ctx, w, p[0], p[1]);
    this.drawPerson(ctx, p[0], p[1], Object.assign({}, w, { pose: moving && w.kind === 'survey' ? 'survey' : pose, t: moving ? Render.t * 8 + w.ph : Render.t * 3 + w.ph, flip: dx < 0, alpha: Math.min(1, w.age / 0.6) }));
    if (w.prop && w.prop !== 'cart' && w.prop !== 'stall') Scene.drawProp(ctx, w, p[0], p[1]);
    if (w.kind === 'build' && Math.random() < 0.04) Render.particles.push({ x: p[0] + 5, y: p[1] - 12, vx: (Math.random() - 0.5) * 30, vy: -20, g: 80, life: 0, max: 0.4, c: '#ffd23f', s: 1.2, kind: 'spark' });
    if (w.kind === 'farm' && Math.random() < 0.03) Render.particles.push({ x: p[0] + 6, y: p[1], vx: (Math.random() - 0.5) * 20, vy: -12, g: 50, life: 0, max: 0.5, c: '#8a5a2e', s: 1.4, kind: 'dust' });
    if (Render.cam.zoom > 1.3) {
      const icon = { farm: '🌱', water: '💧', harvest: '🧺', pick: '⛏️', hammer: '🔧', build: '🔨', carry: '📦', sweep: '🧹', ranch: '🐄', wave: '👋', play: '⚽', stand: '💼', sit: '☕', read: '📰', sew: '🧵', chat: '💬', cook: '🍲', laundry: '👕', garden: '🌼', vend: '🛒', tea: '🍵', survey: '📐', queue: '📋' }[w.kind];
      if (icon && !['play', 'chat', 'sit', 'stand', 'wave'].includes(w.kind)) { const img = Sprites.emoji(icon, 24); ctx.globalAlpha = 0.9; ctx.drawImage(img, p[0] - 5, p[1] - 33, 10, 10); ctx.globalAlpha = 1; }
    }
  };
  // earnings: show the real monthly pay above someone at work
  Workers.update = function (dt) {
    if (!Life.ready) return;
    const now = performance.now();
    if (now - this.lastPick > 2500) { this.lastPick = now; this.pick(); }
    for (const w of this.list) w.age += dt;
    Scene.updateRicks(dt);
    Scene.updateBubbles(dt);
    if (now - this.lastPay > 4200 && this.list.length && Render.cam.zoom > 0.75) {
      this.lastPay = now;
      const ws = this.list.filter(w => { const p = Life.get(w.pid); return p && p.job && !['play', 'sit', 'read', 'chat', 'queue'].includes(w.kind); });
      const w = ws[Math.floor(Math.random() * ws.length)];
      if (w) {
        const p = Life.get(w.pid);
        const [gx, gy] = this.pos(w);
        Render.floatText(gx, gy - 0.6, `+${tkS(Life.wageFor(p) / 12)}/mo`, '#ffe066');
      }
    }
  };
  // payday on the 1st: salaries pop up above people at work
  Events.on('month', () => {
    if (Life.quiet || Render.cam.zoom < 0.75) return;
    const ws = Workers.list.filter(w => { const p = Life.get(w.pid); return p && p.pay && p.pay[0] === Life.month(); }).slice(0, 6);
    ws.forEach((w, i) => setTimeout(() => { const p = Life.get(w.pid); if (!p) return; const [gx, gy] = Workers.pos(w); Render.floatText(gx, gy - 0.5, `💵 ${tkS(p.pay[1])}`, '#b8ffb0'); }, i * 220));
  });
  const baseAdd = World.addDrawables;
  World.addDrawables = function (list, view) {
    baseAdd.call(this, list, view);
    Scene.addPlotDrawables(list, view);
    for (const r of Scene.ricks) {
      const [gx, gy] = Scene.rickPos(r);
      const c = Render.tileToWorld(gx, gy);
      if (!Render.inView(c[0], c[1], view)) continue;
      list.push({ k: gx + gy + 0.2, fn: ctx => Scene.drawRick(ctx, r) });
    }
    for (const b of Scene.bubbles) { const [gx, gy] = Workers.pos(b.w); list.push({ k: gx + gy + 50, fn: ctx => Scene.drawBubble(ctx, b) }); }
  };
  const baseFlat = Render.drawFlat;
  Render.drawFlat = function (ctx, view) { baseFlat.call(this, ctx, view); Scene.drawPlots(ctx, view); };
  const basePickC = Render.pickCitizen;
  Render.pickCitizen = function (sx, sy) {
    const best = basePickC.call(this, sx, sy);
    if (best) return best;
    let bd = Math.max(16, 18 * this.cam.zoom), who = null;
    for (const r of Scene.ricks) {
      const [gx, gy] = Scene.rickPos(r);
      const s = this.tileToScreen(gx, gy);
      const d = Math.hypot(sx - s[0], sy - (s[1] - 8 * this.cam.zoom));
      if (d < bd) { bd = d; who = r.pid; }
    }
    return who;
  };
  const baseGU = Game.update;
  Game.update = function () { baseGU.call(this); Farm.tick(); };
  // no more "tap to collect" bubbles: the town runs itself
  Render.bubbleStatus = function (b) {
    const d = BUILDINGS[b.type];
    if (b.cons !== undefined) {
      const tot = b.consM ? null : (d.build || 1) * 1000;
      return { icon: null, ring: tot ? 1 - (b.cons - Date.now()) / tot : null, dim: false };
    }
    if (d.cat === 'house' && b.forSale && !Life.residentsOf(b).length) return { icon: '🏷️', ring: null, dim: true };
    return { icon: null, ring: null, dim: false };
  };
  Render.drawExpansionSigns = function () {};
  // what people are doing & thinking, including the informal jobs and land plans
  const baseAct = Life.activity;
  Life.activity = function (p) {
    if (p.dead == null && p.job === 'self') {
      const part = this.dayPart();
      if (part === 'day' || (part === 'evening' && p.self !== 'builder' && p.self !== 'farmer')) {
        const k = { builder: ['🧱', 'Building at a construction site'], farmer: ['🌾', "Farming the family's land"], vendor: ['🛒', 'Selling fruit & vegetables from a cart'], rickshaw: ['🛺', 'Pulling a rickshaw around town'], tea: ['🍵', 'Serving tea at the roadside stall'], tailor: ['🧵', 'Sewing clothes at home'] }[p.self];
        if (k) return { i: k[0], t: k[1] };
      }
    }
    if (p.dead == null && !p.job && this.ageM(p) >= 216 && this.age(p) < LIFE.RETIRE && !this.isStudent(p) && this.dayPart() === 'day') return { i: '📋', t: 'Looking for a job at the Town Hall' };
    return baseAct.call(this, p);
  };
  const baseWish = Life.wish;
  Life.wish = function (p) {
    if (p.dead != null || this.age(p) < 18) return baseWish.call(this, p);
    if (p.plan) return { i: '🏗️', t: `Building a ${BUILDINGS[p.plan.type].name.toLowerCase()} on our land soon` };
    const pend = (this.L.permits || []).find(a => a.by === p.id && a.st === 'pending');
    if (pend) return { i: '📝', t: pend.kind === 'public' ? `Hopes the government builds a ${BUILDINGS[pend.type].name.toLowerCase()}` : `Waiting for the permit for ${pend.name}` };
    const hold = Land.holding(p);
    const home = p.home ? this.bmap.get(p.home) : null;
    const ownsHome = home && (home.owner === p.id || home.owner === p.spouse);
    if (hold.vacant >= 4 && !ownsHome && p.spouse) return { i: '🏡', t: `Saving ${tk(this.buildCost('cottage'))} to build on our land` };
    if (p.job === 'self' && this.age(p) < 50) return { i: '💼', t: 'Hopes to find a steady job' };
    if (p.spouse && !ownsHome && !hold.tiles) return { i: '🗺️', t: `Saving to buy a plot of land (${tk(this.landPrice() * 4)})` };
    return baseWish.call(this, p);
  };
})();
