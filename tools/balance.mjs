// Offline deterministic smoke runs. This bot reads only public battle state,
// never changes player stats and does not simulate human reaction or win rates.
import { pathToFileURL } from 'node:url';
import {
  HEROES,
  createGame,
  advance,
  shop,
  buy,
  confirmEvolution,
  choose,
  drainEvents,
} from '../src/core/index.js';
import { distSq, bearing, inZone, radial, TAU } from '../src/core/geometry.js';

function aim(s) {
  const p = s.player;
  const threats = s.zones.filter((z) => z.left < 0.58 && inZone(p, z));
  const elite = s.enemies.find((e) => e.boss) || s.enemies.find((e) => e.elite);
  let a = s.time * 0.78 + Math.PI * 0.5;
  // Keep orbiting the middle, but take fights against elites or collect runes.
  const home = bearing(p, { x: 0, y: 0 });
  if (p.x ** 2 + p.y ** 2 > 420 ** 2) a = home;
  const rune = s.drops.find(
    (d) => d.kind !== 'xp' && (d.kind !== 'heal' || p.hp < p.maxHp * 0.65) && distSq(p, d) < 280 ** 2
  );
  if (rune) a = bearing(p, rune);
  if (elite) {
    const radius = s.hero === 'ember' ? 85 : 155;
    a =
      bearing(p, elite) +
      Math.max(0, Math.min(Math.PI, ((2 - Math.sqrt(distSq(p, elite)) / radius) * Math.PI) / 2));
  }
  if (threats.length) {
    for (let i = 0; i < 12; i++) {
      const test = a + (TAU * i) / 12;
      const goal = { ...radial(p, test, 135), r: p.r };
      if (threats.every((z) => !inZone(goal, z))) {
        a = test;
        break;
      }
    }
  }
  return {
    x: Math.cos(a),
    y: Math.sin(a),
    dash: threats.length > 0,
    ult: !elite || distSq(p, elite) < 280 ** 2,
  };
}

export function simulate({ hero, mode, seed, policy = 'move', route = '' }) {
  const s = createGame({ hero, mode, seed });
  const result = {
    hero,
    mode,
    seed,
    policy,
    firstLevel: null,
    firstItem: null,
    evolution: null,
    upgrades: 0,
    phase2: null,
    peak: 0,
    lowHp: 100,
    casts: 0,
    samples: [],
  };
  let sample = mode === 'trial' ? 10 : 60;
  let bought = false;
  const time = () => Math.round(s.time * 10) / 10;
  while (['playing', 'levelup', 'evolution'].includes(s.status)) {
    if (s.status === 'levelup') {
      result.firstLevel ??= time();
      choose(s, s.choices.find((c) => c.recommended).id);
      continue;
    }
    if (s.status === 'evolution') {
      result.evolution ??= time();
      result.upgrades++;
      confirmEvolution(s);
      continue;
    }
    if (s.gold >= 30 && !bought && policy !== 'poor' && policy !== 'idle') {
      const choices = shop(s);
      const path = choices.find((r) => r.id === route && !r.owned);
      const wants = (i) => (path ? path.id === i.id || path.parts.includes(i.id) : i.recommended);
      const item = choices.find((i) => i.canBuy && wants(i));
      if (item) {
        if (!buy(s, item.id)) throw new Error('invalid purchase');
        result.firstItem ??= time();
        continue;
      }
      bought = s.items.length === 6 && !choices.some((i) => i.parts && i.canBuy);
    }
    advance(s, 0.2, policy === 'idle' ? {} : policy === 'turret' ? { ult: true } : aim(s));
    for (const e of drainEvents(s)) {
      if (e.type === 'phase') result.phase2 = time();
      if (e.type === 'ult') result.casts++;
    }
    result.peak = Math.max(result.peak, s.enemies.length);
    result.lowHp = Math.min(result.lowHp, Math.ceil((100 * s.player.hp) / s.player.maxHp));
    if (s.time >= sample) {
      result.samples.push([
        time(),
        s.kills,
        s.level,
        s.enemies.length,
        s.taken,
        Math.round(s.player.hp),
      ]);
      sample += mode === 'trial' ? 10 : 60;
    }
  }
  const boss = s.enemies.find((e) => e.boss);
  return {
    ...result,
    status: s.status,
    time: time(),
    level: s.level,
    kills: s.kills,
    taken: Math.round(s.taken),
    hp: Math.round(s.player.hp),
    boss: boss ? Math.ceil((100 * boss.hp) / boss.maxHp) : null,
    gold: s.gold,
    items: s.items,
    cause: s.cause,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const modes = process.env.MODE ? [process.env.MODE] : ['trial', 'normal'];
  const heroes = process.env.HERO ? [process.env.HERO] : Object.keys(HEROES);
  const policies = (process.env.POLICY || 'move').split(',');
  for (const policy of policies)
    for (const mode of modes)
      for (const hero of heroes) {
        for (let i = 0; i < Number(process.env.RUNS || 1); i++) {
          const seed = Number(process.env.SEED || 408) + i;
          const result = simulate({ hero, mode, policy, seed, route: process.env.ROUTE });
          if (!process.env.DETAIL) {
            for (const key of ['samples', 'firstItem', 'items', 'gold', 'casts']) delete result[key];
          }
          console.log(JSON.stringify(result));
        }
      }
}
