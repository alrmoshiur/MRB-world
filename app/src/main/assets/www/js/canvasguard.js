/* MRB World — roads and buildings never go blank.
   Every road tile, building and texture is drawn once into its own small
   canvas and reused. On Android the WebView can throw those canvases away
   when memory runs low or the app comes back from the background; the game
   then drew empty pictures and the roads seemed to vanish. Now the game
   checks a road picture every few seconds (and after coming back) and, if
   the pictures were lost, simply draws them all again. */
'use strict';

const CanvasGuard = {
  probe: null,
  /** forget every cached picture: they are redrawn as soon as they are needed */
  flush(why) {
    Sprites.cache = {};
    Sprites.emojiCache = {};
    if (typeof Render !== 'undefined' && Render.makeTextures) { try { Render.makeTextures(); } catch (e) { console.error(e); } }
    if (typeof UI !== 'undefined') UI.thumbs = {};
    this.lastFlush = Date.now();
    console.warn('pictures redrawn:', why);
  },
  /** is the cached road picture still there? (reads one pixel of a tiny copy) */
  intact() {
    const spr = Sprites.cache && Object.keys(Sprites.cache).find(k => k.startsWith('road'));
    if (!spr) return true;
    const s = Sprites.cache[spr];
    if (!s || !s.canvas || !s.canvas.width) return false;
    if (!this.probe) { this.probe = document.createElement('canvas'); this.probe.width = this.probe.height = 4; }
    const ctx = this.probe.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, 4, 4);
    try {
      ctx.drawImage(s.canvas, 0, 0, s.canvas.width, s.canvas.height, 0, 0, 4, 4);
      const d = ctx.getImageData(0, 0, 4, 4).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
      return false;
    } catch (e) { return true; }
  },
  check(why) {
    if (!this.intact()) this.flush(why || 'lost');
  },
};
window.CanvasGuard = CanvasGuard;

(function wireGuard() {
  setInterval(() => { if (!document.hidden) CanvasGuard.check('check'); }, 12000);
  // after the app was in the background, look again right away
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    setTimeout(() => CanvasGuard.check('resume'), 300);
    if (Date.now() - hiddenAt > 60000) setTimeout(() => CanvasGuard.check('resume-long'), 1500);
  });
  // the main canvas tells us when the graphics memory was reset
  const c = document.getElementById('game');
  if (c) {
    c.addEventListener('contextlost', () => { CanvasGuard.lost = true; });
    c.addEventListener('contextrestored', () => { CanvasGuard.lost = false; CanvasGuard.flush('context restored'); });
  }
  // the half-size copies used when zoomed out are kept on each picture: drop them with the pictures
})();
