import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TALENTS,
  createGame,
  advance,
  choose,
  restoreGame,
  stats,
  DT,
  drainEvents,
} from '../src/core/index.js';
import { spawn } from '../src/core/enemies.js';

function awakened(id) {
  const hero = TALENTS[id].hero;
  const s = createGame({ hero, mode: 'trial', seed: 409 });
  s.enemies = [];
  for (let n = 2; n <= 6; n++) {
    s.xp = s.xpNext;
    advance(s, DT);
    if (n < 6) choose(s, s.choices[0].id);
  }
  assert.equal(s.choices.length, 3);
  assert.ok(s.choices.every((c) => c.hero === hero));
  assert.equal(choose(s, 'main'), false);
  const loaded = restoreGame(s);
  assert.ok(loaded);
  assert.ok(choose(loaded, id));
  assert.equal(loaded.talent, id);
  assert.ok(drainEvents(loaded).find((e) => e.type === 'awaken'));
  assert.deepEqual(restoreGame(loaded), loaded);
  return loaded;
}

test('level six offers exactly three unique specializations per hero and persists the choice', () => {
  for (const id of Object.keys(TALENTS)) {
    const s = awakened(id);
    assert.equal(choose(s, id), false);
    assert.equal(restoreGame({ ...s, talent: 'bogus' }), null);
    s.xp = s.xpNext;
    advance(s, DT);
    assert.ok(s.choices.every((c) => !TALENTS[c.id]));
  }
});
function probe(id, attacks = 3, input = {}) {
  const s = awakened(id);
  const e = spawn(s, 'brute', { x: 90, y: 0 });
  e.hp = e.maxHp = 1e5;
  s.player.attacks = attacks;
  s.player.charge = 100;
  advance(s, DT, input);
  return s;
}
test('sword branches add a post-dash volley, low-life speed or a four-hit meteor', () => {
  const s = awakened('spin');
  advance(s, 0.23, { x: 1, dash: true });
  assert.equal(s.events.filter((e) => e.type === 'shot' && e.kind === 'shard').length, 12);
  const l = awakened('lion');
  const interval = stats(l).interval;
  l.player.hp = 40;
  assert.ok(stats(l).interval < interval * 0.7);
  assert.ok(probe('comet').events.find((e) => e.type === 'meteor'));
});
test('frost branches leave ice on dodge, fire a piercing shot or project two copies', () => {
  assert.ok(probe('winter', 0, { dash: true }).enemies[0].freeze > 1.9);
  assert.ok(probe('needle', 2).projectiles.some((e) => e.kind === 'needle' && e.pierce >= 100));
  assert.equal(probe('echo').events.filter((e) => e.type === 'echo').length, 2);
});
test('storm branches extend the ultimate, add permanent spirits or pull enemies', () => {
  assert.equal(probe('spear', 0, { ult: true }).player.strikes, 9);
  const pact = awakened('pact');
  assert.equal(pact.summons.length, 4 + pact.skills.main);
  const s = awakened('vortex');
  s.player.attacks = 3;
  spawn(s, 'brute', { x: 30, y: 0 });
  const mob = spawn(s, 'brute', { x: 200, y: 0 });
  const elite = spawn(s, 'reaver', { x: 410, y: 0 });
  advance(s, DT);
  assert.ok(mob.x < 150);
  assert.ok(elite.x > 400);
});
