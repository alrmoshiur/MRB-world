/* MRB World — people move to town for work.
   Real towns grow mostly because people move in. When there are jobs nobody
   is doing and homes with room to rent, families from outside come to work
   here: young singles and couples with small children, with some savings.
   A happy town, many vacancies and Open Borders bring more of them.
   The town can now hold up to 4,000 living people (it was 2,500). */
'use strict';

LIFE.MAX_LIVING = 4000;

Object.assign(Life, {
  vacancies() {
    let n = 0;
    for (const s of this.jobSlots()) n += Math.max(0, s.n - (this.workers.get(s.key) || []).length);
    return n;
  },
  /** homes that rent out rooms: state housing and landlords' buildings with space */
  rentalRoom() {
    const out = [];
    for (const b of Game.s.buildings) {
      if (b.cons !== undefined || BUILDINGS[b.type].cat !== 'house' || (b.owner && !b.rental)) continue;
      const room = this.capacity(b) - this.residentsOf(b).length;
      if (room > 0) out.push([b, room]);
    }
    return out.sort((a, c) => c[1] - a[1]);
  },
  immigration() {
    const L = this.L;
    if (this.livingCount >= LIFE.MAX_LIVING * 0.95) return;
    const happy = Game.happiness();
    if (happy < 35) return;
    const jobs = this.vacancies();
    if (jobs < 2) return;
    const homes = this.rentalRoom();
    if (!homes.length) return;
    // more vacancies, a happier town and open borders bring more families
    const pull = Math.min(1, jobs / 12) * (0.6 + happy / 100) * (Game.hasPolicy && Game.hasPolicy('borders') ? 1.6 : 1);
    let families = 0;
    const max = 1 + Math.floor(this.livingCount / 250);
    while (families < max && R.rnd() < 0.35 * pull) {
      const [home, room] = homes.find(([b, r]) => r - (b._newcomers || 0) >= 1) || [];
      if (!home) break;
      const free = room - (home._newcomers || 0);
      const ln = R.pick(NAMES.last), m = this.month();
      const adult = (g, ageY, extra = {}) => this.makePerson(Object.assign({ g, fn: R.pick(NAMES[g]), ln, born: m - ageY * 12 - R.int(0, 11), home: home.id, bal: R.int(250, 1400), edu: R.rnd() < 0.3 ? 2 : R.rnd() < 0.6 ? 1 : 0 }, extra));
      const people = [];
      if (free >= 3 && R.rnd() < 0.6) {
        const h = adult('m', R.int(22, 36)), w = adult('f', R.int(20, 33));
        this.marry(h, w);
        people.push(h, w);
        const kids = Math.min(free - 2, R.int(0, 3));
        for (let i = 0; i < kids; i++) {
          const g = R.rnd() < 0.5 ? 'm' : 'f';
          const k = this.makePerson({ g, fn: R.pick(NAMES[g]), ln, born: m - R.int(1, 12) * 12, father: h.id, mother: w.id, home: home.id });
          h.kids.push(k.id); w.kids.push(k.id); people.push(k);
        }
      } else people.push(adult(R.rnd() < 0.55 ? 'm' : 'f', R.int(19, 30)));
      home._newcomers = (home._newcomers || 0) + people.length;
      for (const p of people) { this.addEv(p, `Moved to ${Game.s.town || 'town'} for work`); L.stats.immigrants = (L.stats.immigrants || 0) + 1; }
      const head = people[0];
      this.addNews('immigrant', people.length > 1 ? `The ${ln} family (${people.length}) moved to town for work. Welcome! 🧳` : `${this.name(head)} moved to town for work. Welcome! 🧳`, people.map(p => p.id));
      families++;
    }
    for (const [b] of homes) delete b._newcomers;
    if (families) this.buildIndex();
  },
});

(function wireMigration() {
  const baseApps = Life.applications;
  Life.applications = function () { baseApps.call(this); this.immigration(); };
})();
