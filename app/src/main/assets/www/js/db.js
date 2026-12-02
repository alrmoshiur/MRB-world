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
  /** save the citizens. A save already running is never skipped silently: a full save waits for it.
      Nothing is cleared first, so an app closed half-way keeps every citizen (old or new record). */
  async saveLife(full) {
    if (!Life.ready) return;
    // a save is running: a full save waits for it and then runs (and is awaited) itself
    while (this.saving) { if (!full) return this.savingP; try { await this.savingP; } catch (e) { /* ignore */ } }
    this.saving = true;
    this.savingP = this.saveLife2(full).finally(() => { this.saving = false; });
    await this.savingP;
  },
  async saveLife2(full) {
    const town = Game.s.life.townKey;
    const ids = full ? [...Life.people.keys()] : [...Life.dirty];
    Life.dirty.clear();
    try {
      if (this.mode === 'idb') {
        const done = t => new Promise((res, rej) => { t.oncomplete = res; t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
        // citizens are written in batches with a breather in between, so the game keeps moving
        for (let i = 0; i < ids.length; i += 250) {
          const c = this.tx(['citizens'], 'readwrite'), st = c.objectStore('citizens');
          for (const id of ids.slice(i, i + 250)) { const p = Life.people.get(id); if (p) st.put(p); }
          await done(c);
          if (i + 250 < ids.length) await new Promise(r => setTimeout(r, 10));
        }
        // only once everyone is written: drop records of people who are no longer in this town
        if (full) {
          const c = this.tx(['citizens'], 'readwrite'), st = c.objectStore('citizens');
          const req = st.getAllKeys();
          req.onsuccess = () => { for (const k of req.result) if (!Life.people.has(k)) st.delete(k); };
          await done(c);
        }
        const t = this.tx(['kv'], 'readwrite');
        const kv = t.objectStore('kv');
        kv.put({ k: 'lifeMeta', townKey: town, saved: Date.now(), count: Life.people.size });
        kv.put({ k: 'news', v: Life.news.slice(0, 400) });
        kv.put({ k: 'ledger', v: Life.ledger.slice(0, 600) });
        await done(t);
      } else {
        localStorage.setItem('mrbworld.life', JSON.stringify({ townKey: town, people: [...Life.people.values()], news: Life.news.slice(0, 200), ledger: Life.ledger.slice(0, 200) }));
      }
    } catch (e) {
      console.error('saveLife', e);
      for (const id of ids) Life.dirty.add(id);      // try again next time
    }
  },

  async wipe() {
    try { localStorage.removeItem('mrbworld.life'); } catch (e) { /* ignore */ }
    if (this.mode !== 'idb') return;
    const t = this.tx(['citizens', 'kv'], 'readwrite');
    t.objectStore('citizens').clear(); t.objectStore('kv').clear();
    await new Promise(res => { t.oncomplete = res; t.onerror = res; });
  },
};

/* ======================= Cloud sync =======================
   provider 'server'   → your own MRB World API (PHP + MySQL, see /server)
   provider 'firebase' → Firebase Realtime Database over REST                */
const Cloud = {
  status: 'off', lastError: '', busy: false, lastFull: 0, lastState: 0, sentNews: 0, sentLedger: 0,

  cfg() {
    const c = Game.s.cloud || (Game.s.cloud = { url: '', apiKey: '', townId: '', enabled: false });
    if (!c.provider) c.provider = c.url && /firebaseio|firebasedatabase/.test(c.url) ? 'firebase' : 'server';
    return c;
  },
  enabled() {
    const c = this.cfg();
    if (!c.enabled) return false;
    return c.provider === 'server' ? !!c.server : !!c.url && !!c.townId;
  },
  newTownId() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = 'town-'; for (let i = 0; i < 10; i++) s += a[Math.floor(Math.random() * a.length)]; return s; },
  normUrl(u) { u = (u || '').trim().replace(/\/+$/, ''); if (u && !/^https?:\/\//.test(u)) u = 'https://' + u; return u; },
  apiUrl(u) { u = this.normUrl(u); if (u && !/\.php$/.test(u)) u += '/api.php'; return u; },
  host() { try { return new URL(this.cfg().server).host; } catch (e) { return 'the server'; } },
  async test(server) {
    const c = this.cfg();
    const keep = c.server;
    c.server = this.apiUrl(server);
    try { const j = await this.sreq('ping', { id: '' }); return { ok: true, msg: `Connected to ${this.host()} — database OK (schema v${j.schema}).` }; }
    catch (e) { return { ok: false, msg: e.message }; }
    finally { c.server = keep; }
  },
  dashboardUrl() { const c = this.cfg(); return c.server && c.townId ? c.server.replace(/api\.php$/, '') + '?town=' + encodeURIComponent(c.townId) : ''; },

  /* ---------- shared record format ---------- */
  safe(fn, dflt = null) { try { return fn(); } catch (e) { console.warn('sync field', e); return dflt; } },
  record(p) {
    const b = p.home ? Life.bmap.get(p.home) : null;
    return {
      id: p.id, name: Life.name(p), first: p.fn, last: p.ln, gender: p.g === 'm' ? 'male' : 'female',
      born: Life.dateStr(p.born), bornMonth: p.born, age: Life.age(p), alive: p.dead == null,
      died: p.dead != null ? Life.dateStr(p.dead) : null,
      father: p.father || null, mother: p.mother || null, spouse: p.spouse || null, children: p.kids.length ? p.kids : null,
      job: Life.jobTitle(p), education: EDU_NAMES[p.edu], account: p.acct,
      balance: Math.round(p.bal), earned: Math.round(p.earned), taxPaid: Math.round(p.tax), incomeLastYear: p.inc,
      home: b ? `${BUILDINGS[b.type].name} #${b.id}` : null,
      wealthClass: Life.wealthClass ? Life.wealthClass(p).name : null, netWorth: Life.netWorth ? Math.round(Life.netWorth(p)) : Math.round(p.bal),
      vehicle: p.car ? VEHICLES[p.car.m].name : null, traits: p.tr ? p.tr.join('/') : null,
      wish: this.safe(() => p.dead == null && Life.wish ? Life.wish(p).t : null), activity: this.safe(() => p.dead == null && Life.activity ? Life.activity(p).t : null), mood: this.safe(() => p.dead == null && Life.mood ? Life.mood(p) : null),
      ...(this.safe(() => this.money(p)) || {}),
      // the complete citizen record, so a town loaded on another phone continues exactly
      sim: Object.assign({}, p, { ev: p.ev.slice(-25), full: 1 }),
    };
  },
  /* money & land in taka for the online database (internal units stay in balance/netWorth) */
  money(p) {
    if (!window.Land || !(typeof Gov !== 'undefined')) return {};
    const m = Life.month();
    if (this._rankM !== m) {
      this._rankM = m;
      const nw = new Map(Life.living.filter(x => Life.ageM(x) >= 216).map(x => [x.id, Life.netWorth(x)]));
      this._rank = new Map([...nw.entries()].sort((a, b) => b[1] - a[1]).map(([id], i) => [id, i + 1]));
    }
    const h = Land.holding(p);
    const T = v => Math.round((v || 0) * TK_SCALE);
    return {
      cashTaka: T(p.bal), netWorthTaka: T(Life.netWorth(p)), monthlyPayTaka: p.dead == null && p.job ? T(Life.wageFor(p) / 12) : 0,
      employer: p.dead == null ? Life.employerName(p) || null : null, landTiles: h.tiles, landUnbuilt: h.vacant, landForSale: h.sale,
      landValueTaka: T(h.vacant * Life.landPrice()), wealthRank: this._rank.get(p.id) || null, benefitsTaka: T(p.ben || 0),
      foodPercent: p.dead == null ? Math.round((p.fed ?? 1) * 100) : null, spendingTaka: p.spentM ? T(p.spentM.reduce((a, b) => a + b, 0)) : 0, loanTaka: T(p.loan || 0),
    };
  },
  coreState() {
    const s = Object.assign({}, Game.s);
    const c = s.cloud || {};
    s.cloud = { provider: c.provider, url: c.url, server: c.server, townId: c.townId, enabled: true };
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
      cars: Life.living.filter(p => p.car).length, enterprises: Game.s.buildings.filter(b => b.priv).length,
      ...((typeof Gov !== 'undefined') ? { treasuryTaka: Math.round(Game.s.coins * TK_SCALE), taxRates: Gov.g.r, landPriceTaka: Math.round(Life.landPrice() * TK_SCALE),
        budgetThisYear: { income: Math.round(Gov.sum(Gov.g.y.in) * TK_SCALE), spending: Math.round(Gov.sum(Gov.g.y.out) * TK_SCALE) },
        budgetLastMonth: Gov.g.lastMo ? { income: Math.round(Gov.sum(Gov.g.lastMo.in) * TK_SCALE), spending: Math.round(Gov.sum(Gov.g.lastMo.out) * TK_SCALE), vat: Math.round((Gov.g.lastMo.in.vat || 0) * TK_SCALE),
          incomeByKind: Object.fromEntries(Object.entries(Gov.g.lastMo.in).map(([k, v]) => [k, Math.round(v * TK_SCALE)])), spendingByKind: Object.fromEntries(Object.entries(Gov.g.lastMo.out).map(([k, v]) => [k, Math.round(v * TK_SCALE)])) } : null,
        governmentLandTiles: Gov.govTiles ? Gov.govTiles() : 0,
        selfEmployed: Life.living.filter(p => p.job === 'self').length, privateLandTiles: [...Land.counts().values()].reduce((a, e) => a + e.tiles, 0) } : {}),
      ...((typeof Market !== 'undefined') && Game.s.market ? { market: { foodNeedsMet: Math.round((Game.s.market.fed ?? 1) * 100), foodGrownHere: Math.round((Game.s.market.foodSelf ?? 0) * 100), importsTaka: Math.round(((Game.s.market.trade || {}).imp || 0) * TK_SCALE), exportsTaka: Math.round(((Game.s.market.trade || {}).exp || 0) * TK_SCALE),
        pricesTaka: Object.fromEntries(Object.keys(GOODS).map(g => [g, Math.round(Game.s.market.p[g] * TK_SCALE)])), shortages: Market.shortages(6).map(([g]) => GOODS[g].n) } } : {}),
    };
  },
  enterprisesList() {
    return Game.s.buildings.filter(b => b.priv && b.ent).map(b => ({
      id: b.id, type: BUILDINGS[b.type].name, name: b.ent.name, ownerId: b.owner, owner: Life.name(Life.get(b.owner)),
      employees: (Life.workers.get(b.id) || []).filter(w => w.id !== b.owner).length, revenue: b.ent.rev || 0, profit: b.ent.prof || 0,
      value: b.ent.value || 0, invested: b.ent.invest || 0, founded: Life.dateStr(b.ent.founded || 0), status: b.cons !== undefined ? 'construction' : 'open',
    }));
  },
  permitsList() {
    return (Game.s.life.permits || []).slice(0, 80).map(a => ({ id: a.id, by: a.by, applicant: Life.name(Life.get(a.by)), type: a.kind === 'expand' ? 'Land expansion' : a.kind === 'road' ? 'New street' : (a.kind === 'public' ? 'Public ' : '') + BUILDINGS[a.type].name, name: a.name,
      investment: a.inv, jobs: a.jobs, applied: Life.dateStr(a.m), status: a.st }));
  },
  properties() {
    return Game.s.buildings.filter(b => BUILDINGS[b.type].cat === 'house').map(b => ({
      id: b.id, type: BUILDINGS[b.type].name, owner: b.owner ? Life.name(Life.get(b.owner)) : 'State (rental)', ownerId: b.owner || null,
      value: Math.round(b.value || 0), forSale: b.forSale || 0, residents: Life.residentsOf(b).length, capacity: Life.capacity(b),
    }));
  },
  partyName(x) { return x === 'town' ? 'Town' : x === 'builders' ? 'Builders' : String(x).split(',').map(id => Life.name(Life.get(+id))).join(', '); },

  async sync(force) {
    if (!this.enabled() || this.busy || !Life.ready) return;
    if (!navigator.onLine) { this.status = 'offline'; Events.emit('cloud'); return; }
    this.busy = true;
    try {
      if (this.cfg().provider === 'server') await this.syncServer(force);
      else await this.syncFirebase(force);
      this.status = 'ok'; this.lastError = '';
    } catch (e) {
      this.status = 'error'; this.lastError = e.message || String(e);
    } finally { this.busy = false; Events.emit('cloud'); }
  },

  /* ---------- MRB server (PHP + MySQL) ---------- */
  async sreq(action, params = {}, body = null, auth = false) {
    const c = this.cfg();
    const qs = new URLSearchParams(Object.assign({ action }, c.townId ? { id: c.townId } : {}, params));
    // "simple" requests (text/plain, no custom headers) never trigger a CORS preflight,
    // which some hosting firewalls block
    const orig = body, hdr = auth && !!(this.hdrServers && this.hdrServers.has(c.server));
    if (auth && !body) qs.set('key', c.token || '');
    if (auth && body) body = Object.assign({ _key: c.token || '' }, body);
    const headers = body ? { 'Content-Type': 'text/plain;charset=UTF-8' } : {};
    if (hdr) headers['X-Town-Token'] = c.token || '';
    let payload = body ? JSON.stringify(body) : undefined;
    // newer servers (schema 5+) take the big sync uploads gzip-compressed: much less mobile data
    if (body && action === 'sync' && payload.length > 4096 && await this.gzOk(c.server)) {
      try { payload = await this.gzip(payload); qs.set('gz', '1'); } catch (e) { /* send it plain */ }
    }
    let res;
    try {
      res = await fetch(`${c.server}?${qs}`, { method: body ? 'POST' : 'GET', headers, body: payload, cache: 'no-store' });
    } catch (e) {
      throw new Error(`Cannot reach ${this.host()}. Check that the address is exactly the one you open in your browser (for example https://yourdomain.com/mrbworld) and that the phone has internet.`);
    }
    let j = null, txt = '';
    try { txt = await res.text(); j = JSON.parse(txt); } catch (e) { /* not JSON */ }
    if (!j) {
      if (res.status === 404) throw new Error(`api.php was not found at ${c.server}. Check the folder name (mrbworld) and that the files were extracted into it.`);
      throw new Error(`The server answered with HTTP ${res.status} but not with MRB World data. Is the address right? (${c.server})`);
    }
    if (auth && !hdr && res.status === 403 && /invalid town key/i.test(j.error || '')) {
      // very old api.php (v3/v4) reads the key only from the X-Town-Token header
      (this.hdrServers || (this.hdrServers = new Set())).add(c.server);
      return this.sreq(action, params, orig, auth);
    }
    if (!res.ok || !j.ok) throw new Error(j.error || `Server error ${res.status}`);
    return j;
  },
  /** does this server understand gzip uploads? (asked once) */
  async gzOk(url) {
    if (typeof CompressionStream === 'undefined') return false;
    this._gz = this._gz || {};
    if (url in this._gz) return this._gz[url];
    this._gz[url] = false;
    try { const r = await fetch(`${url}?action=ping`, { cache: 'no-store' }); const j = await r.json(); this._gz[url] = (+j.schema || 0) >= 5; } catch (e) { /* keep it plain */ }
    return this._gz[url];
  },
  async gzip(text) {
    const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
    return await new Response(stream).arrayBuffer();
  },
  async syncServer(force) {
    const c = this.cfg();
    if (!c.townId || !c.token) {
      const r = await this.sreq('register', {}, { name: Game.s.town || 'My Town', password: this.pendingPassword || '' });
      this.pendingPassword = null;
      c.townId = r.town_id; c.token = r.token;
      this.lastFull = 0; this.lastState = 0; this.sentNews = 0; this.sentLedger = 0;
      Game.save();
    }
    const now = Date.now();
    // everybody every 15 minutes; in between only the citizens whose life changed
    const full = force || now - this.lastFull > 900000;
    const ids = full ? [...Life.people.keys()] : [...Life.cdirty];
    Life.cdirty.clear();
    const recordsOf = list => list.map(id => Life.people.get(id)).filter(Boolean).map(p => this.record(p));
    const first = { meta: this.meta() };
    const news = [];
    for (const n of Life.news) { if (n.id <= this.sentNews) break; news.push({ id: n.id, month: n.m, date: Life.dateStr(n.m), type: n.t, text: n.txt }); }
    if (news.length) first.news = news;
    const ledger = [];
    for (const e of Life.ledger) { if (e.id <= this.sentLedger) break; ledger.push({ id: e.id, month: e.m, type: e.type, from: this.partyName(e.from), to: this.partyName(e.to), amount: e.amt, note: e.note }); }
    if (ledger.length) first.ledger = ledger;
    const withState = force || now - this.lastState > 60000;
    if (withState) { first.state = this.coreState(); first.properties = this.properties(); first.enterprises = this.enterprisesList(); first.permits = this.permitsList(); }
    let sent = 0;
    // records are made batch by batch, with a pause in between, so the game never stalls
    for (let i = 0; i === 0 || i < ids.length; i += 200) {
      const batch = recordsOf(ids.slice(i, i + 200));
      const body = i === 0 ? Object.assign(first, { citizens: batch }) : { citizens: batch };
      await this.sreq('sync', {}, body, true);
      sent += body.citizens.length;
      await new Promise(r => setTimeout(r, 30));
    }
    if (Life.news[0]) this.sentNews = Life.news[0].id;
    if (Life.ledger[0]) this.sentLedger = Life.ledger[0].id;
    if (full) this.lastFull = now;
    if (withState) this.lastState = now;
    c.lastSync = now; c.lastCount = sent;
  },

  /* ---------- Firebase Realtime Database ---------- */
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
  async syncFirebase(force) {
    const c = this.cfg(), root = `towns/${c.townId}`;
    const upd = {};
    upd[`${root}/meta`] = this.meta();
    const now = Date.now();
    const full = force || now - this.lastFull > 900000;
    const ids = full ? [...Life.people.keys()] : [...Life.cdirty];
    Life.cdirty.clear();
    for (let i = 0; i < ids.length; i++) {
      const p = Life.people.get(ids[i]); if (p) upd[`${root}/citizens/${ids[i]}`] = this.record(p);
      if (i % 200 === 199) await new Promise(r => setTimeout(r, 15));   // a breather for the game
    }
    for (const n of Life.news) { if (n.id <= this.sentNews) break; upd[`${root}/news/${n.id}`] = { date: Life.dateStr(n.m), type: n.t, text: n.txt }; }
    const withState = force || now - this.lastState > 60000;
    if (withState) {
      upd[`${root}/state`] = this.coreState();
      upd[`${root}/properties`] = Object.fromEntries(this.properties().map(x => [x.id, x]));
      upd[`${root}/enterprises`] = Object.fromEntries(this.enterprisesList().map(x => [x.id, x]));
      upd[`${root}/permits`] = Object.fromEntries(this.permitsList().map(x => [x.id, x]));
    }
    const keys = Object.keys(upd);
    for (let i = 0; i < keys.length; i += 400) {
      const part = {}; keys.slice(i, i + 400).forEach(k => { part[k] = upd[k]; });
      await this.req('', 'PATCH', part);
    }
    if (Life.news[0]) this.sentNews = Life.news[0].id;
    if (full) this.lastFull = now;
    if (withState) this.lastState = now;
    c.lastSync = now; c.lastCount = keys.length;
  },

  /* ---------- connect / restore ---------- */
  async connect(opts) {
    const c = this.cfg();
    c.provider = opts.provider;
    if (opts.provider === 'server') {
      const url = this.apiUrl(opts.server);
      if (url !== c.server) { c.townId = ''; c.token = ''; }
      c.server = url;
      this.pendingPassword = opts.password || '';
    } else {
      c.url = this.normUrl(opts.url); c.apiKey = (opts.apiKey || '').trim();
      c.townId = (opts.townId || '').trim() || (c.townId && c.townId.startsWith('town-') ? c.townId : this.newTownId());
      c.idToken = null; c.refreshToken = null; c.tokenExp = 0;
    }
    c.enabled = true;
    this.lastFull = 0; this.lastState = 0; this.sentNews = 0; this.sentLedger = 0;
    await this.sync(true);
    Game.save();
    return this.status === 'ok';
  },
  disconnect() { const c = this.cfg(); c.enabled = false; this.status = 'off'; Game.save(); Events.emit('cloud'); },

  /** Replace the local town with the copy stored online. */
  async restore(opts) {
    const c = this.cfg();
    let stateStr, list;
    if (opts.provider === 'server') {
      c.provider = 'server'; c.server = this.apiUrl(opts.server); c.townId = opts.townId.trim(); c.token = (opts.token || '').trim();
      const j = await this.sreq('export', { id: c.townId }, null, true);
      if (!j.state) throw new Error('This town has no saved game state yet.');
      stateStr = j.state;
      list = j.citizens.map(r => [r.id, r]);
    } else {
      c.provider = 'firebase'; c.url = this.normUrl(opts.url); c.apiKey = (opts.apiKey || '').trim(); c.townId = opts.townId.trim();
      c.idToken = null; c.refreshToken = null; c.tokenExp = 0;
      stateStr = await this.req(`towns/${c.townId}/state`);
      if (!stateStr) throw new Error('No town with that ID was found in the database.');
      const cits = await this.req(`towns/${c.townId}/citizens`);
      list = Array.isArray(cits) ? cits.map((v, i) => [i, v]).filter(x => x[1]) : Object.entries(cits || {});
    }
    const s = JSON.parse(stateStr);
    s.cloud = Object.assign({}, c, { enabled: true });
    const people = list.map(([id, r]) => this.fromRecord(+id, r));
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
  fromRecord(id, r) {
    const sim = r.sim || {};
    if (sim.full) {
      const p = Object.assign({}, sim, { id });
      delete p.full;
      p.kids = Array.isArray(p.kids) ? p.kids : p.kids ? Object.values(p.kids) : [];
      p.ev = Array.isArray(p.ev) ? p.ev : p.ev ? Object.values(p.ev) : [];
      p.look = Array.isArray(p.look) ? p.look : p.look ? Object.values(p.look) : [id % 5, id % 5, id % 8];
      p.simHome = p.home || null; p.home = null; p.homeName = r.home;
      return p;
    }
    const children = Array.isArray(r.children) ? r.children : r.children ? Object.values(r.children) : [];
    const ev = Array.isArray(sim.ev) ? sim.ev : sim.ev ? Object.values(sim.ev) : [];
    return {
      id, fn: r.first, ln: r.last, g: r.gender === 'male' ? 'm' : 'f', born: r.bornMonth,
      life: sim.life || Math.max(r.age + 5, 60) * 12 + 6,
      dead: sim.dead !== undefined && sim.dead !== null ? sim.dead : (r.alive ? null : r.bornMonth + r.age * 12),
      father: r.father || null, mother: r.mother || null, spouse: r.spouse || null, widow: sim.widow || null, kids: children,
      home: null, job: sim.job || null, edu: sim.edu ?? Math.max(0, EDU_NAMES.indexOf(r.education)), sy: sim.sy || 0, uy: sim.uy || 0,
      bal: r.balance || 0, earned: r.earned || 0, tax: r.taxPaid || 0, inc: r.incomeLastYear || 0, incY: 0,
      wantKids: sim.wantKids || 8, due: sim.due ?? null, pregBy: sim.pregBy || null, lastBirth: sim.lastBirth ?? -99, marryAge: sim.marryAge || 240,
      look: sim.look || [id % 5, id % 5, id % 8], acct: r.account, ev, married: sim.married ?? null, mv: sim.mv ?? null,
      tr: sim.tr || null, car: sim.car || null, cls: sim.cls ?? null, rej: sim.rej || null, spent: sim.spent || 0,
      homeName: r.home, simHome: sim.home || null,
    };
  },
};
