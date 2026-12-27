import { start, step } from '../src/classic/run.js';
import { heroes, map, options } from '../src/classic/catalog.js';
import { buy, learn } from '../src/classic/hero.js';
import { distSq } from '../src/core/geometry.js';
const priority = {
  Nbbc: [0, 2, 1],
  Nbrn: [2, 0, 1],
  Hmbr: [0, 2, 1],
  Opgh: [2, 0, 1],
  U00F: [1, 0, 2],
};
for (const duration of [90, 600])
  for (const hero of Object.keys(heroes)) {
    if (process.env.HERO && hero !== process.env.HERO) continue;
    for (let seed = 1; seed <= Number(process.argv[2] || 1); seed++) {
      const s = start(hero, duration, seed),
        p = s.units[0];
      const shop = [
        ...new Set([
          ...(!p.ranged ? ['I0AP'] : []),
          heroes[hero][3],
          hero === 'Hmbr' ? 'I0AY' : 'I0BE',
          'I095',
          'I08O',
          ...(hero === 'Nbrn' ? ['I0GJ'] : ['I0AY']),
          ...(p.ranged ? [] : ['I099']),
        ]),
      ];
      let ult = 0,
        first = 0;
      while (!s.result && s.tick < (duration + 60) * 60) {
        if (s.pending) {
          if (!first) first = s.tick / 60;
          const choices = options(s);
          const id =
            [3, ...priority[hero]]
              .map((i) => map[hero].spells[i])
              .find((k) => choices.includes(k)) || 'Aamk';
          if (!learn(s, id)) throw Error('No upgrades');
          if (!ult && map[hero].spells[3] === id) ult = s.tick / 60;
        }
        if (shop.length && buy(s, shop[0])) shop.shift();
        const boss = s.units.find((u) => u.elite && u.hp);
        const a = (s.tick / 60) * 0.8;
        let x = 200 * Math.cos(a),
          y = 175 * Math.sin(a);
        const target = s.drops[0] || s.rune || boss;
        if (target) {
          const reach = s.drops.length || s.rune ? 0 : p.ranged ? 180 : 54;
          x = target.x + Math.cos(a) * reach;
          y = target.y + Math.sin(a) * reach;
        } else if (!p.ranged) {
          const t = s.units
            .filter((u) => u.team === 2)
            .sort((a, b) => distSq(p, a) - distSq(p, b))[0];
          if (t && distSq(p, t) < 160000) {
            x = t.x;
            y = t.y;
          }
        }
        step(s, process.env.IDLE ? 0 : x - p.x, process.env.IDLE ? 0 : y - p.y);
        s.events.length = 0;
      }
      console.log(
        duration,
        hero,
        s.result,
        Math.round(s.tick / 60),
        'lv',
        s.level,
        'first',
        first.toFixed(1),
        'ult',
        ult.toFixed(1),
        'kills',
        s.kills,
        s.eliteKills,
        'items',
        s.items.length,
        'hp',
        Math.round(p.hp),
      );
    }
  }
