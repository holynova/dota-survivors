// No implicit character, skill loadout or unit substitution. Callers supply the
// combatants, their classifications, spell parameters and world-unit scale.
import { DT, distSq, clamp } from '../core/geometry.js';
import { random, emit } from '../core/events.js';

const within = (a, b, r) => distSq(a, b) <= r * r;
const alive = (e) => e.hp > 0 && !e.removed;
const opponent = (a, b) => a.team !== b.team && alive(b);
const creature = (e) => !['building', 'ward', 'mechanical'].includes(e.kind);
function closest(units, p, r) {
  let best = null,
    dist = r * r;
  for (const e of units) {
    const d = distSq(p, e);
    if (d <= dist && (!best || d < dist || e.id < best.id)) {
      best = e;
      dist = d;
    }
  }
  return best;
}
function duration(seconds) {
  return Math.round(seconds / DT);
}
function expire(unit, status, ticks) {
  unit.status[status] = Math.max(unit.status[status] || 0, ticks, 1);
}
export function addUnit(s, data) {
  const { team, kind, x, y, hp } = data;
  if (!kind || team == null || ![x, y, hp].every(Number.isFinite) || hp <= 0)
    throw new TypeError('缺少阵营、单位分类、位置或生命值');
  const unit = {
    mana: 0,
    maxMana: data.mana ?? 0,
    maxHp: hp,
    agility: 0,
    ...data,
    id: s.uid++,
    cd: {},
    status: {},
  };
  s.units.push(unit);
  return unit;
}
export function encounter(units, seed = 1) {
  const s = {
    tick: 0,
    uid: 1,
    rng: seed >>> 0,
    events: [],
    drops: [],
    effects: [],
    units: [],
    carry: 0,
  };
  for (const data of units) addUnit(s, data);
  return s;
}
// Drops expire on the world clock even if no one has picked them up yet.
export function pickUp(s, hero, drop, reach) {
  if (
    !alive(hero) ||
    hero.kind !== 'hero' ||
    hero.revival ||
    !s.units.includes(hero) ||
    !s.drops.includes(drop) ||
    !(reach >= 0) ||
    !within(hero, drop, reach) ||
    drop.expires <= s.tick
  )
    return false;
  s.drops.splice(s.drops.indexOf(drop), 1);
  hero.revival = { expires: drop.expires, delay: drop.delay };
  emit(s, 'pickup', hero, { id: hero.id, item: drop.id });
  return true;
}
const magicBlocked = (u) => u.magicImmune || u.status.immunity > 0;
export function damage(s, from, to, amount, type = 'magic') {
  if (!alive(to) || to.status.invulnerable || (type === 'magic' && magicBlocked(to))) return 0;
  if (type === 'magic') amount *= 1 - (to.resist || 0);
  const dealt = Math.min(to.hp, Math.max(0, amount));
  to.hp -= dealt;
  emit(s, 'damage', to, { id: to.id, source: from.id, amount: dealt, damageType: type });
  if (dealt > 0) delete to.status.recovering;
  if (!to.hp) {
    if (to.revival && to.revival.expires > s.tick) {
      to.reviveAt = s.tick + to.revival.delay;
      delete to.revival;
      emit(s, 'reviving', to, { id: to.id, at: to.reviveAt });
    } else {
      emit(s, 'death', to, { id: to.id, source: from.id });
      if (to.dropOnDeath) {
        const { lifetime, delay } = to.dropOnDeath;
        const item = {
          id: s.uid++,
          x: to.x,
          y: to.y,
          expires: s.tick + duration(lifetime),
          delay: duration(delay),
        };
        s.drops.push(item);
        emit(s, 'drop', to, { item: item.id });
      }
    }
  }
  return dealt;
}
function restore(s, source, target, amount) {
  const value = Math.min(target.maxHp - target.hp, amount);
  if (value <= 0) return;
  target.hp += value;
  emit(s, 'heal', target, { id: target.id, source: source.id, amount: value });
}
export function agility(s, u) {
  const passive = u.proximity;
  const close =
    passive &&
    s.units.some((e) => opponent(u, e) && e.kind === 'hero' && within(e, u, passive.range));
  return u.agility + (passive && !close ? passive.bonus : 0);
}
export function auraBonus(s, u) {
  if (!u.ranged) return 0;
  let bonus = 0;
  for (const ally of s.units) {
    if (!ally.aura || !alive(ally) || ally.team !== u.team) continue;
    if (u.kind === 'hero' || ally.status.aura)
      bonus = Math.max(bonus, agility(s, ally) * ally.aura);
  }
  return bonus;
}
export function move(s, u, x, y, speed, dt) {
  if (!alive(u) || u.status.stun || u.status.root || u.status.jumping) return;
  const k = (speed * dt * (u.status.chill ? 1 - u.slow : 1)) / Math.max(1, Math.hypot(x, y));
  u.x += x * k;
  u.y += y * k;
}
export function attack(s, u, to, power) {
  if (
    !alive(u) ||
    u.status.stun ||
    !opponent(u, to) ||
    to.status.invulnerable ||
    !s.units.includes(to) ||
    !s.units.includes(u)
  )
    return false;
  if (to.kind === 'ward') return damage(s, u, to, to.hp, 'physical');
  const crit = u.critical && random(s) < u.critical.chance;
  const arrow = u.chill;
  if (arrow && u.mana >= arrow.mana && !magicBlocked(to) && creature(to)) {
    u.mana -= arrow.mana;
    to.status.chill = duration(to.kind === 'hero' ? arrow.heroTime : arrow.time);
    to.slow = clamp(arrow.fraction, 0, 1);
  }
  const hit = damage(
    s,
    u,
    to,
    (power + auraBonus(s, u)) * (crit ? u.critical.multiplier : 1),
    'physical',
  );
  if (hit && u.bash && alive(to) && random(s) < u.bash.chance && !magicBlocked(to)) {
    damage(s, u, to, u.bash.damage);
    expire(to, 'stun', duration(u.bash.time));
  }
  return hit;
}

function jump(s, u, effect) {
  const { spell } = effect;
  const enemies = s.units.filter(
    (e) =>
      opponent(u, e) &&
      creature(e) &&
      !e.hidden &&
      !e.status.invulnerable &&
      within(u, e, spell.radius),
  );
  const target = effect.first ?? enemies[Math.floor(random(s) * enemies.length)];
  effect.first = null;
  if (!target) {
    effect.left = 0;
    return;
  }
  emit(s, 'jump', u, { x2: target.x, y2: target.y, source: u.id, target: target.id });
  u.x = target.x;
  u.y = target.y;
  const execute = target.kind === 'creep' && !target.ancient;
  damage(s, u, target, execute ? target.hp : spell.damage, 'physical');
  effect.left--;
  effect.next = s.tick + Math.max(1, duration(spell.interval));
}
function spin(s, u, effect) {
  const { spell } = effect;
  for (const e of s.units) {
    if (opponent(u, e) && creature(e) && within(u, e, spell.radius))
      damage(s, u, e, spell.dps * DT);
  }
}
const verbs = new Set([
  'spin',
  'ward',
  'jump',
  'arc',
  'bolt',
  'global',
  'gust',
  'aura',
  'stomp',
  'net',
  'heal',
]);
const targeted = new Set(['jump', 'arc', 'bolt', 'net', 'heal']);
export function cast(s, u, spell, target) {
  const op = spell.op;
  if (!verbs.has(op) || !alive(u) || u.status.stun || u.status.silence || u.status.jumping)
    return false;
  const required = {
    spin: ['radius', 'dps', 'time'],
    ward: ['radius', 'fraction', 'time'],
    jump: ['range', 'radius', 'damage', 'count', 'interval'],
    arc: ['range', 'radius', 'count', 'damage'],
    bolt: ['range', 'damage', 'delay', 'stun'],
    global: ['damage'],
    gust: ['range', 'width', 'push', 'time'],
    aura: ['time'],
    stomp: ['radius', 'time', 'damage'],
    net: ['range', 'time'],
    heal: ['range', 'amount'],
  };
  if (required[op].some((k) => !Number.isFinite(spell[k]) || spell[k] <= 0)) return false;
  if (('count' in spell && !Number.isInteger(spell.count)) || !s.units.includes(u)) return false;
  const cost = spell.mana ?? 0;
  if (
    !Number.isFinite(cost) ||
    cost < 0 ||
    !Number.isFinite(spell.cooldown ?? 0) ||
    (spell.cooldown ?? 0) < 0
  )
    return false;
  if (u.mana < cost || u.cd[op] > s.tick) return false;
  if (targeted.has(op)) {
    if (!target || !s.units.includes(target) || !alive(target) || !within(u, target, spell.range))
      return false;
    if (op === 'heal') {
      if (target.team !== u.team || target.hp === target.maxHp) return false;
    } else if (
      !opponent(u, target) ||
      !creature(target) ||
      target.hidden ||
      target.status.invulnerable
    )
      return false;
  }
  if (op === 'gust' && (!target || !distSq(u, target))) return false;
  u.mana -= cost;
  u.cd[op] = s.tick + duration(spell.cooldown ?? 0);
  emit(s, 'cast', u, { id: u.id, op });
  if (targeted.has(op) && op !== 'heal' && target.blockInterval && !(target.cd.block > s.tick)) {
    target.cd.block = s.tick + duration(target.blockInterval);
    emit(s, 'block', target, { id: target.id, source: u.id });
    return true;
  }
  const enemies = s.units.filter((e) => opponent(u, e) && creature(e) && !e.status.invulnerable);
  // A passive proc belongs to a cast, never to each hit or bounce.
  if (u.field) {
    for (const e of enemies)
      if (within(u, e, u.field.range)) damage(s, u, e, e.hp * u.field.fraction);
  }
  if (op === 'arc') {
    let origin = u,
      next = target;
    const seen = new Set();
    while (next && seen.size < spell.count) {
      seen.add(next.id);
      emit(s, 'arc', origin, { x2: next.x, y2: next.y, id: next.id });
      damage(s, u, next, spell.damage);
      origin = next;
      next = closest(
        enemies.filter((e) => alive(e) && !seen.has(e.id) && !e.hidden),
        origin,
        spell.radius,
      );
    }
  } else if (op === 'bolt') {
    s.effects.push({
      op,
      source: u.id,
      target: target.id,
      spell,
      at: s.tick + duration(spell.delay),
    });
  } else if (op === 'global') {
    for (const e of enemies) if (e.kind === 'hero' && !e.hidden) damage(s, u, e, spell.damage);
  } else if (op === 'jump') {
    const effect = { op, source: u.id, spell, left: spell.count, first: target };
    jump(s, u, effect);
    if (effect.left) {
      const ticks = Math.max(1, duration(spell.interval)) * effect.left;
      expire(u, 'jumping', ticks);
      expire(u, 'invulnerable', ticks);
      s.effects.push(effect);
    }
  } else if (op === 'spin') {
    expire(u, 'immunity', duration(spell.time));
    s.effects.push({ op, source: u.id, spell, until: s.tick + duration(spell.time) });
  } else if (op === 'ward') {
    const ward = addUnit(s, { team: u.team, kind: 'ward', x: u.x, y: u.y, hp: 1 });
    s.effects.push({ op, source: ward.id, spell, until: s.tick + duration(spell.time) });
  } else if (op === 'aura') {
    expire(u, 'aura', duration(spell.time));
  } else if (op === 'gust') {
    const len = Math.sqrt(distSq(u, target)),
      dx = (target.x - u.x) / len,
      dy = (target.y - u.y) / len;
    for (const e of enemies) {
      const along = (e.x - u.x) * dx + (e.y - u.y) * dy;
      const across = (e.y - u.y) * dx - (e.x - u.x) * dy;
      if (magicBlocked(e) || along < 0 || along > spell.range || Math.abs(across) > spell.width / 2)
        continue;
      const shift = spell.push * (1 - along / spell.range);
      e.x += dx * shift;
      e.y += dy * shift;
      expire(e, 'silence', duration(spell.time));
    }
  } else if (op === 'net') {
    if (!magicBlocked(target)) expire(target, 'root', duration(spell.time));
  } else if (op === 'stomp') {
    for (const e of enemies) {
      if (magicBlocked(e) || !within(u, e, spell.radius)) continue;
      damage(s, u, e, spell.damage);
      expire(e, 'stun', duration(spell.time));
    }
  } else if (op === 'heal') restore(s, u, target, spell.amount);
  return true;
}

function step(s) {
  s.tick++;
  s.drops = s.drops.filter((item) => item.expires > s.tick);
  for (const e of s.units) {
    if (e.reviveAt && e.reviveAt <= s.tick) {
      e.hp = e.maxHp;
      e.mana = e.maxMana;
      e.status = {};
      delete e.reviveAt;
      emit(s, 'revive', e, { id: e.id });
    }
    if (e.revival && s.tick >= e.revival.expires) {
      delete e.revival;
      e.status.recovering = duration(5);
    }
    if (e.status.recovering && alive(e)) {
      e.hp = Math.min(e.maxHp, e.hp + (e.maxHp * DT) / 5);
      e.mana = Math.min(e.maxMana, e.mana + (e.maxMana * DT) / 5);
    }
    for (const key of Object.keys(e.status)) if (--e.status[key] <= 0) delete e.status[key];
  }
  const healing = new Map();
  s.effects = s.effects.filter((effect) => {
    const { op, spell, source, until } = effect;
    const u = s.units.find((e) => e.id === source);
    if (!u || (!alive(u) && op !== 'bolt')) return false;
    if (op === 'bolt') {
      if (s.tick < effect.at) return true;
      const e = s.units.find((unit) => unit.id === effect.target);
      if (e && alive(e) && damage(s, u, e, spell.damage) > 0) {
        emit(s, 'lightning', e);
        expire(e, 'stun', Math.max(1, duration(spell.stun)));
      }
      return false;
    }
    if (op === 'jump') {
      if (s.tick >= effect.next) jump(s, u, effect);
      if (!effect.left) {
        delete u.status.jumping;
        delete u.status.invulnerable;
      }
      return effect.left > 0;
    }
    if (op === 'spin') spin(s, u, effect);
    if (op === 'ward') {
      for (const e of s.units) {
        if (e.team !== u.team || !alive(e) || !creature(e) || !within(u, e, spell.radius)) continue;
        if ((healing.get(e)?.fraction ?? 0) < spell.fraction)
          healing.set(e, { u, fraction: spell.fraction });
      }
      if (s.tick >= until) u.removed = true;
    }
    return s.tick < until;
  });
  for (const [e, { u, fraction }] of healing)
    if (alive(e)) restore(s, u, e, e.maxHp * fraction * DT);
  s.units = s.units.filter((e) => e.kind !== 'ward' || alive(e));
}
export function advanceEncounter(s, dt) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  s.carry += dt;
  while (s.carry + 1e-10 >= DT) {
    s.carry = Math.max(0, s.carry - DT);
    step(s);
  }
}
