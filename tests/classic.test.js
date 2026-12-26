import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encounter,
  cast,
  attack,
  move,
  advanceEncounter,
  agility,
  auraBonus,
  pickUp,
} from '../src/classic/combat.js';
const unit = (x, opts = {}) => ({ team: 2, kind: 'creep', x, y: 0, hp: 1000, ...opts });
const arena = (...foes) => encounter([unit(0, { kind: 'hero', team: 1, mana: 200 }), ...foes]);
const close = (v, n) => assert.ok(Math.abs(v - n) < 0.0001, v + ' != ' + n);
test('持续伤害跟随施法者，魔免仍承受普通攻击', () => {
  const s = arena(unit(90), unit(300));
  const [a, b, c] = s.units;
  assert.ok(cast(s, a, { op: 'spin', radius: 100, dps: 80, time: 5 }));
  cast(s, b, { op: 'stomp', radius: 150, time: 1, damage: 20 });
  assert.equal(a.hp, 1000);
  attack(s, b, a, 50);
  assert.equal(a.hp, 950);
  advanceEncounter(s, 2);
  move(s, a, 1, 0, 300, 1);
  advanceEncounter(s, 4);
  close(b.hp, 840);
  close(c.hp, 760);
  assert.equal(a.status.immunity, undefined);
});
test('范围治疗按最大生命计算，多个守卫不叠加，攻击可摧毁，时间到消失', () => {
  const s = arena(unit(20)),
    [a, b] = s.units;
  a.hp = 500;
  const spell = { op: 'ward', radius: 500, time: 25, fraction: 0.02 };
  cast(s, a, spell);
  cast(s, a, spell);
  advanceEncounter(s, 1);
  close(a.hp, 520);
  for (const w of s.units.slice(2)) attack(s, b, w, 1);
  advanceEncounter(s, 1);
  close(a.hp, 520);
  assert.equal(s.units.length, 2);
  cast(s, a, { ...spell, time: 2 });
  advanceEncounter(s, 3);
  close(a.hp, 560);
  assert.equal(s.units.length, 2);
});
test('跳斩随目标移动，普通兵和远古单位分开结算，斩击间无敌，存读后时序相同', () => {
  const s = arena(unit(90), unit(110, { ancient: true })),
    [a, b, c] = s.units;
  cast(s, a, { op: 'jump', range: 120, radius: 200, count: 3, damage: 200, interval: 0.4 }, b);
  assert.equal(b.hp, 0);
  assert.equal(a.x, b.x);
  attack(s, c, a, 100);
  assert.equal(a.hp, 1000);
  advanceEncounter(s, 0.39);
  assert.equal(c.hp, 1000);
  const saved = JSON.parse(JSON.stringify(s));
  advanceEncounter(s, 0.41);
  advanceEncounter(saved, 0.41);
  assert.deepEqual(s, saved);
  assert.equal(c.hp, 600);
  assert.equal(a.x, c.x);
  assert.equal(a.status.invulnerable, undefined);
});
test('同一次弹射不重复命中，当前生命百分比只在施法时结算一次', () => {
  const s = arena(unit(600), unit(850), unit(1100), unit(1620)),
    [a, b, c, d, e] = s.units;
  a.field = { range: 1200, fraction: 0.05 };
  const spell = { op: 'arc', range: 850, radius: 500, damage: 85, count: 5, cooldown: 1.75, mana: 20 };
  b.hp = 600;
  assert.ok(cast(s, a, spell, b));
  assert.deepEqual([b.hp, c.hp, d.hp, e.hp], [485, 865, 865, 1000]);
  assert.equal(cast(s, a, spell, b), false);
  assert.equal(a.mana, 180);
  advanceEncounter(s, 1.75);
  assert.ok(cast(s, a, spell, b));
  close(b.hp, 375.75);
});
test('全图伤害只命中可见的非魔免敌方英雄，普通野怪和友军不受伤', () => {
  const s = arena(
    unit(10),
    unit(8500, { kind: 'hero' }),
    unit(250, { kind: 'hero', hidden: true }),
    unit(180, { kind: 'hero', magicImmune: true })
  );
  cast(s, s.units[0], { op: 'global', damage: 225 });
  assert.deepEqual(
    s.units.map((e) => e.hp),
    [1000, 1000, 775, 1000, 1000]
  );
});
test('单体法术延迟生效，超距、缺参和法力不足均不扣费', () => {
  const s = arena(unit(800)),
    [a, b] = s.units;
  const spell = { op: 'bolt', range: 700, delay: 0.25, stun: 0.01, damage: 100, mana: 150 };
  assert.equal(cast(s, a, spell, b), false);
  b.x = 500;
  assert.equal(cast(s, a, { ...spell, damage: undefined }, b), false);
  assert.equal(cast(s, a, spell, b), true);
  assert.equal(cast(s, a, spell, b), false);
  assert.equal(a.mana, 50);
  advanceEncounter(s, 0.24);
  assert.equal(b.hp, 1000);
  advanceEncounter(s, 0.01);
  assert.equal(b.hp, 900);
  assert.ok(b.status.stun);
});
test('普通兵贴脸不关闭敏捷加成，敌方英雄进入范围才失去加成，光环不重复加成', () => {
  const s = arena(unit(20), unit(430, { kind: 'hero' }), unit(40, { team: 1, ranged: true })),
    [a, , c, d] = s.units;
  Object.assign(a, { agility: 20, ranged: true, proximity: { range: 400, bonus: 40 }, aura: 0.18 });
  assert.equal(agility(s, a), 60);
  close(auraBonus(s, a), 10.8);
  assert.equal(auraBonus(s, d), 0);
  cast(s, a, { op: 'aura', time: 30 });
  close(auraBonus(s, d), 10.8);
  close(auraBonus(s, a), 10.8);
  c.x = 300;
  assert.equal(agility(s, a), 20);
  close(auraBonus(s, d), 3.6);
  advanceEncounter(s, 30);
  assert.equal(auraBonus(s, d), 0);
});
test('减速箭刷新时长不叠加减速，没蓝改为普通攻击，暴击只放大物理伤害', () => {
  const s = arena(unit(100)),
    [a, b] = s.units;
  Object.assign(a, {
    mana: 24,
    chill: { mana: 12, heroTime: 1.5, time: 7, fraction: 0.15 },
    critical: { chance: 1, multiplier: 2 },
  });
  attack(s, a, b, 15);
  advanceEncounter(s, 2);
  attack(s, a, b, 15);
  assert.equal(b.hp, 940);
  assert.equal(a.mana, 0);
  advanceEncounter(s, 5);
  move(s, b, 1, 0, 100, 1);
  assert.equal(b.x, 185);
  advanceEncounter(s, 2);
  attack(s, a, b, 15);
  move(s, b, 1, 0, 100, 1);
  assert.equal(b.x, 285);
});
test('风波只推开方向内的单位，越近击退越远，沉默阻止施法但不禁普攻', () => {
  const s = arena(unit(100), unit(800), unit(-70), unit(120, { y: 180 })),
    [a, b, c, d, e] = s.units;
  cast(s, a, { op: 'gust', range: 900, width: 250, push: 350, time: 3 }, b);
  assert.ok(b.x - 100 > c.x - 800);
  assert.equal(d.x, -70);
  assert.equal(e.x, 120);
  assert.equal(b.hp, 1000);
  assert.equal(cast(s, b, { op: 'net', range: 700, time: 2 }, a), false);
  assert.ok(attack(s, b, a, 10));
  advanceEncounter(s, 3);
  assert.ok(cast(s, b, { op: 'net', range: 700, time: 2 }, a));
  move(s, a, 1, 0, 100, 1);
  assert.equal(a.x, 0);
  advanceEncounter(s, 2);
  move(s, a, 1, 0, 100, 1);
  assert.equal(a.x, 100);
});
test('中立单位的践踏限制移动和攻击，治疗只对受伤友军生效', () => {
  const s = arena(unit(40), unit(80)),
    [a, b, c] = s.units;
  cast(s, b, { op: 'stomp', radius: 100, time: 2, damage: 25 });
  assert.equal(a.hp, 975);
  assert.equal(attack(s, a, b, 40), false);
  advanceEncounter(s, 2);
  attack(s, a, b, 40);
  const spell = { op: 'heal', amount: 30, range: 120 };
  assert.equal(cast(s, c, spell, a), false);
  assert.ok(cast(s, c, spell, b));
  assert.equal(b.hp, 990);
});
test('单体法术抵挡独立冷却，范围伤害仍然命中，重击可打断攻击', () => {
  const s = arena(
      unit(60, { kind: 'boss', blockInterval: 15, bash: { chance: 1, time: 1.65, damage: 50 } })
    ),
    [a, b] = s.units;
  const spell = { op: 'bolt', range: 700, delay: 0.25, stun: 0.01, damage: 100, mana: 50 };
  cast(s, a, spell, b);
  advanceEncounter(s, 0.25);
  assert.equal(b.hp, 1000);
  assert.equal(a.mana, 150);
  cast(s, a, spell, b);
  advanceEncounter(s, 0.3);
  assert.equal(b.hp, 900);
  attack(s, b, a, 10);
  assert.equal(a.hp, 940);
  assert.ok(a.status.stun);
  advanceEncounter(s, 14.45);
  cast(s, a, spell, b);
  advanceEncounter(s, 0.25);
  assert.equal(b.hp, 900);
  cast(s, a, { op: 'stomp', time: 1, radius: 100, damage: 20 });
  assert.equal(b.hp, 880);
});
test('击败目标后必须靠近拾取，死亡后原地满血满蓝复活一次，复活不算击杀', () => {
  const s = arena(unit(50, { dropOnDeath: { lifetime: 300, delay: 3 } }), unit(100));
  const [a, b, c] = s.units;
  a.mana = 2;
  attack(s, a, b, 1100);
  const drop = s.drops[0];
  assert.equal(pickUp(s, a, drop, 20), false);
  assert.equal(pickUp(s, a, drop, 60), true);
  assert.equal(pickUp(s, a, drop, 60), false);
  attack(s, c, a, 1200);
  advanceEncounter(s, 2.99);
  assert.equal(a.hp, 0);
  assert.equal(s.events.filter((e) => e.type === 'death').length, 1);
  advanceEncounter(s, 0.01);
  assert.deepEqual([a.x, a.y, a.hp, a.mana], [0, 0, 1000, 200]);
  attack(s, c, a, 1200);
  advanceEncounter(s, 4);
  assert.equal(a.hp, 0);
});
test('复活物品以掉落时刻为准，过期回复会被伤害打断', () => {
  const s = arena(unit(50, { dropOnDeath: { lifetime: 300, delay: 3 } }), unit(100));
  const [a, b, c] = s.units;
  attack(s, a, b, 1100);
  advanceEncounter(s, 299);
  assert.ok(pickUp(s, a, s.drops[0], 60));
  a.hp = 400;
  advanceEncounter(s, 1.1);
  assert.ok(a.hp > 400);
  assert.equal(a.revival, undefined);
  attack(s, c, a, 20);
  const hp = a.hp;
  advanceEncounter(s, 3);
  assert.equal(a.hp, hp);
});
