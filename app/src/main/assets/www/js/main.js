/* MRB World — boot, main loop, lifecycle. */
'use strict';

const MRB = {
  started: false, booted: false, founded: false,

  /** never hang on the title screen: any error is shown, and a saved town is never replaced */
  async boot() {
    try { await this.boot2(); }
    catch (e) {
      console.error('boot failed', e);
      const note = document.getElementById('title-note');
      if (note) note.innerHTML = `⚠️ The town could not be opened: ${String((e && e.message) || e).replace(/[<>&]/g, '')}<br><small>Your saved town is kept. Please send this message to the developer.</small>`;
    }
  },
  async boot2() {
    const canvas = document.getElementById('game');
    const note = document.getElementById('title-note');
    const playBtn = document.getElementById('btn-play');
    playBtn.classList.add('disabled');
    note.textContent = 'Opening town database…';

    const isNew = !Game.load();
    if (isNew && Game.loadError) {
      // there is a saved town but it could not be read: stop here instead of starting a new one over it
      Game.save = () => {};
      throw new Error(`saved town unreadable (${Game.loadError})`);
    }
    if (isNew) Game.newState();

    // citizens live in the local database (IndexedDB)
    await DB.open();
    if (Game.s.life) {
      const ok = await DB.loadLife();
      if (ok) { Life.ready = true; Life.buildIndex(); }
      else if (Cloud.enabled()) {
        note.textContent = 'Loading citizens from the cloud…';
        try { const c = Cloud.cfg(); await Cloud.restore({ provider: c.provider, server: c.server, token: c.token, url: c.url, apiKey: c.apiKey, townId: c.townId }); } catch (e) { console.error(e); }
      }
      if (!Life.ready) { Game.s.life = null; this.founded = Life.init(); }
      else if (window.Growth) { try { Growth.repairCalendar(); } catch (e) { console.error(e); } }
    } else {
      this.founded = Life.init();
    }

    if (window.MoneyBook) MoneyBook.restart();
    Render.init(canvas);
    World.init();
    Input.init(canvas);
    UI.init();
    Audio2.soundOn = Game.s.settings.sound;
    Audio2.musicOn = Game.s.settings.music;

    // simulate the town life that happened while the app was closed
    // (the missed months run in the background: the town opens at once)
    const pending = Life.pendingMonths();
    if (pending > 1) await Life.catchUp();
    Life.buildIndex();
    Render.syncCitizens();
    // a full save of the citizens, without making the title screen wait for it
    setTimeout(() => DB.saveLife(true), 4000);

    const th = Game.s.buildings.find(b => b.type === 'barn');
    if (th) Render.centerOn(th.gx + 4, th.gy + 5, false);

    const loop = ts => { try { Render.frame(ts); } catch (e) { console.error(e); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);

    setInterval(() => (window.Power ? Power.autosave() : Game.save()), 5000);
    setInterval(() => DB.saveLife(), 10000);
    setInterval(() => Cloud.sync(), 30000);
    setTimeout(() => Cloud.sync(), 4000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.onPause();
      else this.onResume();
    });
    window.addEventListener('pagehide', () => { Game.save(); DB.saveLife(); });

    this.booted = true;
    playBtn.classList.remove('disabled');
    note.textContent = isNew ? 'A new town of real people awaits!' : `Welcome back to ${Game.s.town || 'your town'}! · ${Life.livingCount} citizens · ${Life.dateStr(Life.month())}`;
    const play = () => this.start(isNew);
    playBtn.onclick = play;
    document.getElementById('title').addEventListener('click', e => { if (e.target.id !== 'btn-play') play(); });
  },

  start(isNew) {
    if (this.started || !this.booted) return;
    this.started = true;
    Audio2.init();
    Audio2.play('unlock');
    document.getElementById('title').classList.add('out');
    setTimeout(() => document.getElementById('title').remove(), 600);
    if (isNew) {
      UI._afterName = () => {
        if (!Game.s.life.founded) Game.s.life.founded = Game.s.town;
        this.showFounders(() => {
          UI.toast('Watch your citizens live, work, buy land and build. You only approve, tax and help.', '🏛️');
          const th = Game.townHall();
          if (th) Render.centerOn(th.gx + 1, th.gy + 2);
        });
      };
      UI.askTownName(true);
    } else {
      if (this.founded) this.showFounders();
      else if (!Game.s.seen8) { Game.s.seen5 = Game.s.seen6 = Game.s.seen7 = Game.s.seen8 = true; setTimeout(() => UI.showWhatsNew(), 1200); }
    }
  },

  showFounders(after) {
    const ps = [...Life.people.values()].slice(0, 4);
    for (const p of ps) if (p.ev[0]) p.ev[0][1] = 'Arrived as one of the founders of ' + (Game.s.town || 'the town');
    const fn = Life.news.find(n => n.t === 'found');
    if (fn) fn.txt = `${Life.listNames(ps)} founded ${Game.s.town || 'the town'}. A new story begins!`;
    UI._founderAfter = after;
    UI.showModal(`<div class="ribbon">Meet your founders</div>
      <p>Every citizen of ${esc(Game.s.town || 'your town')} is a real person. These four will marry, raise families, work, pay taxes, buy land and build homes and businesses with their own money — all by themselves.</p>
      <div class="founders">${ps.map(p => `<button class="founder" data-act="founderOpen" data-id="${p.id}"><img src="${UI.portrait(p, 96)}" alt=""><b>${esc(p.fn)}</b><small>${esc(p.ln)} · ${Life.age(p)}</small></button>`).join('')}</div>
      <p style="font-size:13px">⏳ 1 year = 6 minutes · adults at 20 (2 h) · life ≈ 80 years (8 h).<br>You are the government: approve or reject their plans, set taxes and help the poor from the treasury.</p>
      <div class="actions"><button class="btn btn-green btn-xl" data-act="foundersOk">Let's grow!</button></div>`, false);
  },

  async resetGame() {
    Game.reset();
    await DB.wipe();
    Game.s = null;
    location.reload();
  },

  onPause() { if (Game.s) { Game.save(); DB.saveLife(); } Audio2.suspend(); },
  onResume() { Audio2.resume(); },
  onBack() { return UI.onBack(); },
};

Object.assign(UI.acts, {
  foundersOk() { UI.closeModal(); const f = UI._founderAfter; UI._founderAfter = null; if (f) f(); },
  founderOpen(d) { UI.closeModal(); const f = UI._founderAfter; UI._founderAfter = null; if (f) f(); UI.nav = []; UI.openCitizen(+d.id); },
});

window.MRB = MRB;
window.addEventListener('load', () => MRB.boot());
