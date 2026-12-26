import { ENEMIES, RUNES } from './content.js';
import { DT, TAU, radial, clamp, bearing, distSq, confine, inZone } from './geometry.js';
import { emit, random } from './progression.js';
import { hurt, heal, shoot } from './actions.js';

function entryPoint(s, radius) {
  let pos;
  for (let i = 0; i < 12; i++) {
    pos = radial(s.player, random(s) * TAU, radius);
    if (Math.abs(pos.x) < 1150 && Math.abs(pos.y) < 750) return pos;
  }
  return radial(s.player, bearing(s.player, { x: 0, y: 0 }), radius);
}

export function spawn(s, kind, pos = null) {
  const def = ENEMIES[kind],
    boss = kind === 'boss';
  const elite = boss || kind === 'oracle' || kind === 'reaver';
  const progress = Math.min(1, s.time / s.bossTime);
  const trial = s.mode === 'trial';
  const at = pos || entryPoint(s, elite ? 310 : 390 + random(s) * 105);
  const scaling = 1 + progress * (trial ? 2.5 : 4) + progress ** 2 * (trial ? 4.25 : 11);
  const hp = Math.round(
    boss
      ? trial
        ? 19500
        : 99000
      : def.hp * scaling * (elite ? 1.5 + progress + (!trial ? progress ** 2 * 2 : 0) : 1)
  );
  const e = {
    id: s.uid++,
    kind,
    x: at.x,
    y: at.y,
    angle: bearing(at, s.player),
    vx: 0,
    vy: 0,
    r: def.r,
    hp,
    maxHp: hp,
    speed: def.speed * (1 + 0.7 * progress),
    damage: Math.round(def.damage * (1 + 0.68 * progress)),
    elite,
    boss,
    phase: 1,
    flash: 0,
    slow: 0,
    freeze: 0,
    spell: elite ? 0.5 : 1 + random(s) * 2,
    pattern: 0,
    casting: 0,
  };
  confine(e);
  s.enemies.push(e);
  if (elite) emit(s, 'spawn', e, { kind });
  return e;
}
function mob(s, t) {
  const roll = random(s);
  if (t > 0.25 && roll < 0.12) return 'wisp';
  if (t > 0.15 && roll > 0.8) return 'brute';
  if (t > 0.09 && roll > 0.65 && roll < 0.75) return 'archer';
  if (t > 0.035 && roll > 0.38 && roll < 0.65) return 'hound';
  return 'grunt';
}
export function director(s) {
  const t = Math.min(1, s.time / s.bossTime);
  const wave = Math.floor(t * 9) + 1;
  if (wave !== s.wave) {
    s.wave = wave;
    emit(s, 'wave', s.player, { wave });
    if (wave === 10) spawn(s, 'boss');
    else if (wave % 2 === 0 || s.mode === 'normal') {
      const melee = wave === 2 || wave === 5 || wave === 6 || wave === 9;
      spawn(s, melee ? 'reaver' : 'oracle');
      if (wave === 8 || (wave >= 6 && s.mode === 'normal')) spawn(s, melee ? 'oracle' : 'reaver');
    }
  }
  if (s.time >= s.nextRune) {
    const kind = ['vacuum', 'haste', 'fury', 'heal'][s.runes++ % 4];
    const pos = entryPoint(s, 185);
    drop(s, pos, kind, 1);
    s.nextRune += s.mode === 'trial' ? 11 : 29;
  }
  const pace = (s.mode === 'trial' ? 2.9 : 2.2) + (s.mode === 'trial' ? 5.7 : 5.5) * t;
  const burst = 1 + 0.24 * Math.cos(t * TAU * 9);
  s.budget += pace * burst * DT * (wave === 10 ? 0.54 : 1);
  if (s.budget >= 1) {
    s.budget--;
    if (s.enemies.length < 108) spawn(s, mob(s, t));
  }
}

function warn(s, e, kind, at, r, duration, end = at, charge = false) {
  s.zones.push({
    id: s.uid++,
    kind,
    x: at.x,
    y: at.y,
    x2: end.x,
    y2: end.y,
    r,
    left: duration,
    duration,
    source: e.id,
    charge,
  });
  e.casting = Math.max(duration, e.casting);
}
function rush(s, e, p, delay, width) {
  const end = radial(e, bearing(e, p), Math.min(520, Math.sqrt(distSq(e, p)) + 115));
  end.r = e.r;
  confine(end);
  warn(s, e, 'line', e, width, delay, end, true);
}
function cast(s, e) {
  const p = s.player;
  const enraged = e.phase === 2;
  if (e.kind === 'reaver') {
    // The target line is locked for the entire windup; the leap ends at its tip.
    rush(s, e, p, 0.88, 34);
    e.spell = 3.6;
  } else if (e.kind === 'oracle') {
    warn(s, e, 'circle', p, 93, 1.15);
    const lead = { x: p.x + p.vx * 0.7, y: p.y + p.vy * 0.7 };
    if (distSq(p, lead) > 80 ** 2) warn(s, e, 'circle', lead, 67, 1.15);
    for (let i = 0; i < 8; i++) shoot(s, e, e.pattern * 0.3 + (i * TAU) / 8, 'orb', e.damage * 0.68);
    e.spell = 4.4;
  } else if (e.boss) {
    const step = e.pattern % 3;
    if (step === 0) {
      rush(s, e, p, enraged ? 0.65 : 0.95, enraged ? 47 : 40);
      if (enraged) warn(s, e, 'circle', e, 108, 0.65);
    } else if (step === 1) {
      warn(s, e, 'circle', p, 88, 0.96);
      const count = enraged ? 5 : 3;
      for (let i = 0; i < count; i++)
        warn(s, e, 'circle', radial(p, (TAU * i) / count + e.angle, 192), 62, 1.13);
    } else {
      warn(s, e, 'ring', e, 185, 0.98);
      if (enraged) warn(s, e, 'circle', e, 96, 0.98);
      const count = enraged ? 16 : 10;
      for (let i = 0; i < count; i++) shoot(s, e, e.angle + (TAU * i) / count, 'orb', e.damage * 0.55);
    }
    e.spell = enraged ? 2.25 : 3.15;
  } else {
    shoot(s, e, e.angle, 'bolt', e.damage);
    e.spell = 3.5 + random(s);
  }
  e.pattern++;
}

function resolveZones(s, b) {
  for (const z of s.zones) {
    z.left -= DT;
    if (z.left > 1e-7) continue;
    const e = s.enemies.find((unit) => unit.id === z.source);
    if (!e || e.hp <= 0) continue;
    if (inZone(s.player, z)) hurt(s, b, e.damage * 1.55, e.kind);
    if (z.charge) {
      e.x = z.x2;
      e.y = z.y2;
      e.casting = 0.4;
    }
    emit(s, 'blast', z.charge ? e : z, { kind: 'enemy', r: z.charge ? 60 : z.r });
    if (s.status === 'lost') break;
  }
  s.zones = s.zones.filter((z) => z.left > 1e-7);
}

// A sparse grid bounds separation checks during dense waves. Large enemies
// anchor the group and displace the smaller units, ordinary mobs share overlap.
function separate(s) {
  const grid = new Map();
  const cell = 96;
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    const idx = Math.floor(e.x / cell) + Math.floor(e.y / cell) * 64;
    for (let row = -1; row <= 1; row++)
      for (let col = -1; col <= 1; col++) {
        const near = grid.get(idx + row * 64 + col);
        if (!near) continue;
        for (const other of near) {
          const dist = distSq(e, other);
          const min = 0.85 * (e.r + other.r);
          if (dist >= min * min) continue;
          const d = Math.sqrt(dist) || 0.01;
          const ratio = e.elite === other.elite ? 0.5 : e.elite ? 0 : 1;
          const x = ((dist ? e.x - other.x : 0.01) / d) * (min - d);
          const y = ((e.y - other.y) / d) * (min - d);
          e.x += x * ratio;
          e.y += y * ratio;
          other.x -= x * (1 - ratio);
          other.y -= y * (1 - ratio);
        }
      }
    if (!grid.has(idx)) grid.set(idx, []);
    grid.get(idx).push(e);
  }
}

export function moveEnemies(s, b) {
  const p = s.player;
  resolveZones(s, b);
  if (p.hp <= 0) return;
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    if (e.boss && e.phase === 1 && e.hp <= e.maxHp * 0.5) {
      e.phase = 2;
      e.spell = Math.min(e.spell, 0.3);
      e.speed *= 1.22;
      e.pattern = 0;
      e.freeze = 0;
      emit(s, 'phase', e);
    }
    for (const key of ['flash', 'slow', 'freeze', 'casting', 'spell']) e[key] = Math.max(0, e[key] - DT);
    e.vx = 0;
    e.vy = 0;
    if (e.casting || e.freeze) continue;
    let d = Math.sqrt(distSq(e, p));
    if (!e.elite && d > 960) {
      Object.assign(e, entryPoint(s, 495));
      d = Math.sqrt(distSq(e, p));
    }
    const archer = e.kind === 'archer';
    e.angle = bearing(e, p);
    if (!e.spell && (e.elite || archer) && d < (e.elite ? 555 : 430)) {
      cast(s, e);
      if (e.casting) continue;
    }
    let angle = e.angle;
    let speed = e.speed * (e.slow ? (e.elite ? 0.8 : 0.57) : 1);
    if (e.kind === 'wisp') angle += Math.cos(s.time * 3.2 + e.id) * 0.88;
    if (archer || e.kind === 'oracle') {
      if (d < 130) speed *= -0.72;
      else if (d < 238) speed = 0;
    }
    if (e.elite && d > 500) speed *= 1.9;
    e.vx = Math.cos(angle) * speed;
    e.vy = Math.sin(angle) * speed;
    e.x += e.vx * DT;
    e.y += e.vy * DT;
  }
  if (s.tick % 2 === 0) separate(s);
  for (const e of s.enemies) {
    if (e.hp <= 0) continue;
    confine(e);
    if (p.dashing) continue;
    const d = distSq(p, e);
    const min = e.r + p.r;
    if (d > min * min) continue;
    if (!e.freeze && !e.casting) hurt(s, b, e.damage, e.kind);
    if (p.hp <= 0) return;
    const angle = bearing(e, p),
      delta = min - Math.sqrt(d);
    // Ordinary walking cannot tunnel through bodies. A dash ignores solidity.
    const weight = e.elite ? 0.94 : 0.62;
    const x = Math.cos(angle) * delta,
      y = Math.sin(angle) * delta;
    p.x += x * weight;
    p.y += y * weight;
    e.x -= x * (1 - weight);
    e.y -= y * (1 - weight);
    confine(p);
    confine(e);
  }
}

function drop(s, p, kind, value) {
  s.drops.push({ id: s.uid++, x: p.x, y: p.y, kind, value, age: 0, pulled: false });
}
export function reap(s, b) {
  const trial = s.mode === 'trial';
  for (const e of s.enemies) {
    if (e.hp > 0) continue;
    s.kills++;
    if (e.elite) s.elites++;
    const gold = e.elite ? (trial || s.wave === 2 ? 22 : 12) : trial ? 1 : Number(s.kills % 4 === 0);
    s.gold += gold;
    s.earned += gold;
    s.player.charge = Math.min(100, s.player.charge + (e.elite ? 10 : trial ? 0.92 : 0.65) * b.charge);
    emit(s, 'kill', e, { kind: e.kind, elite: e.elite, boss: e.boss, id: e.id });
    if (e.boss) {
      s.status = 'won';
      emit(s, 'won', e);
    } else {
      drop(s, e, 'xp', (trial ? 2 : 1) * (e.elite ? 6 : e.kind === 'brute' ? 2 : 1));
      if (e.elite || random(s) < 0.012) drop(s, e, 'heal', 1);
    }
    if (e.elite) s.zones = s.zones.filter((z) => z.source !== e.id);
  }
  s.enemies = s.enemies.filter((e) => e.hp > 0);
}

export function collect(s, b) {
  const p = s.player;
  for (const item of s.drops) {
    item.age += DT;
    const xp = item.kind === 'xp';
    const d = Math.sqrt(distSq(p, item));
    if (!item.pulled && d < (xp ? b.magnet : 54)) item.pulled = true;
    if (!item.pulled) continue;
    const speed = clamp(d * 4, 435, 1180) * DT;
    if (d > speed + 18) {
      item.x += ((p.x - item.x) * speed) / d;
      item.y += ((p.y - item.y) * speed) / d;
      continue;
    }
    if (xp) s.xp += item.value;
    else {
      if (item.kind === 'heal') heal(s, p.maxHp * 0.24);
      if (item.kind === 'vacuum') {
        for (const gem of s.drops) if (gem.kind === 'xp') gem.pulled = true;
      }
      if (item.kind === 'haste') p.buffs.haste = 9;
      if (item.kind === 'fury') p.buffs.fury = 7;
      emit(s, 'rune', item, { kind: item.kind, name: RUNES[item.kind] });
    }
    item.value = 0;
  }
  s.drops = s.drops.filter((d) => d.value > 0 && (d.pulled || d.age < (d.kind === 'xp' ? 55 : 30)));
}
