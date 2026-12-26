import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEROES,
  ITEMS,
  DT,
  createGame,
  advance,
  drainEvents,
  stats,
  restoreGame,
  shop,
  buy,
  sell,
  confirmEvolution,
  choose,
} from '../src/core/index.js';
import { spawn } from '../src/core/enemies.js';
import { inZone } from '../src/core/geometry.js';
import { simulate } from '../tools/balance.mjs';

const start = (hero = 'ember') => createGame({ hero, seed: 408, mode: 'trial' });
function sandbox(hero) {
  const s = start(hero);
  s.enemies = [];
  return s;
}

test('all heroes attack and kill on the first quarter-second without input', () => {
  for (const hero of Object.keys(HEROES)) {
    const s = start(hero);
    advance(s, 0.25);
    assert.ok(s.kills > 0);
    const events = drainEvents(s);
    const action = { ember: 'slash', storm: 'chain', frost: 'shot' }[hero];
    for (const type of [action, 'kill', 'hit']) assert.ok(events.some((e) => e.type === type));
    assert.equal(s.events.length, 0);
  }
});

test('fixed stepping, queued dash, analog movement and JSON checkpoint replay', () => {
  const a = start('frost'),
    b = start('frost');
  const move = { x: 0.36, y: -0.48 };
  advance(a, 1, move);
  for (let i = 0; i < 60; i++) advance(b, DT, move);
  assert.deepEqual(a.player, b.player);
  assert.deepEqual(a.enemies, b.enemies);
  advance(a, DT / 2, { dash: true, x: 1 });
  assert.equal(a.player.dashing, 0);
  drainEvents(a);
  const restored = restoreGame(JSON.parse(JSON.stringify(a)));
  assert.ok(restored);
  for (const s of [a, restored]) {
    advance(s, DT / 2, { x: 1 });
    assert.ok(s.player.dashing > 0);
    advance(s, 0.3, { dash: true });
    assert.equal(s.events.filter((e) => e.type === 'dash').length, 1);
  }
  assert.deepEqual(restored, a);
  assert.equal(restoreGame({ ...a, player: {} }), null);
  assert.equal(restoreGame({ ...a, items: ['unknown'] }), null);
  assert.equal(restoreGame({ ...a, status: 'lost' }), null);
  assert.equal(restoreGame({ ...a, status: 'levelup' }), null);
});

test('level choices pause everything, reject stale ids and preserve excess XP', () => {
  const s = start('storm');
  s.xp = 100;
  advance(s, 2);
  assert.equal(s.status, 'levelup');
  assert.equal(s.time, DT);
  assert.equal(new Set(s.choices.map((x) => x.id)).size, 3);
  assert.equal(s.choices[0].id, 'main');
  assert.equal(s.choices.filter((c) => c.recommended).length, 1);
  const snap = JSON.stringify(s);
  advance(s, 10, { dash: true, ult: true });
  assert.equal(choose(s, 'unknown'), false);
  assert.equal(buy(s, 'blade'), false);
  assert.equal(JSON.stringify(s), snap);
  const r = restoreGame(s);
  assert.ok(choose(r, 'main'));
  assert.equal(r.summons.length, 2);
  assert.equal(r.status, 'levelup');
  assert.ok(choose(r, r.choices[0].id));
  assert.equal(r.status, 'playing');
  assert.ok(r.xp > 0);
});

test('six recipes retain components, pay once, freeze on evolution, and sell at half value', () => {
  const s = start();
  s.gold = 900;
  assert.equal(buy(s, 'cleave'), false);
  assert.equal(s.gold, 900);
  for (const i of Object.values(ITEMS).filter((i) => i.parts)) {
    assert.ok(buy(s, i.parts[0]));
    assert.equal(buy(s, i.parts[0]), false);
    if (s.items.length === 6) {
      const row = shop(s).find((x) => x.id === i.id);
      assert.equal(row.cost, 90);
      assert.ok(row.topUp);
    } else assert.ok(buy(s, i.parts[1]));
    const before = stats(s);
    assert.ok(buy(s, i.id));
    assert.equal(s.evolution, i.id);
    assert.equal(s.status, 'evolution');
    assert.equal(s.events.at(-1).type, 'evolution');
    const r = restoreGame(s);
    assert.equal(r.evolution, i.id);
    assert.equal(buy(s, i.id), false);
    assert.equal(sell(s, i.id), false);
    advance(s, 10);
    assert.equal(s.time, 0);
    assert.ok(stats(s).power >= before.power);
    assert.ok(confirmEvolution(s));
    assert.equal(confirmEvolution(s), false);
    assert.equal(shop(s).find((x) => x.id === i.id).recommended, false);
  }
  assert.equal(s.items.length, 6);
  assert.equal(s.gold, 0);
  assert.equal(s.summons.length, 2);
  assert.ok(sell(s, 'swarm'));
  assert.equal(s.gold, 75);
  assert.equal(s.summons.length, 0);
  assert.equal(sell(s, 'swarm'), false);
});

test('each recipe has its own attack effect', () => {
  for (const item of Object.values(ITEMS).filter((i) => i.parts)) {
    const s = sandbox();
    s.gold = 150;
    for (const id of [...item.parts, item.id]) assert.ok(buy(s, id));
    confirmEvolution(s);
    s.player.attacks = 5;
    const e = spawn(s, 'brute', { x: 100, y: 0 });
    e.hp = 5000;
    advance(s, DT);
    const events = drainEvents(s);
    if (item.id === 'swarm') assert.equal(s.summons.length, 2);
    else if (item.id === 'arc') assert.ok(events.some((e) => e.type === 'chain'));
    else if (item.id === 'volley')
      assert.equal(s.projectiles.filter((a) => a.kind === 'arrow').length, 2);
    else {
      const kind = { cleave: 'fire', feast: 'blood', nova: 'ice' }[item.id];
      assert.ok(events.some((e) => e.type === 'blast' && e.kind === kind));
      if (item.id === 'nova') assert.ok(e.freeze > 0);
    }
  }
});

test('body collision, damage grace time and invulnerable dash across bodies', () => {
  const s = sandbox();
  s.player.cd = 2;
  const e = spawn(s, 'grunt', { x: 34, y: 0 });
  advance(s, 0.2, { x: 1 });
  assert.equal(s.events.filter((e) => e.type === 'hurt').length, 1);
  assert.ok(s.player.x < e.x);
  advance(s, 0.2, { x: 1, dash: true });
  assert.ok(s.player.x > e.x + e.r);
  assert.equal(s.events.filter((e) => e.type === 'hurt').length, 1);
});

test('ultimates consume charge once and produce distinct effects', () => {
  for (const hero of Object.keys(HEROES)) {
    const s = start(hero);
    s.player.charge = 100;
    advance(s, 0.1, { ult: true });
    advance(s, 0.1, { ult: true });
    assert.equal(s.events.filter((e) => e.type === 'ult').length, 1);
    assert.ok(s.player.charge < 100);
    if (hero === 'ember') assert.ok(s.player.frenzy > 3);
    if (hero === 'storm') assert.ok(s.player.strikes > 0);
    if (hero === 'frost') assert.ok(s.projectiles.length >= 30);
  }
});

test('all runes collect on contact and vacuum pulls distant XP', () => {
  const s = sandbox();
  s.player.hp = 10;
  for (const kind of ['heal', 'haste', 'fury', 'vacuum', 'xp']) {
    s.drops.push({ id: s.uid++, kind, x: kind === 'xp' ? 500 : 0, y: 0, value: 1, age: 0 });
  }
  advance(s, DT);
  assert.ok(s.player.hp > 50);
  assert.ok(s.player.buffs.haste > 0 && s.player.buffs.fury > 0);
  assert.equal(s.drops.length, 1);
  assert.ok(s.drops[0].pulled);
  assert.equal(s.events.filter((e) => e.type === 'rune').length, 4);
});

test('telegraphs lock their positions, cancel on death, and use their visible bounds', () => {
  const s = sandbox();
  s.player.cd = 10;
  const e = spawn(s, 'reaver', { x: 200, y: 0 });
  e.spell = 0;
  advance(s, DT);
  assert.equal(s.zones[0].kind, 'line');
  assert.ok(inZone(s.player, s.zones[0]));
  advance(s, 0.4, { y: 1 });
  assert.ok(!inZone(s.player, s.zones[0]));
  e.hp = 0;
  advance(s, DT);
  assert.equal(s.zones.length, 0);
  const oracle = spawn(s, 'oracle', { x: 200, y: 0 });
  oracle.spell = 0;
  advance(s, DT);
  assert.equal(s.zones[0].kind, 'circle');
  assert.ok(s.projectiles.some((a) => a.hostile));
  assert.equal(inZone({ x: 0, y: 0, r: 17 }, { x: 0, y: 0, kind: 'ring', r: 185 }), false);
  assert.equal(inZone({ x: 200, y: 0, r: 17 }, { x: 0, y: 0, kind: 'ring', r: 185 }), true);
});

test('boss has two phases and a hard time limit. Terminal state is stable', () => {
  for (const win of [false, true]) {
    const s = sandbox();
    s.tick = 68 * 60 - 1;
    advance(s, DT);
    const e = s.enemies.find((e) => e.boss);
    assert.ok(e);
    e.hp = e.maxHp * 0.45;
    advance(s, DT);
    assert.equal(e.phase, 2);
    assert.equal(s.events.filter((e) => e.type === 'phase').length, 1);
    if (win) e.hp = 0;
    s.tick = s.duration * 60 - 1;
    advance(s, DT);
    assert.equal(s.status, win ? 'won' : 'lost');
    assert.equal(s.events.at(-1).type, s.status);
    const final = JSON.stringify(s);
    advance(s, 3, { ult: true });
    assert.equal(JSON.stringify(s), final);
  }
});

test('seeded trials and expeditions complete the whole loop with all three heroes', () => {
  for (const hero of Object.keys(HEROES))
    for (const mode of ['trial', 'normal']) {
      const r = simulate({ hero, mode, seed: 408 });
      assert.equal(r.status, 'won', JSON.stringify(r));
      assert.ok(r.phase2 > r.evolution && r.evolution < r.time * 0.55);
      assert.ok(r.firstLevel < 15 && r.upgrades >= 2 && r.casts > 0);
    }
});

test('a lethal hit records its source once and keeps defeat terminal', () => {
  const s = sandbox();
  s.player.hp = 1;
  s.player.cd = 2;
  spawn(s, 'hound', { x: 28, y: 0 });
  spawn(s, 'brute', { x: -28, y: 0 });
  advance(s, 2);
  assert.equal(s.status, 'lost');
  assert.equal(s.player.hp, 0);
  assert.equal(s.cause, '赤牙猎犬');
  assert.equal(drainEvents(s).filter((e) => e.type === 'lost').length, 1);
  assert.equal(restoreGame(s), null);
  assert.equal(sell(s, 'heart'), false);
});

test('late-wave saves preserve live projectiles, elite windups and rune pickup timing', () => {
  const s = sandbox('storm');
  s.tick = 44 * 60;
  s.time = 44;
  const e = spawn(s, 'oracle', { x: 275, y: 0 });
  e.spell = 0;
  advance(s, DT);
  assert.ok(s.zones.length && s.projectiles.length && s.drops.length);
  drainEvents(s);
  const copy = restoreGame(s);
  assert.ok(copy);
  for (const state of [s, copy]) advance(state, 1.4, { y: 1 });
  assert.deepEqual(copy, s);
});
