import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { map, heroes, options, gear } from '../src/classic/catalog.js';
import { start, spawn, step } from '../src/classic/run.js';
import { damage, advanceEncounter, agility } from '../src/classic/combat.js';
import { use, ability, buy, sell, learn, refresh } from '../src/classic/hero.js';

test('各英雄与地图技能顺序一致，物品和技能均有本地资源', () => {
  const skills = Object.keys(heroes).flatMap((k) => map[k].spells);
  assert.equal(new Set(skills).size, 20);
  assert.equal(skills.filter((id) => map[id].embedded).length, 9);
  for (const id of [
    ...Object.keys(heroes),
    ...skills,
    ...Object.keys(gear),
    'I0AW',
    'map',
    'splash',
    'lane',
    'units',
  ])
    assert(existsSync('public/dota/' + id + '.webp'), id);
  for (const id of Object.keys(gear)) assert(map[id].gold > 0 && map[id].embedded);
});
test('每位英雄能分配完 25 点，三个大招等级有门槛', () => {
  for (const id of Object.keys(heroes)) {
    const s = start(id),
      ult = map[id].spells[3];
    for (let level = 2; level <= 25; level++) {
      s.level = level;
      s.pending = true;
      const choices = options(s);
      assert.equal(choices.includes(ult), [6, 11, 16].includes(level));
      assert(!learn(s, 'missing'));
      assert(learn(s, choices[0]));
      assert(!learn(s, choices[0]));
    }
    assert.equal(s.rank.Aamk, 10);
    assert.equal(s.rank[ult], 3);
  }
});
test('六格背包满时配件仍能合成，升级时不会重复收费，鞋子互斥', () => {
  const s = start('Nbbc');
  s.gold = 50000;
  for (const id of ['I08H', 'I08G', 'I0GJ', 'I0BE', 'I08O', 'I099']) assert(buy(s, id));
  assert(!buy(s, 'I0MI'));
  assert(!buy(s, 'I0AY'));
  const gold = s.gold;
  assert(buy(s, 'I095'));
  assert.equal(s.gold, gold);
  assert.equal(s.items.length, 5);
  assert(!buy(s, 'I044'));
  assert(sell(s, 'I0GJ'));
  assert(!sell(s, 'I0GJ'));
  assert.equal(s.gold, gold + 675);
  assert(buy(s, 'I0MI'));
  assert(!buy(s, 'I0GJ'));
});
test('剑圣的神杖提高跳斩次数，魔免期间仍吃物理伤害', () => {
  const s = start('Nbbc'),
    p = s.units[0];
  s.rank.A0M1 = 1;
  assert.equal(ability(s, 'A0M1').count, 3);
  s.gold = 4200;
  assert(buy(s, 'I0AY'));
  assert.equal(ability(s, 'A0M1').count, 6);
  assert(use(s, 'A05G', true));
  assert.equal(damage(s, s.units[1], p, 80), 0);
  assert.equal(damage(s, s.units[1], p, 80, 'physical'), 80);
});
test('小黑的射手天赋只被敌方英雄压制，开光环强化近卫远程兵', () => {
  const s = start('Nbrn'),
    p = s.units[0];
  s.rank.A0VC = s.rank.A2O2 = 1;
  refresh(s);
  assert.equal(agility(s, p), p.agility + 40);
  assert.equal(s.units[1].code, 'edry');
  assert(use(s, 'A2O2', true));
  assert(p.status.aura > 0);
  spawn(s, 'Opgh', { x: 195, y: 0 });
  assert.equal(agility(s, p), p.agility);
});
test('宙斯大招不会浪费在兵线上，静电场只触发一次', () => {
  const s = start('Hmbr'),
    p = s.units[0],
    creep = s.units[1];
  s.rank.A29G = s.rank.A0N5 = 1;
  refresh(s);
  assert(!use(s, 'A29G', true));
  assert.equal(p.mana, p.maxMana);
  const axe = spawn(s, 'Opgh', { x: 240, y: 0 });
  assert(use(s, 'A29G', true));
  assert.equal(axe.hp, axe.maxHp * 0.95 - 225);
  assert.equal(creep.hp, creep.maxHp * 0.95);
});
test('斧王成功处决后可立即衔接下一次淘汰之刃', () => {
  const s = start('Opgh'),
    p = s.units[0];
  s.rank.A0E2 = 1;
  const low = spawn(s, 'ugho', { x: 40, y: 0 });
  assert(use(s, 'A0E2'));
  assert.equal(low.hp, 0);
  assert(p.status.haste);
  advanceEncounter(s, 0.21);
  spawn(s, 'ugho', { x: 40, y: 0 });
  assert(use(s, 'A0E2'));
});
test('屠夫肉钩优先抓到挡在敌方英雄前的小兵，腐烂双向扣血', () => {
  const s = start('U00F'),
    p = s.units[0];
  s.units = [p];
  s.auto = false;
  const first = spawn(s, 'ncnk', { x: 210, y: 0 }),
    boss = spawn(s, 'Opgh', { x: 320, y: 0 });
  assert(use(s, 'A06I', true));
  assert(first.pull);
  assert(!boss.pull);
  s.rank.A06K = 1;
  assert(use(s, 'A06K', true));
  assert.equal(s.rotMode, 1);
  for (let i = 0; i < 15; i++) step(s);
  assert(first.hp < first.maxHp - 90);
  assert(p.hp < p.maxHp);
});
test('肉钩预警允许侧移，肉山掉落的不朽盾能在同一局救回玩家', () => {
  const s = start('Hmbr'),
    p = s.units[0];
  s.auto = false;
  s.units = [p];
  s.next = 500;
  const pudge = spawn(s, 'U00F', { x: 305, y: 0 });
  pudge.special = 0;
  step(s);
  assert.equal(pudge.skill.op, 'hook');
  for (let i = 0; i < 50; i++) step(s, 0, 1);
  assert.equal(p.hp, p.maxHp);
  s.units = [p];
  const boss = spawn(s, 'n00L', { x: p.x, y: p.y });
  damage(s, p, boss, 5000, 'pure');
  step(s);
  assert(p.revival);
  damage(s, boss, p, 5000, 'pure');
  assert(p.reviveAt);
  s.pending = false;
  for (let i = 0; i < 180; i++) step(s);
  assert(p.hp > 0);
  assert(!p.revival);
  assert(!s.result);
});
test('固定种子模拟经序列化可从相同位置继续，升级弹窗冻结计时', () => {
  const a = start('Nbbc', 90, 42);
  for (let i = 0; i < 600 && !a.pending; i++) step(a);
  assert(a.pending);
  const b = JSON.parse(JSON.stringify(a));
  step(b);
  assert.equal(b.tick, a.tick);
  for (const s of [a, b]) {
    learn(s, options(s)[0]);
    for (let i = 0; i < 60; i++) step(s, 1, 0.1);
  }
  assert.deepEqual(a, b);
});
test('倒计时结束后必须击杀最终肉山，胜负结算均只执行一次', () => {
  const s = start('Hmbr', 90);
  s.tick = 5399;
  s.wave = 5;
  s.next = 6500;
  step(s);
  assert(!s.result);
  const boss = s.units.find((e) => e.final);
  damage(s, s.units[0], boss, 1e6, 'pure');
  step(s);
  assert.equal(s.result, 'won');
  const tick = s.tick;
  step(s);
  assert.equal(s.tick, tick);
  const fresh = start('Opgh');
  damage(fresh, fresh.units[1], fresh.units[0], 9999);
  step(fresh);
  assert.equal(fresh.result, 'lost');
});
test('腐烂不会在孤立残血兵旁空耗生命，主动中断肢解可恢复移动', () => {
  const s = start('U00F', 90),
    p = s.units[0];
  s.units = [p];
  s.next = 900;
  s.auto = false;
  const g = spawn(s, 'ugho', { x: 60, y: 0 });
  s.rank.A06K = 2;
  s.rank.A0FL = 1;
  p.next = 100;
  step(s);
  assert.equal(!!p.rot, false);
  assert(use(s, 'A0FL', true));
  assert(g.status.stun);
  assert(use(s, 'A0FL', true));
  assert(!g.status.stun);
  assert(!s.bite);
  step(s, -1, 0);
  assert(p.x < 0);
});
