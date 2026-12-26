import { HEROES, ENEMIES } from './content.js';
import { DT, TAU, bearing, nearest, distSq, clamp, confine } from './geometry.js';
import { emit, random } from './progression.js';

export function heal(s, value, announce = true) {
  const p = s.player,
    gained = Math.min(value, p.maxHp - p.hp);
  if (gained <= 0 || p.hp <= 0) return;
  p.hp += gained;
  if (announce) emit(s, 'heal', p, { value: Math.ceil(gained) });
}
export function hurt(s, b, damage, kind) {
  const p = s.player;
  if (p.invuln > 0 || p.hp <= 0) return;
  const value = Math.round(damage * (1 - b.armor));
  s.taken += Math.min(p.hp, value);
  p.hp = Math.max(0, p.hp - value);
  p.invuln = 0.48;
  p.charge = Math.min(100, p.charge + value * 0.17 * b.charge);
  emit(s, 'hurt', p, { value, kind });
  if (!p.hp) {
    s.status = 'lost';
    s.cause = ENEMIES[kind].name;
    emit(s, 'lost', p);
  }
}

function hit(s, b, e, damage, slow = 0, freeze = 0) {
  if (e.hp <= 0) return;
  const crit = random(s) < b.crit;
  const value = Math.max(1, Math.round(damage * (crit ? 2 : 1)));
  s.damage += Math.min(e.hp, value);
  e.hp = Math.max(0, e.hp - value);
  e.flash = 0.105;
  e.slow = Math.max(e.slow, slow);
  e.freeze = Math.max(e.freeze, freeze * (e.elite ? 0.35 : 1));
  emit(s, 'hit', e, { id: e.id, kind: e.kind, value, crit });
}
function blast(s, b, at, r, damage, kind, freeze = 0) {
  emit(s, 'blast', at, { r, kind });
  let n = 0;
  for (const e of s.enemies) {
    if (e.hp <= 0 || distSq(at, e) > (r + e.r) ** 2) continue;
    hit(s, b, e, damage, kind === 'ice' ? 1.7 : 0, freeze);
    n++;
  }
  return n;
}
function arc(s, b, origin, to, n, damage) {
  let from = origin;
  const struck = new Set();
  for (let i = 0; to && i < n; i++) {
    emit(s, 'chain', from, { x2: to.x, y2: to.y });
    hit(s, b, to, damage);
    struck.add(to.id);
    from = to;
    to = nearest(s, to, 175 * b.reach, false, struck);
  }
}

export function shoot(s, from, angle, kind, damage, pierce = 1) {
  const hostile = kind === 'bolt' || kind === 'orb';
  const speed =
    kind === 'needle' ? 960 : hostile ? (kind === 'orb' ? 186 : 270) : kind === 'arrow' ? 670 : 510;
  s.projectiles.push({
    id: s.uid++,
    x: from.x,
    y: from.y,
    vx: speed * Math.cos(angle),
    vy: speed * Math.sin(angle),
    angle,
    r: hostile ? 7 : kind === 'arrow' ? 8 : 15,
    kind,
    hostile,
    damage,
    pierce,
    hit: [],
    source: hostile ? from.kind : s.hero,
    left: hostile ? 3.3 : 1.1,
  });
  emit(s, 'shot', from, { angle, kind });
}

export function moveProjectiles(s, b) {
  const p = s.player;
  for (const a of s.projectiles) {
    a.x += a.vx * DT;
    a.y += a.vy * DT;
    a.left -= DT;
    if (a.hostile) {
      if (distSq(p, a) <= (a.r + p.r) ** 2) {
        hurt(s, b, a.damage, a.source);
        a.left = 0;
      }
      if (!p.hp) break;
    } else {
      for (const e of s.enemies) {
        if (e.hp <= 0 || distSq(e, a) > (a.r + e.r) ** 2 || a.hit.includes(e.id)) continue;
        hit(s, b, e, a.damage, a.kind === 'arrow' ? 1.35 : 0);
        a.hit.push(e.id);
        if (--a.pierce <= 0) {
          a.left = 0;
          break;
        }
      }
    }
  }
  s.projectiles = s.projectiles.filter(
    (a) => a.left > 0 && Math.abs(a.x) <= 1230 && Math.abs(a.y) <= 830
  );
}

function autoAttack(s, b) {
  const p = s.player,
    hero = HEROES[s.hero];
  const target = nearest(s, p, hero.range * b.reach, true);
  if (!target) return;
  const angle = bearing(p, target),
    mastery = s.skills.main;
  p.angle = angle;
  p.face = 0.18;
  p.attacks++;
  p.cd = b.interval;
  const every = (n) => p.attacks % n === 0;
  if (s.hero === 'ember') {
    const r = hero.range * b.reach,
      width = ((222 + mastery * 26) * Math.PI) / 180;
    emit(s, 'slash', p, { r, angle, width });
    let count = 0;
    for (const e of s.enemies) {
      if (e.hp <= 0 || distSq(p, e) > (r + e.r) ** 2) continue;
      if (Math.cos(bearing(p, e) - angle) < Math.cos(width / 2)) continue;
      hit(s, b, e, b.power);
      count++;
    }
    const leech = s.talent === 'lion' && p.hp < p.maxHp / 2 ? 2 : 1;
    heal(s, (1.5 + 0.5 * mastery) * Math.min(4, count) * leech, false);
    if (s.talent === 'comet' && every(4)) {
      emit(s, 'meteor', target);
      blast(s, b, target, 145 * b.reach, b.power * 3, 'fire');
    }
    if (every(2)) {
      const n = 1 + mastery;
      for (let i = 0; i < n; i++)
        shoot(s, p, angle + 0.32 * (i - (n - 1) / 2), 'shard', b.power * 0.72, 6);
    }
  } else if (s.hero === 'frost') {
    if (s.talent === 'needle' && every(3)) shoot(s, p, angle, 'needle', 4 * b.power, 108);
    if (s.talent === 'echo' && every(4)) {
      for (const side of [-1, 1]) {
        const ghost = {
          x: p.x - Math.sin(angle) * 71 * side,
          y: p.y + Math.cos(angle) * 71 * side,
          r: p.r,
        };
        confine(ghost);
        const aim = bearing(ghost, target);
        emit(s, 'echo', ghost, { angle: aim });
        for (const j of [-1, 0, 1]) shoot(s, ghost, aim + j * 0.16, 'arrow', b.power, 4);
      }
    }
    const n = 3 + mastery;
    for (let i = 0; i < n; i++) {
      const spread = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.185;
      shoot(s, p, angle + spread, 'arrow', b.power, 3 + mastery);
    }
  } else {
    if (s.talent === 'vortex' && every(4)) {
      for (const e of s.enemies) {
        if (e.elite || distSq(target, e) > (210 * b.reach) ** 2) continue;
        const old = { x: e.x, y: e.y };
        e.x += (target.x - e.x) * 0.6;
        e.y += (target.y - e.y) * 0.6;
        confine(e);
        emit(s, 'pull', old, { x2: e.x, y2: e.y });
      }
      blast(s, b, target, 98 * b.reach, b.power * 1.7, 'storm');
    }
    arc(s, b, p, target, 4 + mastery, b.power);
  }

  // Items trigger once per attack, even with multiple projectiles or chain hits.
  for (const id of s.items) {
    if (id === 'cleave' && every(2)) {
      blast(s, b, target, 123 * b.reach, b.power * 1.45, 'fire');
      for (const side of [-1, 1]) shoot(s, target, angle + side * 1.25, 'shard', 0.72 * b.power, 5);
    } else if (id === 'feast' && every(3)) {
      const drained = blast(s, b, p, 205 * b.reach, b.power * (2.4 - (1.25 * p.hp) / p.maxHp), 'blood');
      heal(s, Math.min(10, drained * 3));
    } else if (id === 'volley') {
      const elite = nearest(s, p, 470 * b.reach, true) || target;
      for (const side of [-1, 1])
        shoot(s, p, bearing(p, elite) + side * 0.08, 'arrow', 0.68 * b.power, 4);
    } else if (id === 'nova' && every(3)) {
      blast(s, b, target, 169 * b.reach, b.power * 1.8, 'ice', 1.3);
    } else if (id === 'arc' && every(2)) {
      const next = nearest(s, p, 440 * b.reach, true);
      if (next) arc(s, b, p, next, 7, b.power * 1.2);
    }
  }
}

function ultimate(s, b) {
  const p = s.player;
  p.charge = 0;
  p.invuln = Math.max(p.invuln, 0.85);
  emit(s, 'ult', p, { hero: s.hero });
  if (s.hero === 'ember') {
    const n = blast(s, b, p, 315 * b.reach, 5 * b.power, 'fire');
    heal(s, Math.min(75, 22 + 5 * n));
    p.frenzy = 4;
  } else if (s.hero === 'frost') {
    blast(s, b, p, 430 * b.reach, 3 * b.power, 'ice', 3);
    for (let i = 0; i < 36; i++) shoot(s, p, p.angle + (TAU * i) / 36, 'arrow', b.power * 1.8, 10);
    p.barrage = 0.29;
  } else {
    p.strikes = s.talent === 'spear' ? 10 : 6;
    p.stormCd = 0;
  }
}

function summonAttacks(s, b) {
  for (const [i, w] of s.summons.entries()) {
    const theta = s.time * 1.8 + (i * TAU) / s.summons.length;
    w.x = s.player.x + Math.cos(theta) * 57;
    w.y = s.player.y + Math.sin(theta) * 47;
    w.angle = theta;
    w.cd -= DT;
    if (w.cd > 0) continue;
    const e = nearest(s, w, 340 * b.reach, true);
    w.cd = e ? 1.13 : 0.1;
    if (e) arc(s, b, w, e, 1, b.power * 0.82);
  }
}

export function act(s, b, input) {
  const p = s.player;
  const endingDash = p.dashing > 0 && p.dashing <= DT;
  for (const key of ['cd', 'invuln', 'face', 'dashCd', 'dashing', 'frenzy', 'stormCd'])
    p[key] = Math.max(0, p[key] - DT);
  for (const key of ['haste', 'fury']) p.buffs[key] = Math.max(0, p.buffs[key] - DT);
  heal(s, b.regen * DT, false);
  p.charge = clamp(p.charge + (s.mode === 'trial' ? 3.35 : 2.1) * DT * b.charge, 0, 100);

  const len = Math.hypot(input.x, input.y),
    angle = len ? Math.atan2(input.y, input.x) : p.angle;
  if (!p.face && len) p.angle = angle;
  if (input.dash && !p.dashCd) {
    p.dashCd = b.dashMax;
    p.dashing = 0.18;
    p.dashAngle = angle;
    p.invuln = Math.max(0.35, p.invuln);
    if (s.talent === 'winter') blast(s, b, p, 190 * b.reach, b.power * 2, 'ice', 2);
    emit(s, 'dash', p, { angle });
  }
  const moveAngle = p.dashing ? p.dashAngle : angle;
  const speed = p.dashing ? 850 : b.speed * Math.min(1, len);
  p.vx = Math.cos(moveAngle) * speed;
  p.vy = Math.sin(moveAngle) * speed;
  p.x += p.vx * DT;
  p.y += p.vy * DT;
  confine(p);

  if (endingDash && s.talent === 'spin') {
    for (let j = 0; j < 12; j++) shoot(s, p, p.angle + (TAU * j) / 12, 'shard', b.power * 1.75, 7);
    emit(s, 'slash', p, { angle: p.angle, r: 160 * b.reach, width: TAU });
  }
  if (input.ult && p.charge >= 100) ultimate(s, b);
  if (p.strikes > 0 && p.stormCd <= 0) {
    const e = nearest(s, p, 590, true);
    const aim = e || p;
    emit(s, 'chain', { x: aim.x, y: aim.y - 400 }, { x2: aim.x, y2: aim.y });
    blast(s, b, aim, 185 * b.reach, 2.25 * b.power, 'storm');
    p.strikes--;
    p.stormCd = 0.28;
  }
  if (p.barrage > 0) {
    p.barrage -= DT;
    if (p.barrage <= 0)
      for (let i = 0; i < 36; i++)
        shoot(s, p, p.angle + (TAU * (i + 0.5)) / 36, 'arrow', b.power * 1.8, 10);
  }
  if (p.cd <= 0) autoAttack(s, b);
  summonAttacks(s, b);
}
