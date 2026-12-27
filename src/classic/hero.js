import { agility, attack, damage, move, cast } from './combat.js';
import { map, quote, options, spells, value } from './catalog.js';
import { random, emit } from '../core/events.js';
import { DT, distSq, bearing, confine } from '../core/geometry.js';

export const inside = (a, b, r) => distSq(a, b) <= r * r;
export function nearest(s, u, max, prefer = false) {
  let closest,
    best = Infinity;
  for (const e of s.units) {
    if (e.team === u.team || e.hp <= 0) continue;
    const d = distSq(e, u);
    if (d > max * max) continue;
    const score = d - (prefer && e.elite ? 1e8 : 0);
    if (score < best) {
      best = score;
      closest = e;
    }
  }
  return closest;
}
export function refresh(s) {
  const p = s.units[0],
    base = map[s.hero],
    has = (k) => Number(s.items.includes(k)),
    n = s.level - 1,
    r = s.rank;
  const v = (k) => value(k, r[k]),
    all = r.Aamk * 2 + 10 * has('I0AY'),
    pair = has('I095'),
    san = pair + has('I08H'),
    yas = pair + has('I08G');
  p.str = base.STR + n * base.STRplus + all + 16 * san + s.flesh;
  p.agility = base.AGI + n * base.AGIplus + all + 16 * yas + 10 * has('I044');
  p.int = base.INT + n * base.INTplus + all + 10 * has('I08O');
  const hp = Math.round(150 + 19 * p.str + 200 * has('I0AY')),
    mp = Math.round(13 * p.int + 250 * has('I0MI') + 150 * has('I0AY'));
  if (p.hp > 0) p.hp = Math.min(hp, p.hp + hp - p.maxHp);
  p.mana = Math.min(mp, p.mana + mp - p.maxMana);
  p.maxHp = hp;
  p.maxMana = mp;
  p.armor = 5 * has('I047') + 6 * has('I08O') + p.agility * 0.14;
  p.resist = v('A06D') / 100;
  p.regen = (p.ranged ? 1.5 : 7) + p.str * 0.1 + 6 * has('I099');
  p.recharge = (12 + p.int * 0.6) * (1 + 1.5 * has('I099'));
  p.speed = (base.spd + 50 * has('I0GJ') + 55 * has('I0MI')) * 0.6 * (1 + yas * 0.1 + pair * 0.06);
  p.power =
    29 +
    n * 3 +
    has('I099') * 65 +
    has('I048') * 21 +
    (has('I0GJ') + has('I0BE')) * 24 +
    has('I08O') * 22 +
    10 * san +
    6 * pair;
  p.haste = 80 * has('I0BE') + 15 * yas + pair;
  p.maim = !!san;
  p.chill =
    v('A026') && s.ice ? { mana: 4, heroTime: 1.5, time: 2, fraction: v('A026') / 100 } : null;
  p.aura = v('A2O2') / 100;
  p.proximity = v('A0VC') ? { range: 200, bonus: v('A0VC') } : null;
  p.critical = v('A00K') ? { chance: v('A00K') / 100, multiplier: 2 } : null;
  p.field = v('A0N5') ? { range: 600, fraction: v('A0N5') / 100 } : null;
}
export function buy(s, id) {
  const q = quote(s, id);
  if (!q || q.full || s.gold < q.price || s.result) return false;
  s.gold -= q.price;
  s.items = s.items.filter((i) => !q.parts.includes(i)).concat(id);
  if (id === 'I0AP') s.bottle = 3;
  refresh(s);
  emit(s, 'bought', s.units[0], { id });
  return true;
}
export function sell(s, id) {
  if (!s.items.includes(id) || s.result || id === 'I0AP') return false;
  const p = s.units[0],
    hp = p.hp,
    mana = p.mana;
  s.items = s.items.filter((i) => i !== id);
  s.gold += Math.floor(map[id].gold / 2);
  refresh(s);
  p.hp = Math.min(p.maxHp, hp);
  p.mana = Math.min(p.maxMana, mana);
  if (id === 'I08O') delete p.status.mail;
  if (id === 'I0GJ') delete p.status.phase;
  return true;
}
export function learn(s, id) {
  if (!s.pending || !options(s).includes(id)) return false;
  s.rank[id] = (s.rank[id] || 0) + 1;
  s.pending = false;
  refresh(s);
  emit(s, 'learn', s.units[0], { id, ultimate: map[s.hero].spells[3] === id });
  return true;
}
export function ability(s, id) {
  const n = s.rank[id],
    v = value(id, n),
    a = map[id],
    up = s.items.includes('I0AY');
  const spell = {
    op: spells[id][1],
    cooldown: (a.cd[n - 1] || 0) * (id === 'A020' ? 0.72 : 0.38),
    mana: Math.ceil((a.cost[n - 1] || 0) * 0.34),
  };
  switch (id) {
    case 'A05G':
      return { ...spell, radius: 125, dps: v, time: 5 };
    case 'A047':
      return { ...spell, radius: 230, fraction: v / 100, time: 25 };
    case 'A0M1':
      return {
        ...spell,
        range: 240,
        radius: 230,
        interval: 0.18,
        count: v + (up ? 3 : 0),
        damage: 220,
        cooldown: up ? 24 : spell.cooldown,
      };
    case 'A2WF':
      return { ...spell, range: 450, width: 230, push: 225, time: v };
    case 'A2O2':
      return { ...spell, time: 30 };
    case 'A020':
      return { ...spell, range: 390, radius: 250, count: v, damage: [85, 100, 115, 145][n - 1] };
    case 'A2WQ':
      return { ...spell, range: 400, damage: v, delay: 0.16, stun: 0.28 };
    case 'A29G':
      return { ...spell, damage: up ? [440, 540, 640][n - 1] : v };
    case 'A0E2':
      return { ...spell, cooldown: up ? 4 : spell.cooldown, threshold: v + (up ? 50 : 0) };
    default:
      return spell;
  }
}
export function use(s, id, manual = false) {
  const p = s.units[0],
    n = s.rank[id];
  if (manual && id === 'A0FL' && s.bite) {
    const victim = s.units.find((u) => u.id === s.bite.id);
    if (victim) delete victim.status.stun;
    s.bite = null;
    return true;
  }
  if (
    !n ||
    !map[s.hero].spells.includes(id) ||
    p.hp <= 0 ||
    p.status.stun ||
    p.status.jumping ||
    p.status.silence ||
    s.bite
  )
    return false;
  const spell = ability(s, id),
    { op, mana, cooldown } = spell,
    v = value(id, n);
  if (!op || p.cd[op] > s.tick) return false;
  if (op === 'ice') {
    if (manual) {
      s.ice = !s.ice;
      refresh(s);
    }
    return manual;
  }
  if (op === 'rot') {
    if (manual) s.rotMode = (s.rotMode + 1) % 3;
    return manual;
  }
  if (p.mana < mana) return false;
  let t;
  switch (op) {
    case 'spin':
      if (!manual && !nearest(s, p, 120)) return false;
      break;
    case 'ward':
      if (!manual && p.hp > p.maxHp * 0.76) return false;
      break;
    case 'jump':
      if (p.status.immunity) return false;
      t = nearest(s, p, 240, true);
      break;
    case 'gust':
      t = nearest(s, p, manual ? 450 : 132);
      if (!t) return false;
      emit(s, 'gust', p, { angle: bearing(p, t) });
      break;
    case 'global': {
      const targets = s.units.filter((e) => e.team === 2 && e.kind === 'hero' && e.hp > 0);
      if (!targets.length) return false;
      for (const e of targets) emit(s, 'lightning', e);
      break;
    }
    case 'aura':
      if (!manual && !nearest(s, p, 360)) return false;
      break;
    case 'arc':
    case 'bolt':
      t = nearest(s, p, spell.range, op === 'bolt');
      break;
    default: {
      if (op === 'call') {
        if (!nearest(s, p, 150)) return false;
        p.status.call = Math.round(v * 60);
        for (const e of s.units)
          if (e.team === 2 && inside(e, p, 150)) e.status.taunt = p.status.call;
      } else if (op === 'hunger') {
        t = nearest(s, p, 420, true);
        if (!t || t.status.hunger) return false;
      } else if (op === 'cull') {
        t = s.units
          .filter(
            (e) =>
              e.team === 2 && e.hp > 0 && inside(p, e, 105) && (manual || e.hp <= spell.threshold),
          )
          .sort((a, b) => Number(b.elite) - Number(a.elite) || distSq(p, a) - distSq(p, b))[0];
        if (!t) return false;
      } else if (op === 'hook') {
        const aim = nearest(s, p, 450 + n * 50, true);
        if (!aim || (!manual && inside(p, aim, 84))) return false;
        const angle = bearing(p, aim),
          dx = Math.cos(angle),
          dy = Math.sin(angle);
        let best = Infinity;
        for (const e of s.units) {
          if (e.team !== 2 || e.hp <= 0) continue;
          const x = e.x - p.x,
            y = e.y - p.y,
            d = x * dx + y * dy;
          if (d > 0 && d <= 451 + n * 50 && d < best && Math.abs(x * dy - y * dx) < e.r + 10) {
            t = e;
            best = d;
          }
        }
        if (!t) return false;
      } else if (op === 'bite') {
        t = nearest(s, p, 104, true);
        if (!t) return false;
      } else return false;
      p.mana -= mana;
      p.cd[op] = s.tick + Math.round(cooldown * 60);
      emit(s, 'cast', p, { id: p.id, op });
      if (t?.blockInterval && !(t.cd.block > s.tick) && op !== 'hook') {
        t.cd.block = s.tick + 900;
        emit(s, 'block', t);
        return true;
      }
      if (op === 'hunger') {
        t.status.hunger = 600;
        t.slow = 0.12;
        t.status.chill = 600;
      }
      if (op === 'hook') {
        emit(s, 'hook', p, { x2: t.x, y2: t.y });
        damage(s, p, t, v, 'pure');
        t.pull = 12;
        t.status.stun = 15;
      } else if (op === 'bite') {
        t.status.stun = 180;
        s.bite = { id: t.id, end: s.tick + 180 };
      } else if (op === 'cull') {
        const execute = t.hp <= spell.threshold;
        damage(s, p, t, execute ? t.hp : [150, 250, 300][n - 1], 'pure');
        emit(s, 'execute', t);
        if (!t.hp) {
          p.status.haste = 360;
          p.cd.cull = s.tick + 12;
        }
      }
      return true;
    }
  }
  return cast(s, p, spell, t);
}
function passives(s, p) {
  const has = (k) => s.items.includes(k);
  if (has('I0GJ') && !(p.cd.phase > s.tick)) {
    p.status.phase = 240;
    p.cd.phase = s.tick + 480;
  }
  if (has('I0MI') && !(p.cd.boots > s.tick) && p.mana <= p.maxMana - 135) {
    p.mana += 135;
    p.cd.boots = s.tick + 1254;
    emit(s, 'mana', p);
  }
  if (s.bottle && p.hp < p.maxHp - 135 && !p.status.drink) {
    p.status.drink = 180;
    s.bottle--;
  }
  p.hp = Math.min(p.maxHp, p.hp + (p.regen + (p.status.drink ? 45 : 0)) * DT);
  p.mana = Math.min(p.maxMana, p.mana + (p.recharge + (p.status.drink ? 70 / 3 : 0)) * DT);
  if (has('I0AP') && !s.bottle && !p.status.drink) s.items = s.items.filter((i) => i !== 'I0AP');
  const r = s.rank;
  if (r.A0S1 && s.tick % 15 === 0)
    for (const e of s.units) if (e.status.hunger) damage(s, p, e, value('A0S1', r.A0S1) / 4);
  if (r.A06K) {
    // Don't spend health clearing a lone creep that will die to the next attack.
    const crowd = s.units.filter((e) => e.team === 2 && e.hp > 0 && inside(p, e, 125));
    p.rot =
      s.rotMode === 1 ||
      (s.rotMode === 0 &&
        p.hp > p.maxHp * 0.19 &&
        (crowd.length > 1 || crowd[0]?.elite || crowd[0]?.hp > p.power + p.str));
    if (p.rot && s.tick % 12 === 0) {
      const hit = value('A06K', r.A06K) / 5;
      for (const e of s.units)
        if (e.team === 2 && inside(e, p, 125)) {
          damage(s, p, e, hit);
          e.status.chill = 20;
          e.slow = 0.27;
        }
      damage(s, p, p, hit * 0.14);
    }
  }
  if (s.bite) {
    const target = s.units.find((e) => e.id === s.bite.id);
    if (!target?.hp || p.status.stun || s.tick >= s.bite.end) {
      if (target) delete target.status.stun;
      s.bite = null;
    } else if (s.tick % 12 === 0) {
      const up = has('I0AY'),
        hit = damage(s, p, target, (value('A0FL', r.A0FL) + (up ? p.str : 0)) / 5);
      if (up) p.hp = Math.min(p.maxHp, p.hp + hit);
      emit(s, 'bite', target);
    }
  }
}
function strike(s, p) {
  if (p.next > s.tick || p.status.jumping || p.status.stun || s.bite) return;
  const e = nearest(s, p, p.ranged ? map[s.hero].range * 0.58 : 96);
  if (!e) return;
  const agi = agility(s, p),
    stat = s.hero === 'Hmbr' ? p.int : ['Opgh', 'U00F'].includes(s.hero) ? p.str : agi;
  const hit = attack(s, p, e, (p.power + stat) * (p.status.double ? 2 : 1));
  if (!hit) return;
  p.next =
    s.tick +
    Math.round(
      (p.status.immunity ? 45 : 33) / (1 + (agi + p.haste) / 100) / (p.status.haste ? 1.4 : 1),
    );
  p.swing = s.tick + 9;
  p.left = e.x < p.x;
  emit(s, p.ranged ? 'arrow' : 'slash', p, { x2: e.x, y2: e.y, ice: !!p.chill });
  if (p.maim && random(s) < (s.items.includes('I095') ? 0.16 : 0.15)) {
    e.status.chill = 180;
    e.slow = 0.32;
  }
  if (s.items.includes('I099')) {
    for (const other of s.units)
      if (
        other.team === 2 &&
        other !== e &&
        inside(other, e, 125) &&
        (e.x - p.x) * (other.x - p.x) + (e.y - p.y) * (other.y - p.y) > 0
      )
        damage(s, p, other, hit * 0.35, 'physical');
    emit(s, 'cleave', e, { angle: bearing(p, e) });
  }
  if (s.items.includes('I0BE') && random(s) < 0.25) {
    const seen = new Set();
    let last = p,
      t = e;
    while (t && seen.size < 8) {
      emit(s, 'arc', last, { x2: t.x, y2: t.y });
      damage(s, p, t, 150);
      seen.add(t.id);
      last = t;
      t = s.units.find((u) => u.team === 2 && u.hp > 0 && !seen.has(u.id) && inside(u, last, 220));
    }
  }
}
export function act(s, x, y) {
  const p = s.units[0];
  if (p.hp <= 0) {
    s.bite = null;
    return;
  }
  passives(s, p);
  const taunt = s.units.find((e) => e.team === 2 && e.status.call && p.status.taunt);
  if (taunt) {
    x = taunt.x - p.x;
    y = taunt.y - p.y;
  }
  p.walk = !!(x || y) && !s.bite && !p.status.root && !p.status.stun;
  if (p.walk) {
    const boost =
      (p.status.phase ? 1.16 : 1) *
      (p.status.haste ? 1.4 : 1) *
      (s.units.some((u) => u.status.hunger) ? 1.12 : 1);
    move(s, p, x, y, p.speed * boost, DT);
    confine(p);
    if (x && !(p.swing > s.tick)) p.left = x < 0;
  }
  if (s.auto && s.tick % 6 === 0) {
    const ids = map[s.hero].spells;
    for (const i of [3, 0, 1, 2]) if (use(s, ids[i])) break;
  }
  strike(s, p);
}
