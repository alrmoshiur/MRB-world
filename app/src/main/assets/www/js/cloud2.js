/* MRB World — online databases, both at once.
   • MRB Server (MySQL on your website) and Firebase can be connected together;
     each keeps its own Game ID, status and sync position.
   • ⚡ Auto connect: one tap creates this game's profile on the server — a Game ID
     and a secret key — and starts the live sync. No admin password needed.
   • Load profile: enter a Game ID and its secret key to bring that town back on
     any phone. The admin sees every profile on the website. */
'use strict';

const DEFAULT_SERVER = 'https://capscanbd.com/mrbworld/api.php';

Object.assign(Cloud, {
  st: { server: 'off', firebase: 'off' }, err: { server: '', firebase: '' }, pos: { server: {}, firebase: {} }, busy2: { server: false, firebase: false },
  cfg() {
    const c = Game.s.cloud || (Game.s.cloud = {});
    if (!c.srv) {
      const wasServer = c.provider === 'server' || (!c.provider && c.server);
      c.srv = { url: c.server || '', id: wasServer ? c.townId || '' : '', key: wasServer ? c.token || '' : '', on: !!(c.enabled && wasServer && c.townId) };
      c.fb = { url: c.url || '', apiKey: c.apiKey || '', id: !wasServer ? c.townId || '' : '', on: !!(c.enabled && !wasServer && c.url && c.townId) };
    }
    if (!c.fb) c.fb = { url: '', apiKey: '', id: '', on: false };
    return c;
  },
  enabled() { const c = this.cfg(); return !!(c.srv.on || c.fb.on); },
  /** run an older single-provider function with this provider's settings */
  async as(prov, fn) {
    const c = this.cfg(), x = prov === 'server' ? c.srv : c.fb;
    const keepPos = { lastFull: this.lastFull, lastState: this.lastState, sentNews: this.sentNews, sentLedger: this.sentLedger };
    Object.assign(this, { lastFull: 0, lastState: 0, sentNews: 0, sentLedger: 0 }, this.pos[prov]);
    c.provider = prov;
    c.lastSync = x.lastSync || 0; c.lastCount = x.lastCount || 0;
    if (prov === 'server') { c.server = x.url; c.townId = x.id; c.token = x.key; }
    else { c.url = x.url; c.apiKey = x.apiKey; c.townId = x.id; c.idToken = x.idToken; c.refreshToken = x.refreshToken; c.tokenExp = x.tokenExp; }
    try { return await fn(); } finally {
      if (prov === 'server') { x.id = c.townId; x.key = c.token; x.lastSync = c.lastSync; x.lastCount = c.lastCount; }
      else { x.idToken = c.idToken; x.refreshToken = c.refreshToken; x.tokenExp = c.tokenExp; x.lastSync = c.lastSync; x.lastCount = c.lastCount; }
      this.pos[prov] = { lastFull: this.lastFull, lastState: this.lastState, sentNews: this.sentNews, sentLedger: this.sentLedger };
      Object.assign(this, keepPos);
    }
  },
  async sync(force) {
    if (!Life.ready) return;
    const c = this.cfg();
    if (!navigator.onLine) { if (this.enabled()) { this.status = 'offline'; Events.emit('cloud'); } return; }
    for (const prov of ['server', 'firebase']) {
      const x = prov === 'server' ? c.srv : c.fb;
      if (!x.on || this.busy2[prov]) continue;
      this.busy2[prov] = true;
      try {
        await this.as(prov, () => prov === 'server' ? this.syncServer(force) : this.syncFirebase(force));
        this.st[prov] = 'ok'; this.err[prov] = '';
      } catch (e) { this.st[prov] = 'error'; this.err[prov] = e.message || String(e); }
      finally { this.busy2[prov] = false; }
    }
    const on = ['server', 'firebase'].filter(p => (p === 'server' ? c.srv : c.fb).on);
    this.status = !on.length ? 'off' : on.some(p => this.st[p] === 'error') ? 'error' : 'ok';
    this.lastError = on.map(p => this.err[p]).filter(Boolean).join(' · ');
    Events.emit('cloud');
  },
  /* never upload secrets inside the saved game */
  coreState() {
    const s = Object.assign({}, Game.s);
    const c = this.cfg();
    s.cloud = { srv: { url: c.srv.url, id: c.srv.id }, fb: { url: c.fb.url, id: c.fb.id } };
    return JSON.stringify(s);
  },
  dashboardUrl() { const u = this.cfg().srv.url; return u ? u.replace(/api\.php$/, '') : ''; },

  /* ---------- MRB server: auto connect, verify, load ---------- */
  serverUrl(u) { return this.apiUrl(u || this.cfg().srv.url || DEFAULT_SERVER); },
  async autoConnect(url, password) {
    const c = this.cfg();
    c.srv.url = this.serverUrl(url);
    let reg;
    await this.as('server', async () => {
      c.townId = ''; c.token = '';
      reg = await this.sreq('register', {}, Object.assign({ name: Game.s.town || 'My Town' }, password ? { password } : {}));
      c.townId = reg.town_id; c.token = reg.token;
    });
    c.srv.id = reg.town_id; c.srv.key = reg.token; c.srv.on = true; c.srv.created = Date.now(); c.srv.lastSync = 0; c.srv.lastCount = 0;
    this.pos.server = {};
    Game.save();
    await this.sync(true);
    return { id: c.srv.id, key: c.srv.key };
  },
  async verify(url, id, key) {
    const c = this.cfg();
    const keep = { url: c.srv.url, id: c.srv.id, key: c.srv.key };
    c.srv.url = this.serverUrl(url); c.srv.id = id.trim().toLowerCase(); c.srv.key = key.trim();
    try { return await this.as('server', () => this.sreq('verify', { id: c.srv.id, key: c.srv.key })); }
    catch (e) {
      if (/unknown action/i.test(e.message)) {
        // an older server: check by reading the profile instead
        const j = await this.as('server', () => this.sreq('export', { id: c.srv.id }, null, true));
        return { name: j.name, date: '', population: (j.citizens || []).filter(x => x.alive).length, updated: '', hasState: !!j.state, old: true };
      }
      throw e;
    } finally { Object.assign(c.srv, keep); }
  },
  async loadProfile(url, id, key) {
    const c = this.cfg();
    const fb = Object.assign({}, c.fb);
    const srv = { url: this.serverUrl(url), id: id.trim().toLowerCase(), key: key.trim(), on: true };
    const n = await this.restore({ provider: 'server', server: srv.url, townId: srv.id, token: srv.key });
    const c2 = this.cfg();
    c2.srv = srv; c2.fb = fb;
    this.pos = { server: {}, firebase: {} };
    Game.save();
    return n;
  },
  disconnectServer() { const c = this.cfg(); c.srv.on = false; this.st.server = 'off'; Game.save(); this.sync(); },

  /* ---------- Firebase ---------- */
  async connectFirebase(url, apiKey, id) {
    const c = this.cfg();
    c.fb = Object.assign(c.fb, { url: this.normUrl(url), apiKey: (apiKey || '').trim(), id: (id || '').trim() || c.fb.id || c.srv.id || this.newTownId(), on: true, idToken: null, refreshToken: null, tokenExp: 0 });
    this.pos.firebase = {};
    Game.save();
    await this.sync(true);
    return this.st.firebase === 'ok';
  },
  async loadFirebase(url, apiKey, id) {
    const c = this.cfg();
    const srv = Object.assign({}, c.srv);
    const n = await this.restore({ provider: 'firebase', url, apiKey, townId: id });
    const c2 = this.cfg();
    c2.fb = { url: this.normUrl(url), apiKey: (apiKey || '').trim(), id: id.trim(), on: true };
    c2.srv = srv;
    Game.save();
    return n;
  },
  disconnectFirebase() { const c = this.cfg(); c.fb.on = false; this.st.firebase = 'off'; Game.save(); this.sync(); },
});

/* restore() writes the legacy fields; make sure the new structure is rebuilt from them */
(function patchRestore() {
  const base = Cloud.restore;
  Cloud.restore = async function (opts) {
    const n = await base.call(this, opts);
    const c = Game.s.cloud || (Game.s.cloud = {});
    delete c.srv; delete c.fb;
    return n;
  };
})();

/* ================= the Online database screen ================= */
Object.assign(UI, {
  openCloud() {
    this.openSheet('☁️', 'Online Database', () => {
      // keep whatever the player is typing when the screen refreshes
      const d = this.cloudDraft = this.cloudDraft || {};
      for (const id of ['cl-server', 'cl-lid', 'cl-lkey', 'cl-url', 'cl-key', 'cl-town']) { const el = document.getElementById(id); if (el) d[id] = el.value; }
      const v = (id, def) => esc(d[id] != null ? d[id] : def || '');
      const c = Cloud.cfg(), sv = c.srv, fb = c.fb;
      const badge = prov => { const x = prov === 'server' ? sv : fb; const s = Cloud.st[prov]; return !x.on ? '<span class="chip">Not connected</span>' : s === 'ok' ? '<span class="chip ok">● Live</span>' : s === 'error' ? '<span class="chip bad">Error</span>' : '<span class="chip">Connecting…</span>'; };
      const sel = 'user-select:text;-webkit-user-select:text';
      let h = `<div class="muted" style="font-size:12px;margin-bottom:8px">Both databases can be connected at the same time. Every citizen, family, bank account, house, business, permit, the market and the government budget are copied there live.</div>`;
      // ---- MySQL server ----
      h += `<div class="card" style="text-align:left;align-items:stretch;gap:8px"><div class="row between"><span class="nm">🐬 MRB Server (MySQL)</span>${badge('server')}</div>`;
      if (sv.on || sv.id) {
        h += `<div class="frow"><span>Game ID</span><b style="${sel};font-family:monospace;font-size:16px">${esc(sv.id)}</b></div>
          <div class="frow"><span>Secret key</span><b style="${sel};font-family:monospace;font-size:16px">${this.showKey ? esc(sv.key) : '••••-••••-••••-••••'}</b></div>
          <div class="row wrap" style="gap:6px"><button class="btn btn-sm btn-grey" data-act="cloudShowKey">${this.showKey ? '🙈 Hide key' : '👁️ Show key'}</button><button class="btn btn-sm btn-grey" data-act="cloudCopy">📋 Copy ID & key</button></div>
          <div class="muted" style="font-size:11px">Write down the Game ID and the secret key. With both you can load this town on any phone. Keep the key private.</div>
          <div class="muted" style="font-size:12px">Server: ${esc(Cloud.host ? sv.url.replace(/^https?:\/\//, '').replace(/\/api\.php$/, '') : sv.url)}${sv.lastSync ? ` · last sync ${new Date(sv.lastSync).toLocaleTimeString()} · ${sv.lastCount || 0} records` : ''}</div>
          ${Cloud.err.server ? `<div class="chip bad" style="white-space:normal;text-align:left">${esc(Cloud.err.server)}</div>` : ''}
          <div class="row wrap center" style="gap:8px">${sv.on ? '<button class="btn btn-green btn-sm" data-act="cloudSyncNow">🔄 Sync now</button><button class="btn btn-sm" data-act="cloudDash">🌐 Website</button><button class="btn btn-red btn-sm" data-act="cloudSrvOff">Disconnect</button>' : '<button class="btn btn-green btn-sm" data-act="cloudSrvOn">🔗 Reconnect</button>'}</div>`;
      } else {
        h += `<div class="muted" style="font-size:12px">Creates this game's own profile on the server: a <b>Game ID</b> and a <b>secret key</b>, saved in the database and on the website.</div>
          <button class="btn btn-green btn-xl" data-act="cloudAuto" style="align-self:center">⚡ Auto connect to database</button>
          <label class="lbl">Server address (your website; change only if it is different)</label>
          <div class="row" style="gap:6px"><input id="cl-server" class="text" inputmode="url" autocapitalize="off" spellcheck="false" value="${v('cl-server', (sv.url || DEFAULT_SERVER).replace(/\/api\.php$/, ''))}" style="flex:1"><button class="btn btn-sm" data-act="cloudTest">🩺 Test</button></div>
          ${this.cloudTest ? `<div class="chip ${this.cloudTest.ok ? 'ok' : 'bad'}" style="white-space:normal;text-align:left">${this.cloudTest.ok ? '✅' : '⚠️'} ${esc(this.cloudTest.msg)}</div>` : ''}
          ${Cloud.err.server ? `<div class="chip bad" style="white-space:normal;text-align:left">${esc(Cloud.err.server)}</div>` : ''}`;
      }
      h += '</div>';
      // ---- load an earlier profile ----
      h += `<div class="section-title">⬇️ Load an earlier profile</div><div class="card" style="text-align:left;align-items:stretch;gap:8px">
        <div class="muted" style="font-size:12px">Enter a Game ID and its secret key. The town saved on the server replaces the one on this phone.</div>
        ${sv.on ? '' : '<div class="muted" style="font-size:11px">Uses the server address above.</div>'}
        <input id="cl-lid" class="text" autocapitalize="off" spellcheck="false" placeholder="Game ID (mrb-…)" value="${v('cl-lid', this.loadId)}">
        <input id="cl-lkey" class="text" autocapitalize="characters" spellcheck="false" placeholder="Secret key (XXXX-XXXX-XXXX-XXXX)" value="${v('cl-lkey', this.loadKey)}">
        ${this.loadInfo ? `<div class="chip ${this.loadInfo.ok ? 'ok' : 'bad'}" style="white-space:normal;text-align:left">${esc(this.loadInfo.msg)}</div>` : ''}
        <div class="row wrap center" style="gap:8px"><button class="btn btn-sm" data-act="cloudVerify">🔎 Check</button><button class="btn btn-sm btn-green" data-act="cloudLoad">⬇️ Load profile</button></div></div>`;
      // ---- Firebase ----
      h += `<div class="section-title">🔥 Firebase (optional, at the same time)</div><div class="card" style="text-align:left;align-items:stretch;gap:8px">
        <div class="row between"><span class="nm">🔥 Firebase Realtime Database</span>${badge('firebase')}</div>
        <label class="lbl">Database URL</label><input id="cl-url" class="text" placeholder="https://your-project-default-rtdb.firebaseio.com" value="${v('cl-url', fb.url)}">
        <label class="lbl">Web API key</label><input id="cl-key" class="text" placeholder="AIza…" value="${v('cl-key', fb.apiKey)}">
        <label class="lbl">Town ID in Firebase</label><input id="cl-town" class="text" placeholder="created automatically" value="${v('cl-town', fb.id)}">
        ${fb.lastSync ? `<div class="muted" style="font-size:12px">Last sync ${new Date(fb.lastSync).toLocaleTimeString()}</div>` : ''}
        ${Cloud.err.firebase ? `<div class="chip bad" style="white-space:normal;text-align:left">${esc(Cloud.err.firebase)}</div>` : ''}
        <div class="row wrap center" style="gap:8px"><button class="btn btn-green btn-sm" data-act="cloudFbOn">${fb.on ? '🔄 Sync now' : '🔗 Connect'}</button><button class="btn btn-sm" data-act="cloudFbLoad">⬇️ Load from Firebase</button>${fb.on ? '<button class="btn btn-red btn-sm" data-act="cloudFbOff">Disconnect</button>' : ''}</div></div>`;
      return h;
    }, { sig: () => `${Cloud.st.server}|${Cloud.st.firebase}|${Cloud.cfg().srv.lastSync}|${Cloud.cfg().fb.lastSync}|${this.showKey}` });
  },
});
Object.assign(UI.acts, {
  async cloudAuto(d) {
    const inp = document.getElementById('cl-server');
    const url = inp ? inp.value : (UI.cloudDraft || {})['cl-server'] || '';
    const pw = d && d.pw ? (document.getElementById('cl-adminpw') || {}).value || '' : '';
    if (d && d.pw) UI.closeModal();
    UI.toast('Creating your game profile…', '⚡');
    try {
      const r = await Cloud.autoConnect(url, pw);
      Audio2.play('unlock'); UI.showKey = true;
      UI.showModal(`<div class="ribbon">Connected</div><p>Your game profile was created on the server. Write these down — you need both to load this town again on any phone.</p>
        <div class="card" style="gap:6px"><div class="muted">Game ID</div><b style="font-family:monospace;font-size:22px;user-select:text;-webkit-user-select:text">${esc(r.id)}</b>
        <div class="muted">Secret key</div><b style="font-family:monospace;font-size:20px;user-select:text;-webkit-user-select:text">${esc(r.key)}</b></div>
        <div class="actions"><button class="btn btn-grey" data-act="cloudCopy">📋 Copy</button><button class="btn btn-green" data-act="closeModal">Done</button></div>`);
    } catch (e) {
      Audio2.play('error');
      if (/password/i.test(e.message)) {
        // the website still runs an older MRB World server (or open registration is switched off): it asks for the admin password once
        UI._autoUrl = url;
        Cloud.err.server = 'The server asked for the admin password. Upload the new api.php, index.php and schema.sql from the mrbworld server folder to your website to connect without a password.';
        UI.showModal(`<div class="ribbon">Admin password</div><p style="font-size:13px">${pw ? '❌ That password was not accepted. ' : ''}Your website's MRB World server asks for the <b>admin password</b> to create a game profile. It is running an older version, or open registration is switched off.</p>
          <input id="cl-adminpw" class="text" type="password" placeholder="Admin password" autocomplete="current-password">
          <p class="muted" style="font-size:11px">Needed only once. To connect without a password in future, upload the new <b>api.php</b>, <b>index.php</b> and <b>schema.sql</b> to your website's mrbworld folder.</p>
          <div class="actions"><button class="btn btn-grey" data-act="closeModal">Cancel</button><button class="btn btn-green" data-act="cloudAuto" data-pw="1">⚡ Connect</button></div>`);
        setTimeout(() => { const el = document.getElementById('cl-adminpw'); if (el) el.focus(); }, 100);
      } else { UI.toast(e.message, '⚠️', true); Cloud.err.server = e.message; }
    }
    UI.renderPanel(false);
  },
  async cloudTest() {
    const inp = document.getElementById('cl-server');
    UI.cloudTest = { ok: true, msg: 'Testing…' }; UI.renderPanel(false);
    UI.cloudTest = await Cloud.test(inp ? inp.value : DEFAULT_SERVER);
    UI.renderPanel(false);
  },
  cloudShowKey() { UI.showKey = !UI.showKey; UI.renderPanel(false); },
  cloudCopy() {
    const c = Cloud.cfg().srv, txt = `MRB World · Game ID: ${c.id} · Secret key: ${c.key}`;
    try { navigator.clipboard.writeText(txt); UI.toast('Copied', '📋'); } catch (e) { UI.toast(txt, '📋'); }
  },
  async cloudSyncNow() { UI.toast('Syncing…', '🔄'); await Cloud.sync(true); UI.renderPanel(false); UI.toast(Cloud.st.server === 'ok' ? 'Synced' : 'Sync failed', Cloud.st.server === 'ok' ? '✅' : '⚠️', Cloud.st.server !== 'ok'); },
  cloudSrvOff() { Cloud.disconnectServer(); UI.renderPanel(false); },
  async cloudSrvOn() { const c = Cloud.cfg(); c.srv.on = true; await Cloud.sync(true); UI.renderPanel(false); },
  async cloudVerify() {
    UI.loadId = document.getElementById('cl-lid').value; UI.loadKey = document.getElementById('cl-lkey').value;
    if (!UI.loadId || !UI.loadKey) { UI.toast('Enter the Game ID and the secret key', '🔑', true); return; }
    const srvEl = document.getElementById('cl-server');
    try { const j = await Cloud.verify(srvEl ? srvEl.value : '', UI.loadId, UI.loadKey); UI.loadInfo = { ok: true, msg: `✅ ${j.name} · ${j.date || 'new'} · ${j.population} people ${j.updated ? ' · last saved ' + j.updated + ' UTC' : ''}${j.hasState ? '' : ' (no game saved yet)'}` }; }
    catch (e) { UI.loadInfo = { ok: false, msg: e.message }; }
    UI.renderPanel(false);
  },
  cloudLoad() {
    UI.loadId = document.getElementById('cl-lid').value; UI.loadKey = document.getElementById('cl-lkey').value;
    if (!UI.loadId || !UI.loadKey) { UI.toast('Enter the Game ID and the secret key', '🔑', true); return; }
    UI.confirm('Load this profile?', 'The town on this phone will be replaced by the one saved on the server.', 'Load', async () => {
      const srvEl = document.getElementById('cl-server');
      try { const n = await Cloud.loadProfile(srvEl ? srvEl.value : (UI.cloudDraft || {})['cl-server'] || '', UI.loadId, UI.loadKey); UI.toast(`Loaded ${n} citizens`, '⬇️'); setTimeout(() => location.reload(), 800); }
      catch (e) { UI.toast(e.message, '⚠️', true); UI.loadInfo = { ok: false, msg: e.message }; UI.openCloud(); }
    });
  },
  async cloudFbOn() {
    const url = document.getElementById('cl-url').value, key = document.getElementById('cl-key').value, id = document.getElementById('cl-town').value;
    if (!url) { UI.toast('Enter the Firebase database URL', '🔥', true); return; }
    const ok = await Cloud.connectFirebase(url, key, id);
    UI.toast(ok ? 'Firebase connected' : (Cloud.err.firebase || 'Firebase failed'), ok ? '🔥' : '⚠️', !ok); UI.renderPanel(false);
  },
  cloudFbOff() { Cloud.disconnectFirebase(); UI.renderPanel(false); },
  cloudFbLoad() {
    const url = document.getElementById('cl-url').value, key = document.getElementById('cl-key').value, id = document.getElementById('cl-town').value;
    if (!url || !id) { UI.toast('Enter the database URL and the Town ID', '🔥', true); return; }
    UI.confirm('Load from Firebase?', 'The town on this phone will be replaced by the one saved in Firebase.', 'Load', async () => {
      try { const n = await Cloud.loadFirebase(url, key, id); UI.toast(`Loaded ${n} citizens`, '⬇️'); setTimeout(() => location.reload(), 800); }
      catch (e) { UI.toast(e.message, '⚠️', true); }
    });
  },
  cloudDash() { const u = Cloud.dashboardUrl(); if (!u) return; if (window.AndroidBridge && AndroidBridge.openUrl) AndroidBridge.openUrl(u); else window.open(u, '_blank'); },
});

/* one citizen whose data can't be read must never stop the whole upload */
(function guardRecord() {
  const base = Cloud.record;
  Cloud.record = function (p) {
    try { return base.call(this, p); }
    catch (e) {
      console.warn('citizen record', p && p.id, e);
      return { id: p.id, name: `${p.fn || ''} ${p.ln || ''}`.trim(), first: p.fn, last: p.ln, alive: p.dead == null, balance: Math.round(p.bal || 0), sim: Object.assign({}, p, { ev: (p.ev || []).slice(-25), full: 1 }) };
    }
  };
})();
