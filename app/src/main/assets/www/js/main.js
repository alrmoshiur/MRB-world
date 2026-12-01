/* MRB World — boot, main loop, lifecycle. */
'use strict';

const MRB = {
  started: false,

  boot() {
    const canvas = document.getElementById('game');
    const isNew = !Game.load();
    if (isNew) Game.newState();
    Render.init(canvas);
    World.init();
    Input.init(canvas);
    UI.init();
    Render.syncCitizens();
    Audio2.soundOn = Game.s.settings.sound;
    Audio2.musicOn = Game.s.settings.music;

    // focus camera on the town
    const th = Game.s.buildings.find(b => b.type === 'barn');
    if (th) Render.centerOn(th.gx + 4, th.gy + 5, false);

    const loop = ts => { try { Render.frame(ts); } catch (e) { console.error(e); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);

    setInterval(() => Game.save(), 5000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { Game.save(); Audio2.suspend(); } else Audio2.resume();
    });
    window.addEventListener('pagehide', () => Game.save());

    const note = document.getElementById('title-note');
    note.textContent = isNew ? 'A new island awaits!' : `Welcome back to ${Game.s.town || 'your town'}!`;
    const play = () => this.start(isNew);
    document.getElementById('btn-play').onclick = play;
    document.getElementById('title').addEventListener('click', e => { if (e.target.id !== 'btn-play') play(); });
  },

  start(isNew) {
    if (this.started) return;
    this.started = true;
    Audio2.init();
    Audio2.play('unlock');
    document.getElementById('title').classList.add('out');
    setTimeout(() => document.getElementById('title').remove(), 600);
    if (isNew) {
      UI._afterName = () => {
        UI.toast('Tap the golden wheat to harvest it!', '🌾');
        const f = Game.s.buildings.find(b => b.type === 'field' && b.crop);
        if (f) Render.centerOn(f.gx + 1, f.gy);
        setTimeout(() => { if (Game.dailyAvailable()) UI.openDaily(); }, 4000);
      };
      UI.askTownName(true);
    } else {
      const ready = Game.s.buildings.filter(b => b.type === 'field' && Game.fieldState(b) === 'ready').length;
      if (ready) UI.toast(`${ready} field${ready > 1 ? 's are' : ' is'} ready to harvest!`, '🌾');
      if (Game.dailyAvailable()) setTimeout(() => UI.openDaily(), 700);
    }
  },

  resetGame() {
    Game.reset();
    Game.s = null;
    location.reload();
  },

  onPause() { Game.save(); Audio2.suspend(); },
  onResume() { Audio2.resume(); },
  onBack() { return UI.onBack(); },
};

window.MRB = MRB;
window.addEventListener('load', () => MRB.boot());
