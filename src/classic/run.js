import { DT, distSq, confine, clamp, bearing, radial, TAU } from '../core/geometry.js';
import { random, emit } from '../core/events.js';
import {
  encounter,
  addUnit,
  damage,
  move,
  attack,
  cast,
  advanceEncounter,
  pickUp,
} from './combat.js';
import { map, heroes, names, value } from './catalog.js';
import { act, inside, nearest, refresh } from './hero.js';
export const waves = [
  [0.13, 'Opgh'],
  [0.29, 'U00F'],
  [0.46, 'n00L'],
  [0.67, 'Opgh'],
  [0.715, 'U00F'],
  [0.87, 'n00L'],
];
export function start(hero = 'Nbbc', duration = 600, seed = Date.now()) {
  if (!Object.hasOwn(heroes, hero) || ![90, 600].includes(duration)) throw Error('Invalid match');
  const initial = map[hero].spells[hero === 'Opgh' ? 2 : 0];
  const s = encounter(
    [
      {
        team: 1,
        kind: 'hero',
        code: hero,
        x: 0,
        y: 0,
        hp: 1,
        r: 17,
        ranged: map[hero].range > 200,
      },
    ],
    seed,
  );
  Object.assign(s, {
    hero,
    duration,
    level: 1,
    rank: { [initial]: 1, Aamk: 0 },
    items: [],
    gold: 700,
    xp: 0,
    need: 8,
    kills: 0,
    eliteKills: 0,
    wave: 0,
    next: 0,
    auto: true,
    rotMode: 0,
    ice: true,
    flesh: 0,
    shots: [],
    pending: false,
  });
  refresh(s);
  if (hero === 'Nbrn')
    addUnit(s, {
      kind: 'creep',
      code: 'edry',
      team: 1,
      x: -54,
      y: 48,
      hp: 400,
      r: 12,
      ranged: true,
    });
  for (let i = 0; i < 7; i++)
    spawn(s, i === 4 ? 'unec' : 'ugho', radial(s.units[0], (i * TAU) / 7, 105 + i * 33));
  return s;
}
export const progress = (s) => Math.min(1, s.tick / (60 * s.duration));
const mobs = {
  ugho: [52, 85, 17, 13],
  unec: [48, 64, 24, 13],
  ncnk: [170, 79, 28, 21],
  ndtw: [124, 72, 19, 16],
  nfsh: [94, 74, 14, 15],
  Opgh: [730, 152, 46, 25],
  U00F: [1300, 120, 66, 26],
  n00L: [2200, 120, 85, 35],
};
export function spawn(s, code, at, final = false) {
  const p = s.units[0],
    t = progress(s),
    [base, speed, power, r] = mobs[code],
    elite = ['Opgh', 'U00F', 'n00L'].includes(code);
  if (!at) {
    for (let i = 0; i < 15; i++) {
      at = { ...radial(p, random(s) * TAU, 430 + random(s) * 165), r };
      confine(at);
      if (!inside(p, at, 345)) break;
    }
    if (inside(p, at, 300)) at = { x: p.x + (p.x > 0 ? -420 : 420), y: p.y };
  }
  const rosh = code === 'n00L';
  const hp =
    base *
    (s.duration === 90 && t < 0.36 && elite ? 0.64 : 1) *
    (1 + t * (elite ? 1.55 : 2.25) + t * t * 1.35) *
    (elite && s.duration === 90 ? 0.69 : 1) *
    (final ? 1.25 : 1);
  const e = addUnit(s, {
    ...at,
    code,
    r,
    team: 2,
    kind: rosh ? 'boss' : elite ? 'hero' : 'creep',
    hp,
    elite,
    final,
    power: power * (0.59 + t * 1.8),
    speed: speed * (1 + 0.42 * t) * (final ? 1.13 : 1),
    special: s.tick + (elite ? 15 : 60),
    next: s.tick + 32,
  });
  if (rosh)
    Object.assign(e, {
      ancient: true,
      blockInterval: 15,
      bash: { chance: 0.15, time: 0.55, damage: 32 },
      dropOnDeath: final ? null : { lifetime: 300, delay: 3 },
      resist: 0.25,
    });
  if (elite) emit(s, 'arrive', e, { code, final });
  return e;
}
function reinforcements(s) {
  const t = progress(s);
  if (s.wave < waves.length && t >= waves[s.wave][0]) {
    const id = waves[s.wave++][1];
    spawn(s, id, undefined, s.wave === waves.length);
  }
  if (s.tick < s.next || s.units.length > 85 || t === 1) return;
  const roll = random(s);
  const id =
    roll < 0.09 && t > 0.22
      ? 'nfsh'
      : roll < 0.2 && t > 0.14
        ? 'ndtw'
        : roll < 0.32 && t > 0.055
          ? 'ncnk'
          : roll < 0.5
            ? 'unec'
            : 'ugho';
  spawn(s, id);
  if (t > 0.4 && s.tick % 4 === 0) spawn(s, 'ugho');
  s.next =
    s.tick +
    Math.round(
      (40 - 25 * t) * (s.duration === 90 ? 0.78 : 1) * (1 + 0.22 * Math.sin(s.tick / 228)),
    );
}
function threaten(s, e, p, d) {
  if (e.skill) {
    const a = e.skill;
    if (e.status.silence || e.status.stun || e.status.taunt) {
      e.skill = null;
      return;
    }
    if (s.tick < a.end) return;
    e.skill = null;
    e.swing = s.tick + 14;
    if (a.op === 'hook') {
      const target = radial(e, a.angle, a.r);
      emit(s, 'hook', e, { x2: target.x, y2: target.y });
      const dx = p.x - e.x,
        dy = p.y - e.y,
        c = Math.cos(a.angle),
        sn = Math.sin(a.angle);
      if (
        Math.abs(dx * sn - dy * c) < 34 &&
        dx * c + dy * sn >= 0 &&
        d < a.r &&
        !p.status.invulnerable
      ) {
        damage(s, e, p, e.power * 1.7, 'pure');
        p.pull = 14;
        p.hooked = e.id;
        p.status.stun = 20;
      }
    } else if (a.op === 'call') {
      emit(s, 'shout', e);
      e.status.call = 120;
      if (d < a.r && !p.status.invulnerable) p.status.taunt = 108;
    } else if (a.op === 'net') {
      if (inside(p, a, 64)) {
        cast(s, e, { op: 'net', range: 480, time: 0.98 }, p);
      }
      emit(s, 'net', a);
    } else {
      cast(s, e, { op: 'stomp', radius: a.r, time: e.elite ? 0.68 : 0.45, damage: e.power * 1.1 });
      emit(s, 'smash', e, { r: a.r });
    }
    return;
  }
  if (e.status.stun || e.status.silence || e.status.taunt || s.tick < e.special) return;
  let op,
    r,
    delay = 44;
  if (e.code === 'U00F' && d < 610 && d > 120) {
    op = 'hook';
    r = 680;
    delay = 47;
  }
  if (e.code === 'Opgh' && d < 132) {
    op = 'call';
    r = 160;
    delay = 31;
  }
  if (e.code === 'n00L' && d < 175) {
    op = 'slam';
    r = e.final ? 238 : 196;
    delay = 56;
  }
  if (e.code === 'ncnk' && d < 94) {
    op = 'stomp';
    r = 115;
  }
  if (e.code === 'ndtw' && d < 318) {
    op = 'net';
    r = 64;
  }
  if (e.code === 'nfsh') {
    const ally = s.units.find(
      (u) => u.team === 2 && u.hp > 0 && u.hp < u.maxHp * 0.72 && inside(e, u, 300),
    );
    if (ally) {
      cast(s, e, { op: 'heal', range: 300, amount: 52 }, ally);
      e.special = s.tick + 170;
    }
  }
  if (op) {
    const center = op === 'net' ? p : e;
    e.skill = { op, x: center.x, y: center.y, angle: bearing(e, p), r, delay, end: s.tick + delay };
    e.special = s.tick + (e.elite ? (e.final ? 201 : 280) : 425);
  }
}
function contact(s, e, p) {
  if (e.next > s.tick || e.status.stun || p.status.invulnerable) return;
  e.swing = s.tick + 13;
  e.next = s.tick + (e.elite ? 65 : 75) + (e.status.chill ? 12 : 0);
  if (e.code === 'Opgh' && p.hp <= Math.min(190, p.maxHp * 0.16) && !e.status.silence) {
    emit(s, 'execute', p);
    damage(s, e, p, p.hp, 'pure');
    return;
  }
  if (e.code === 'U00F' && !e.status.silence && !(e.cd.bite > s.tick) && !p.status.immunity) {
    p.status.stun = 44;
    e.cd.bite = s.tick + 360;
    emit(s, 'bite', p);
  }
  const dealt = attack(s, e, p, e.power / (1 + 0.06 * (p.armor + (p.status.call ? 40 : 0))));
  if (!dealt) return;
  if (s.items.includes('I08O')) {
    if (!(p.cd.mail > s.tick)) {
      p.status.mail = 270;
      p.cd.mail = s.tick + 1020;
    }
    if (p.status.mail) damage(s, p, e, dealt, 'pure');
  }
  if (p.hp > 0 && s.rank.A0C6 && !(p.cd.helix > s.tick) && random(s) < 0.2) {
    p.cd.helix = s.tick + 18;
    emit(s, 'helix', p);
    for (const other of s.units)
      if (other.team === 2 && inside(p, other, 150))
        damage(s, p, other, value('A0C6', s.rank.A0C6), 'pure');
  }
}
function walkEnemy(s, e, p) {
  const d = Math.sqrt(distSq(e, p));
  if (e.pull) {
    e.x += (p.x - e.x) * 0.27;
    e.y += (p.y - e.y) * 0.27;
    e.pull--;
  }
  threaten(s, e, p, d);
  e.left = e.x > p.x;
  e.walk = false;
  if (e.status.stun || e.skill || !e.hp) return;
  const ranged = map[e.code].range > 250 && !e.status.taunt;
  const reach = ranged ? (e.code === 'unec' && s.tick >= (e.longShot || 0) ? 395 : 243) : e.r + 34;
  if (d > reach) {
    move(s, e, p.x - e.x, p.y - e.y, e.speed, DT);
    e.walk = !e.status.root;
  } else if (ranged) {
    if (s.tick >= e.next) {
      e.swing = s.tick + 12;
      e.next = s.tick + 129;
      e.longShot = s.tick + 300;
      s.shots.push({
        ...radial(e, 0, 0),
        id: e.id,
        power: e.power,
        angle: bearing(e, p),
        life: 86,
      });
    }
  } else contact(s, e, p);
  if (e.code === 'U00F' && d < 110 && s.tick % 15 === 0 && !e.status.silence) {
    damage(s, e, p, 11);
    e.rot = true;
  } else if (d >= 110) e.rot = false;
  if (
    e.code === 'Opgh' &&
    d < 143 &&
    e.hp < (e.lastHp ?? e.hp) &&
    !(e.cd.spin > s.tick) &&
    random(s) < 0.2
  ) {
    e.cd.spin = s.tick + 50;
    damage(s, e, p, e.power * 0.86, 'pure');
    emit(s, 'helix', e);
  }
  e.lastHp = e.hp;
}
function friend(s, u, p) {
  if (u.kind === 'ward') {
    u.code = 'o00C';
    u.r = 10;
    if (nearest(s, u, 26)) {
      const e = nearest(s, u, 26);
      attack(s, e, u, 1);
    }
    return;
  }
  const t = nearest(s, u, 320);
  u.walk = !inside(u, p, 76);
  if (u.walk) move(s, u, p.x - u.x, p.y - u.y, p.speed * 1.25, DT);
  if (t && !(u.next > s.tick)) {
    attack(s, u, t, 23 + s.level * 3);
    u.swing = s.tick + 14;
    u.next = s.tick + 40;
    u.left = t.x < u.x;
    emit(s, 'ally', u, { x2: t.x, y2: t.y });
  }
}
function separate(s, p) {
  const grid = new Map();
  for (const e of s.units) {
    if (!e.hp || e.team === 1) continue;
    const x = Math.floor(e.x / 70),
      y = Math.floor(e.y / 70);
    for (let a = x - 1; a <= x + 1; a++)
      for (let b = y - 1; b <= y + 1; b++) {
        const cell = grid.get(a + b * 100);
        if (!cell) continue;
        for (const other of cell) {
          const dx = e.x - other.x,
            dy = e.y - other.y,
            r = e.r + other.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r * r) continue;
          const d = Math.sqrt(d2) || 0.1,
            k = ((r - d) * 0.5) / d;
          if (!e.skill) {
            e.x += (dx || 0.1) * k;
            e.y += dy * k;
          }
          if (!other.skill) {
            other.x -= (dx || 0.1) * k;
            other.y -= dy * k;
          }
        }
      }
    const key = x + y * 100;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(e);
    if (p.hp && !p.status.jumping && !p.status.phase && inside(e, p, e.r + p.r)) {
      const d = Math.sqrt(distSq(e, p)) || 0.1,
        k = (e.r + p.r - d) / d,
        dx = (e.x - p.x || 0.1) * k,
        dy = (e.y - p.y) * k;
      const f = e.elite ? 0.8 : 0.42;
      if (!e.skill) {
        e.x += dx * (1 - f);
        e.y += dy * (1 - f);
      }
      p.x -= dx * f;
      p.y -= dy * f;
    }
    confine(e);
  }
  confine(p);
}
function reward(s, p) {
  const fast = s.duration === 90;
  s.units = s.units.filter((e) => {
    if (e.hp > 0 || e === p) return true;
    if (e.team === 2) {
      s.kills++;
      s.xp += (e.elite ? 10 : 1) * (fast ? 1.12 : 0.58);
      s.gold += e.elite ? 750 : fast ? 76 : 15;
      if (e.elite) {
        s.eliteKills++;
        if (p.hp) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.25);
        emit(s, 'bounty', e, { code: e.code });
      }
      if (e.final) s.bossDead = true;
      if (s.rank.A06D && e.kind === 'hero' && inside(e, p, 300)) {
        s.flesh += 2;
        refresh(s);
      }
    }
    return false;
  });
  if (p.hp <= 0) {
    if (!p.reviveAt) s.result = 'lost';
    return;
  }
  if (s.tick >= s.duration * 60 && s.bossDead) {
    s.result = 'won';
    return;
  }
  if (s.level < 25 && s.xp >= s.need) {
    s.level++;
    s.xp -= s.need;
    s.need = 6 + Math.floor(s.level * 2.6);
    s.pending = true;
    refresh(s);
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.09);
    p.mana = Math.min(p.maxMana, p.mana + p.maxMana * 0.25);
  }
}
export function step(s, x = 0, y = 0) {
  if (s.pending || s.result) return;
  advanceEncounter(s, DT);
  const p = s.units[0];
  reinforcements(s);
  if (s.tick % 60 === 0) {
    s.xp += s.duration === 90 ? 1 : 0.18;
    s.gold += s.duration === 90 ? 24 : 6;
  }
  if (p.pull) {
    const e = s.units.find((u) => u.id === p.hooked);
    if (e) {
      p.x += (e.x - p.x) * 0.23;
      p.y += (e.y - p.y) * 0.23;
    }
    p.pull--;
  }
  act(s, x, y);
  for (const e of s.units) {
    if (!p.hp || e === p || !e.hp) continue;
    if (e.team === 1) friend(s, e, p);
    else walkEnemy(s, e, p);
  }
  s.shots = s.shots.filter((q) => {
    q.x += Math.cos(q.angle) * 5.2;
    q.y += Math.sin(q.angle) * 5.2;
    if (p.hp && inside(q, p, 21)) {
      damage(s, q, p, q.power * (p.ranged ? 1 : 0.68));
      return false;
    }
    return --q.life > 0;
  });
  const interval = s.duration === 90 ? 690 : 1920;
  if (s.tick % interval === Math.round(interval * 0.65)) {
    const location = radial(p, random(s) * TAU, 162);
    s.rune = {
      ...location,
      r: 30,
      id: ['I0GX', 'I0H0', 'I0H1'][Math.floor(s.tick / interval) % 3],
    };
    confine(s.rune);
  }
  if (s.rune && p.hp && inside(p, s.rune, 44)) {
    const id = s.rune.id;
    if (id === 'I0GX') p.status.recovering = 300;
    if (id === 'I0H0') p.status.double = 600;
    if (id === 'I0H1') p.status.haste = 600;
    emit(s, 'rune', p, { id });
    s.rune = null;
  }
  if (p.hp) for (const d of [...s.drops]) pickUp(s, p, d, 53);
  separate(s, p);
  reward(s, p);
}
