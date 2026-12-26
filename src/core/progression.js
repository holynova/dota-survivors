import { HEROES, ITEMS, SKILLS, MASTERY, TALENTS } from './content.js';

export function random(s) {
  // Save the integer state so resumed runs have exactly the same future rolls.
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}
export function emit(s, type, pos, fields) {
  // Bound pending output for headless clients that never consume visual effects.
  if (s.events.length >= 1024) s.events.splice(0, 512);
  s.events.push({ type, x: pos.x, y: pos.y, ...fields });
}
export function drainEvents(s) {
  const events = s.events;
  s.events = [];
  return events;
}

export function stats(s) {
  const a = s.skills,
    hero = HEROES[s.hero];
  const parts = {};
  for (const id of s.items) {
    for (const part of ITEMS[id].parts || [id]) parts[part] = (parts[part] || 0) + 1;
  }
  const { blade = 0, fang = 0, wing = 0, prism = 0, heart = 0, coil = 0 } = parts;
  const haste = s.player.buffs.haste > 0;
  return {
    power:
      hero.power *
      (1 + 0.2 * a.power + 0.18 * blade + 0.1 * coil + 0.025 * (s.level - 1)) *
      (s.player.buffs.fury > 0 ? 2 : 1),
    interval:
      hero.interval /
      (1 + 0.16 * a.tempo + 0.16 * wing) /
      (s.player.frenzy > 0 ? 2 : 1) /
      (s.talent === 'lion' && s.player.hp < s.player.maxHp / 2 ? 1.45 : 1),
    reach: 1 + 0.12 * a.reach + 0.16 * prism,
    crit: 0.06 + 0.1 * a.focus + 0.12 * fang,
    regen: 0.3 + 0.8 * a.armor + heart,
    hp: hero.hp + 55 * heart + (s.level - 1) * 3,
    armor: 0.08 * a.armor,
    speed: hero.speed * (1 + 0.08 * wing + 0.06 * a.magnet) * (haste ? 1.45 : 1),
    magnet: 160 + 70 * a.magnet,
    charge: 1 + 0.25 * coil + 0.25 * a.flux,
    dashMax: 3.6 - 0.35 * a.flux,
    summons:
      (s.hero === 'storm' ? 1 + a.main : 0) +
      (s.items.includes('swarm') ? 2 : 0) +
      (s.talent === 'pact' ? 3 : 0),
  };
}

export function refresh(s) {
  const p = s.player,
    b = stats(s);
  p.hp = Math.max(1, Math.min(b.hp, p.hp + Math.max(0, b.hp - p.maxHp)));
  p.maxHp = b.hp;
  p.dashMax = b.dashMax;
  p.dashCd = Math.min(p.dashCd, p.dashMax);
  if (s.summons.length > b.summons) s.summons.length = b.summons;
  while (s.summons.length < b.summons) {
    s.summons.push({ id: s.uid++, x: p.x, y: p.y, angle: p.angle, cd: 0.2 * s.summons.length });
  }
}
const recipes = Object.values(ITEMS).filter((i) => i.parts);
export function valueOfItem(id) {
  const item = ITEMS[id];
  return item.cost + (item.parts || []).reduce((sum, key) => sum + ITEMS[key].cost, 0);
}
export function shop(s) {
  const has = (id) => s.items.includes(id);
  const missing = (i) => (i.parts || []).filter((id) => !has(id));
  const route = recipes
    .filter((i) => !has(i.id))
    .sort(
      (a, b) =>
        Number(a.hero !== s.hero) - Number(b.hero !== s.hero) || missing(a).length - missing(b).length
    )[0];
  return Object.values(ITEMS).map((item) => {
    const owned = has(item.id),
      need = missing(item);
    // A nearly complete inventory cannot hold both components of its last
    // recipe at once. At capacity allow purchasing the missing piece in place.
    const topUp = s.items.length === 6 && need.length === 1 && !owned;
    const cost = item.cost + (topUp ? ITEMS[need[0]].cost : 0);
    const reason = owned
      ? '已装备'
      : need.length && !topUp
        ? '缺少' + need.map((k) => ITEMS[k].name).join('、')
        : !item.parts && s.items.length === 6
          ? '装备栏已满'
          : s.gold < cost
            ? '还差 ' + (cost - s.gold) + ' 金'
            : '';
    return {
      ...item,
      cost,
      topUp,
      owned,
      missing: need,
      reason,
      canBuy: !reason && s.status === 'playing',
      recommended: route?.id === item.id || !!(route && !owned && route.parts.includes(item.id)),
    };
  });
}
export function buy(s, id) {
  const item = shop(s).find((i) => i.id === id);
  if (!item?.canBuy) return false;
  if (item.parts) s.items = s.items.filter((part) => !item.parts.includes(part));
  s.gold -= item.cost;
  s.items.push(id);
  refresh(s);
  if (item.parts) {
    s.evolution = id;
    s.status = 'evolution';
    emit(s, 'evolution', s.player, { item: id });
  }
  return true;
}
export function confirmEvolution(s) {
  if (s.status !== 'evolution') return false;
  s.status = 'playing';
  s.evolution = null;
  return true;
}
export function sell(s, id) {
  if (s.status !== 'playing' || !s.items.includes(id)) return false;
  s.items.splice(s.items.indexOf(id), 1);
  s.gold += Math.floor(valueOfItem(id) / 2);
  refresh(s);
  return true;
}

const priorities = {
  ember: ['main', 'tempo', 'reach', 'power', 'armor', 'focus', 'flux', 'magnet'],
  frost: ['main', 'power', 'tempo', 'focus', 'reach', 'flux', 'magnet', 'armor'],
  storm: ['main', 'power', 'focus', 'tempo', 'flux', 'reach', 'armor', 'magnet'],
};
const hints = {
  main: '强化本命招式',
  power: '提升全队输出',
  tempo: '加快装备触发',
  reach: '扩大清场范围',
  armor: '稳住生命',
  focus: '提高爆发',
  flux: '更快再次开大',
  magnet: '走位收集经验',
};
function roll(s) {
  if (s.level === 6 && !s.talent) {
    const suggested = { ember: 'comet', frost: 'echo', storm: 'pact' }[s.hero];
    return Object.values(TALENTS)
      .filter((t) => t.hero === s.hero)
      .map((t) => ({ ...t, recommended: t.id === suggested }));
  }
  const available = priorities[s.hero].filter((id) => s.skills[id] < SKILLS[id].max);
  if (s.player.hp < s.player.maxHp * 0.42 && available.includes('armor')) {
    available.splice(available.indexOf('armor'), 1);
    available.unshift('armor');
  }
  const count = Math.min(3, available.length),
    result = [];
  for (let i = 0; i < count; i++) {
    const range = i === 0 ? (s.level === 2 ? 1 : Math.min(3, available.length)) : available.length;
    const [id] = available.splice(Math.floor(random(s) * range), 1);
    result.push({
      ...SKILLS[id],
      level: s.skills[id] + 1,
      name: id === 'main' ? HEROES[s.hero].attack : SKILLS[id].name,
      desc: id === 'main' ? MASTERY[s.hero] : SKILLS[id].desc,
      recommended: i === 0,
      hint: hints[id],
    });
  }
  // A hard cap prevents the final two skill levels from producing a sparse UI.
  return result;
}

export function checkLevel(s) {
  if (s.status !== 'playing' || s.xp < s.xpNext) return;
  if (s.level >= 24) {
    s.xp = s.xpNext;
    return;
  }
  s.xp -= s.xpNext;
  s.level++;
  s.xpNext = s.mode === 'trial' ? 27 + 12 * (s.level - 1) : 18 + 10 * (s.level - 1);
  s.status = 'levelup';
  s.choices = roll(s);
  refresh(s);
  emit(s, 'levelup', s.player);
}
export function choose(s, id) {
  if (s.status !== 'levelup' || !s.choices.some((c) => c.id === id)) return false;
  if (Object.hasOwn(TALENTS, id)) {
    s.talent = id;
    emit(s, 'awaken', s.player, { talent: id });
  } else s.skills[id]++;
  s.status = 'playing';
  s.choices = [];
  refresh(s);
  s.player.invuln = Math.max(0.65, s.player.invuln);
  checkLevel(s);
  return true;
}
