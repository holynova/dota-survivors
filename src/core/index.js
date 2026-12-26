import { HEROES, SKILLS, ITEMS, ENEMIES, RUNES, TALENTS } from './content.js';
import { DT, radial, TAU } from './geometry.js';
import { emit, stats, refresh, checkLevel } from './progression.js';
import { act, moveProjectiles } from './actions.js';
import { spawn, director, reap, moveEnemies, collect } from './enemies.js';
export { HEROES, SKILLS, ITEMS, ENEMIES, RUNES, MASTERY, TALENTS } from './content.js';
export { DT, WORLD } from './geometry.js';
export {
  stats,
  shop,
  buy,
  sell,
  confirmEvolution,
  choose,
  drainEvents,
  valueOfItem,
} from './progression.js';

const SAVE_VERSION = 1;

export function createGame({ hero = 'ember', mode = 'normal', seed = Date.now() } = {}) {
  if (!Object.hasOwn(HEROES, hero) || !['trial', 'normal'].includes(mode))
    throw new RangeError('未知英雄或模式');
  const trial = mode === 'trial',
    hp = HEROES[hero].hp;
  const s = {
    version: SAVE_VERSION,
    hero,
    mode,
    seed: seed >>> 0,
    rng: seed >>> 0,
    uid: 1,
    status: 'playing',
    time: 0,
    duration: trial ? 90 : 600,
    bossTime: trial ? 68 : 550,
    tick: 0,
    carry: 0,
    pendingDash: false,
    pendingUlt: false,
    budget: 0,
    wave: 1,
    runes: 0,
    nextRune: trial ? 8 : 18,
    kills: 0,
    elites: 0,
    gold: 40,
    earned: 0,
    level: 1,
    xp: 0,
    xpNext: trial ? 30 : 12,
    items: [],
    talent: null,
    skills: Object.fromEntries(Object.keys(SKILLS).map((k) => [k, 0])),
    choices: [],
    evolution: null,
    damage: 0,
    taken: 0,
    cause: '',
    player: {
      x: 0,
      y: 0,
      r: 17,
      hp,
      maxHp: hp,
      vx: 0,
      vy: 0,
      angle: 0,
      face: 0,
      cd: 0,
      attacks: 0,
      invuln: 0,
      dashCd: 0,
      dashMax: 3.6,
      dashing: 0,
      dashAngle: 0,
      charge: 45,
      frenzy: 0,
      barrage: 0,
      strikes: 0,
      stormCd: 0,
      buffs: { haste: 0, fury: 0 },
    },
    enemies: [],
    projectiles: [],
    drops: [],
    zones: [],
    summons: [],
    events: [],
  };
  refresh(s);
  const opening = [103, 128, 195, 238, 299, 235, 189, 270, 342, 290, 154, 120];
  opening.forEach((radius, i) =>
    spawn(s, 'grunt', radial(s.player, (TAU * i) / opening.length, radius))
  );
  return s;
}

function step(s, input) {
  s.time = ++s.tick / 60;
  director(s);
  const b = stats(s);
  act(s, b, input);
  moveProjectiles(s, b);
  if (s.status !== 'playing') return;
  reap(s, b);
  if (s.status !== 'playing') return;
  moveEnemies(s, b);
  if (s.status !== 'playing') return;
  collect(s, b);
  if (s.time >= s.duration) {
    s.status = 'lost';
    s.cause = '未能在时限内击败' + ENEMIES.boss.name;
    emit(s, 'lost', s.player);
  } else checkLevel(s);
}

export function advance(s, dt, input = {}) {
  if (s.status !== 'playing' || !Number.isFinite(dt) || dt < 0) return;
  s.pendingDash ||= !!input.dash;
  s.pendingUlt ||= !!input.ult;
  s.carry += dt;
  const move = { x: Number.isFinite(input.x) ? input.x : 0, y: Number.isFinite(input.y) ? input.y : 0 };
  while (s.carry + 1e-10 >= DT && s.status === 'playing') {
    s.carry = Math.max(0, s.carry - DT);
    step(s, { ...move, dash: s.pendingDash, ult: s.pendingUlt });
    s.pendingDash = false;
    s.pendingUlt = false;
  }
  // Never simulate time spent on a choice or on an evolution card.
  if (s.status !== 'playing') s.carry = 0;
}

const finite = (obj, keys) => obj && keys.every((k) => Number.isFinite(obj[k]));
const positivePoint = (obj) => finite(obj, ['id', 'x', 'y']) && obj.id > 0;
export function restoreGame(snapshot) {
  // Copy on restore and discard presentation events. A stale or incomplete save
  // must not leave the player stranded on an unresolvable modal.
  try {
    const s = JSON.parse(JSON.stringify(snapshot));
    if (
      s?.version !== SAVE_VERSION ||
      !Object.hasOwn(HEROES, s.hero) ||
      !['trial', 'normal'].includes(s.mode)
    )
      return null;
    const init = createGame(s);
    if (
      !['playing', 'levelup', 'evolution'].includes(s.status) ||
      !finite(
        s,
        Object.keys(init).filter((k) => typeof init[k] === 'number')
      ) ||
      s.duration !== init.duration ||
      s.bossTime !== init.bossTime ||
      s.time < 0 ||
      s.time >= s.duration ||
      s.time !== s.tick / 60 ||
      s.carry < 0 ||
      s.carry >= DT ||
      s.level < 1 ||
      s.xpNext <= 0 ||
      !finite(
        s.player,
        Object.keys(init.player).filter((k) => typeof init.player[k] === 'number')
      ) ||
      s.player.hp <= 0 ||
      s.player.hp > s.player.maxHp ||
      !finite(s.player.buffs, ['haste', 'fury']) ||
      Object.values(SKILLS).some(
        (k) => !Number.isInteger(s.skills[k.id]) || s.skills[k.id] < 0 || s.skills[k.id] > k.max
      ) ||
      !Array.isArray(s.items) ||
      s.items.length > 6 ||
      new Set(s.items).size !== s.items.length ||
      s.items.some((id) => !Object.hasOwn(ITEMS, id))
    )
      return null;
    if (s.status === 'evolution' && (!s.items.includes(s.evolution) || !ITEMS[s.evolution].parts))
      return null;
    if (
      (s.talent != null &&
        (!Object.hasOwn(TALENTS, s.talent) || TALENTS[s.talent].hero !== s.hero || s.level < 6)) ||
      !Array.isArray(s.choices) ||
      s.choices.length !== (s.status === 'levelup' ? 3 : 0) ||
      s.choices.some((c) =>
        Object.hasOwn(TALENTS, c.id)
          ? s.level !== 6 || !!s.talent || TALENTS[c.id].hero !== s.hero
          : !Object.hasOwn(SKILLS, c.id) || c.level !== s.skills[c.id] + 1
      )
    )
      return null;
    for (const key of ['enemies', 'summons', 'projectiles', 'drops', 'zones']) {
      if (!Array.isArray(s[key]) || !s[key].every(positivePoint)) return null;
    }
    if (
      s.enemies.some(
        (e) =>
          !Object.hasOwn(ENEMIES, e.kind) ||
          !finite(e, [
            'hp',
            'maxHp',
            'r',
            'speed',
            'angle',
            'damage',
            'spell',
            'casting',
            'slow',
            'freeze',
            'flash',
          ])
      ) ||
      s.projectiles.some(
        (a) => !Array.isArray(a.hit) || !finite(a, ['r', 'left', 'damage', 'vx', 'vy', 'pierce'])
      ) ||
      s.summons.some((w) => !finite(w, ['cd', 'angle'])) ||
      s.drops.some(
        (d) => !(d.kind === 'xp' || Object.hasOwn(RUNES, d.kind)) || !finite(d, ['value', 'age'])
      ) ||
      s.zones.some((z) => !finite(z, ['r', 'duration', 'left', 'source', 'x2', 'y2']))
    )
      return null;
    s.events = [];
    return s;
  } catch {
    return null;
  }
}
