/* MRB World — persistence.
   Local:  IndexedDB database "mrbworld" (stores: citizens, kv). Falls back to localStorage.
   Cloud:  Firebase Realtime Database over REST (optional, configured in Settings › Cloud). */
'use strict';

const DB = {
  idb: null,
  mode: 'none',     // 'idb' | 'local' | 'none'
  saving: false,

  open() {
    return new Promise(resolve => {
      if (!window.indexedDB) { this.mode = 'local'; return resolve(false); }
      let req;
      try { req = indexedDB.open('mrbworld', 1); } catch (e) { this.mode = 'local'; return resolve(false); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('citizens')) {
          const st = db.createObjectStore('citizens', { keyPath: 'id' });
          st.createIndex('ln', 'ln', { unique: false });
          st.createIndex('dead', 'dead', { unique: false });
        }
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'k' });
      };
      req.onsuccess = () => { this.idb = req.result; this.mode = 'idb'; resolve(true); };
      req.onerror = () => { this.mode = 'local'; resolve(false); };
      req.onblocked = () => { this.mode = 'local'; resolve(false); };
    });
  },

  tx(stores, mode = 'readonly') { return this.idb.transaction(stores, mode); },
  reqP(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },

  /** Load citizens, news & ledger for the current town. Returns true if anything was found. */
  async loadLife() {
    const town = Game.s.life && Game.s.life.townKey;
    if (this.mode === 'idb') {
      try {
        const t = this.tx(['citizens', 'kv']);
        const all = await this.reqP(t.objectStore('citizens').getAll());
        const meta = await this.reqP(t.objectStore('kv').get('lifeMeta'));
        if (!meta || meta.townKey !== town) return false;
        Life.people = new Map(all.map(p => [p.id, p]));
        const news = await this.reqP(this.tx('kv').objectStore('kv').get('news'));
        const ledger = await this.reqP(this.tx('kv').objectStore('kv').get('ledger'));
        Life.news = news ? news.v : [];
        Life.ledger = ledger ? ledger.v : [];
        return Life.people.size > 0;
      } catch (e) { console.error('idb load', e); }
    }
    try {
      const raw = localStorage.getItem('mrbworld.life');
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (d.townKey !== town) return false;
      Life.people = new Map(d.people.map(p => [p.id, p]));
      Life.news = d.news || []; Life.ledger = d.ledger || [];
      return true;
    } catch (e) { return false; }
  },

  /** Write changed citizens (or everyone when full=true). */
  async saveLife(full) {
    if (!Life.ready || this.saving) return;
    this.saving = true;
    const town = Game.s.life.townKey;
    try {
      if (this.mode === 'idb') {
        const ids = full ? [...Life.people.keys()] : [...Life.dirty];
        Life.dirty.clear();
        const t = this.tx(['citizens', 'kv'], 'readwrite');
        const st = t.objectStore('citizens');
        if (full) st.clear();
        for (const id of ids) { const p = Life.people.get(id); if (p) st.put(p); }
        const kv = t.objectStore('kv');
        kv.put({ k: 'lifeMeta', townKey: town, saved: Date.now(), count: Life.people.size });
        kv.put({ k: 'news', v: Life.news.slice(0, 400) });
        kv.put({ k: 'ledger', v: Life.ledger.slice(0, 600) });
        await new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
      } else {
        Life.dirty.clear();
        localStorage.setItem('mrbworld.life', JSON.stringify({ townKey: town, people: [...Life.people.values()], news: Life.news.slice(0, 200), ledger: Life.ledger.slice(0, 200) }));
      }
    } catch (e) { console.error('saveLife', e); } finally { this.saving = false; }
  },

  async wipe() {
    try { localStorage.removeItem('mrbworld.life'); } catch (e) { /* ignore */ }
    if (this.mode !== 'idb') return;
    const t = this.tx(['citizens', 'kv'], 'readwrite');
    t.objectStore('citizens').clear(); t.objectStore('kv').clear();
    await new Promise(res => { t.oncomplete = res; t.onerror = res; });
  },
};

/* ======================= Cloud (Firebase Realtime Database) ======================= */
const Cloud = {
  status: 'off', lastError: '', busy: false, lastFull: 0, lastState: 0, sentNews: 0,

  cfg() { return Game.s.cloud || (Game.s.cloud = { url: '', apiKey: '', townId: '', enabled: false }); },
  enabled() { const c = this.cfg(); return c.enabled && !!c.url && !!c.townId; },
  newTownId() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = 'town-'; for (let i = 0; i < 10; i++) s += a[Math.floor(Math.random() * a.length)]; return s; },
  normUrl(u) { u = (u || '').trim().replace(/\/+$/, ''); if (u && !/^https?:\/\//.test(u)) u = 'https://' + u; return u; },

  async token() {
    const c = this.cfg();
    if (!c.apiKey) return null;
    if (c.idToken && c.tokenExp > Date.now() + 60000) return c.idToken;
    let res;
    if (c.refreshToken) {
      res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(c.apiKey)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(c.refreshToken)}`,
      });
      if (res.ok) { const j = await res.json(); c.idToken = j.id_token; c.refreshToken = j.refresh_token; c.tokenExp = Date.now() + (+j.expires_in) * 1000; return c.idToken; }
    }
    res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(c.apiKey)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true }),
    });
    if (!res.ok) throw new Error('Sign-in failed (' + res.status + '). Is Anonymous sign-in enabled in Firebase Authentication?');
    const j = await res.json();
    c.idToken = j.idToken; c.refreshToken = j.refreshToken; c.tokenExp = Date.now() + (+j.expiresIn) * 1000;
    return c.idToken;
  },

  async req(path, method = 'GET', body) {
    const c = this.cfg();
    const tok = await this.token();
    const url = `${c.url}/${path}.json${tok ? '?auth=' + encodeURIComponent(tok) : ''}`;
    const res = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    if (!res.ok) {
      let msg = res.status + '';
      try { const j = await res.json(); if (j.error) msg += ' ' + j.error; } catch (e) { /* ignore */ }
      throw new Error('Database error ' + msg);
    }
    return res.json();
  },

  record(p) {
    const b = p.home ? Life.bmap.get(p.home) : null;
    return {
      name: Life.name(p), first: p.fn, last: p.ln, gender: p.g === 'm' ? 'male' : 'female',
      born: Life.dateStr(p.born), bornMonth: p.born, age: Life.age(p), alive: p.dead == null,
      died: p.dead != null ? Life.dateStr(p.dead) : null,
      father: p.father || null, mother: p.mother || null, spouse: p.spouse || null, children: p.kids.length ? p.kids : null,
      job: Life.jobTitle(p), education: EDU_NAMES[p.edu], account: p.acct,
      balance: Math.round(p.bal), earned: Math.round(p.earned), taxPaid: Math.round(p.tax), incomeLastYear: p.inc,
      home: b ? `${BUILDINGS[b.type].name} #${b.id}` : null,
      sim: { life: p.life, home: p.home, job: p.job, wantKids: p.wantKids, due: p.due, pregBy: p.pregBy || null, lastBirth: p.lastBirth, marryAge: p.marryAge, look: p.look, sy: p.sy, uy: p.uy, edu: p.edu, dead: p.dead, widow: p.widow, married: p.married, ev: p.ev.slice(-15) },
    };
  },
  coreState() {
    const s = Object.assign({}, Game.s);
    s.cloud = { url: s.cloud.url, townId: s.cloud.townId, enabled: true };
    return JSON.stringify(s);
  },
  meta() {
    const sm = Life.summary();
    return {
      town: Game.s.town || 'My Town', level: Game.s.level, date: Life.dateStr(Life.month()), month: Life.month(),
      population: sm.pop, men: sm.men, women: sm.women, children: sm.kids, seniors: sm.seniors, couples: sm.couples,
      employed: sm.employed, unemployed: sm.unemployed, homeless: sm.homeless, deceased: sm.dead,
      wealth: Math.round(sm.wealth), taxPerMin: Math.round(Life.taxPerMin()), happiness: Game.happiness(),
      townHall: Game.thInfo().name, stats: Game.s.life.stats, updatedAt: Date.now(),
    };
  },

  async sync(force) {
    if (!this.enabled() || this.busy || !Life.ready) return;
    if (!navigator.onLine) { this.status = 'offline'; return; }
    this.busy = true;
    const c = this.cfg(), root = `towns/${c.townId}`;
    try {
      const upd = {};
      upd[`${root}/meta`] = this.meta();
      const now = Date.now();
      const full = force || now - this.lastFull > 180000;
      const ids = full ? [...Life.people.keys()] : [...Life.cdirty];
      Life.cdirty.clear();
      for (const id of ids) { const p = Life.people.get(id); if (p) upd[`${root}/citizens/${id}`] = this.record(p); }
      for (const n of Life.news) { if (n.id <= this.sentNews) break; upd[`${root}/news/${n.id}`] = { date: Life.dateStr(n.m), type: n.t, text: n.txt }; }
      if (force || now - this.lastState > 60000) {
        upd[`${root}/state`] = this.coreState();
        upd[`${root}/properties`] = Object.fromEntries(Game.s.buildings.filter(b => BUILDINGS[b.type].cat === 'house').map(b => [b.id, {
          type: BUILDINGS[b.type].name, owner: b.owner ? Life.name(Life.get(b.owner)) : 'Town (rental)', ownerId: b.owner || null,
          value: Math.round(b.value || 0), forSale: b.forSale || 0, residents: Life.residentsOf(b).length, capacity: Life.capacity(b),
        }]));
      }
      const keys = Object.keys(upd);
      for (let i = 0; i < keys.length; i += 400) {
        const part = {}; keys.slice(i, i + 400).forEach(k => { part[k] = upd[k]; });
        await this.req('', 'PATCH', part);
      }
      if (Life.news[0]) this.sentNews = Life.news[0].id;
      if (full) this.lastFull = now;
      if (force || now - this.lastState > 60000) this.lastState = now;
      c.lastSync = now; c.lastCount = keys.length;
      this.status = 'ok'; this.lastError = '';
    } catch (e) {
      this.status = 'error'; this.lastError = e.message || String(e);
    } finally { this.busy = false; Events.emit('cloud'); }
  },


  async connect(url, apiKey, townId) {
    const c = this.cfg();
    c.url = this.normUrl(url); c.apiKey = (apiKey || '').trim();
    c.townId = (townId || '').trim() || c.townId || this.newTownId();
    c.idToken = null; c.refreshToken = null; c.tokenExp = 0;
    c.enabled = true;
    this.lastFull = 0; this.lastState = 0; this.sentNews = 0;
    await this.sync(true);
    Game.save();
    return this.status === 'ok';
  },
  disconnect() { const c = this.cfg(); c.enabled = false; this.status = 'off'; Game.save(); Events.emit('cloud'); },

  /** Replace the local town with the copy stored in the cloud. */
  async restore(url, apiKey, townId) {
    const c = this.cfg();
    c.url = this.normUrl(url); c.apiKey = (apiKey || '').trim(); c.townId = townId.trim();
    c.idToken = null; c.refreshToken = null; c.tokenExp = 0;
    const st = await this.req(`towns/${c.townId}/state`);
    if (!st) throw new Error('No town with that ID was found in the database.');
    const cits = await this.req(`towns/${c.townId}/citizens`);
    const s = JSON.parse(st);
    s.cloud = { url: c.url, apiKey: c.apiKey, townId: c.townId, enabled: true };
    // rebuild citizen objects from the cloud records
    const people = [];
    const list = Array.isArray(cits) ? cits.map((v, i) => [i, v]).filter(x => x[1]) : Object.entries(cits || {});
    for (const [id, r] of list) {
      const sim = r.sim || {};
      people.push({
        id: +id, fn: r.first, ln: r.last, g: r.gender === 'male' ? 'm' : 'f', born: r.bornMonth,
        life: (r.alive ? Math.max(r.age + 5, 60) : r.age) * 12 + 6, dead: r.alive ? null : r.bornMonth + r.age * 12,
        father: r.father, mother: r.mother, spouse: r.spouse, widow: null, kids: r.children || [],
        home: null, job: null, edu: EDU_NAMES.indexOf(r.education), sy: 0, uy: 0, bal: r.balance || 0, earned: r.earned || 0, tax: r.taxPaid || 0,
        inc: r.incomeLastYear || 0, incY: 0, wantKids: 12, due: null, lastBirth: -99, marryAge: 240, look: [+id % 5, +id % 5, +id % 8], acct: r.account, ev: [], married: null,
        homeName: r.home,
      });
      const p = people[people.length - 1];
      Object.assign(p, { life: sim.life || p.life, dead: sim.dead !== undefined ? sim.dead : p.dead, wantKids: sim.wantKids || 12, due: sim.due ?? null, pregBy: sim.pregBy || null,
        lastBirth: sim.lastBirth ?? -99, marryAge: sim.marryAge || 240, look: sim.look || p.look, sy: sim.sy || 0, uy: sim.uy || 0, edu: sim.edu ?? Math.max(0, p.edu),
        widow: sim.widow || null, married: sim.married ?? null, ev: sim.ev || [], job: sim.job || null, simHome: sim.home || null });
    }
    // re-link homes by "Type #id"
    for (const p of people) {
      const m = /#(\d+)$/.exec(p.homeName || '');
      const hid = p.simHome || (m ? +m[1] : null);
      if (hid && s.buildings.some(b => b.id === hid)) p.home = hid;
      delete p.homeName; delete p.simHome;
    }
    Game.s = s; Game.migrate(); Game.dirtyGrid = true;
    Life.people = new Map(people.map(p => [p.id, p]));
    Life.news = []; Life.ledger = [];
    Life.ready = true; Life.buildIndex();
    Game.save();
    await DB.saveLife(true);
    return people.length;
  },
};
