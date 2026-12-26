import './style.css';
import {
  HEROES,
  TALENTS,
  ENEMIES,
  createGame,
  advance,
  restoreGame,
  drainEvents,
  buy,
  sell,
  choose,
  confirmEvolution,
} from './core/index.js';
import { art, images } from './art.js';
import * as ui from './ui.js';
import { View } from './view.js';
import { Sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const lobby = $('lobby'),
  game = $('game'),
  hud = $('hud'),
  modal = $('modal'),
  stick = $('joystick');
for (const key of ['moves', 'items', 'talents'])
  document.body.style.setProperty('--' + key, 'url("' + art(key) + '")');
const prefix = 'relicfall.1.';
const read = (key, fallback = null) => {
  try {
    return JSON.parse(localStorage.getItem(prefix + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(prefix + key);
    else localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
const snd = new Sound(read('muted', false));
let hero = Object.hasOwn(HEROES, read('hero')) ? read('hero') : 'ember';
let s = null,
  view,
  panel = '',
  tab = 'rules',
  target,
  sellId,
  last = 0,
  synced = 0,
  nextHud = 0,
  loaded,
  loading = false,
  recordId = null;
let keys = new Set(),
  dash = false,
  ult = false,
  joy = null,
  touch = matchMedia('(pointer:coarse)').matches;
let streak = 0,
  streakAt = -5,
  noticeTimer;
const preload = () =>
  (loaded ??= images(['land', 'actors']).catch(() => {
    loaded = null;
    return null;
  }));
const snapshot = () => restoreGame(read('run')?.data);
const finished = () => s?.status === 'lost' || s?.status === 'won';
function save() {
  if (!s || s.mode === 'trial' || !recordId || finished()) return true;
  const current = read('run');
  if (current?.id !== recordId) return false;
  synced = s.time;
  return write('run', { id: recordId, target, data: s });
}
function notify(msg, ttl = 1450) {
  const el = $('notice');
  clearTimeout(noticeTimer);
  el.textContent = msg;
  noticeTimer = setTimeout(() => (el.textContent = ''), ttl);
}
function clear() {
  keys.clear();
  dash = false;
  ult = false;
  joy = null;
  stick.hidden = true;
}
function home() {
  s = null;
  panel = '';
  recordId = null;
  view = null;
  document.body.style.setProperty('--accent', HEROES[hero].color);
  lobby.innerHTML = ui.lobby(hero, snapshot(), snd.muted);
  lobby.hidden = false;
  hud.hidden = game.hidden = true;
  display();
}
function display() {
  clear();
  last = performance.now();
  notify('');
  const scroll = panel === 'shop' ? modal.querySelector('.market')?.scrollTop : 0;
  let html = '';
  if (panel === 'help') html = ui.guide(tab);
  else if (panel === 'unsaved') html = ui.unsaved();
  else if (panel === 'records') html = ui.records(read('log', []));
  else if (panel === 'replace') {
    const old = snapshot();
    if (old) html = ui.replace(old);
    else panel = '';
  } else if (panel === 'shop') html = ui.market(s, target, sellId);
  else if (panel === 'pause') html = ui.pause(s, snd.muted);
  else if (s?.status === 'levelup') html = ui.level(s);
  else if (s?.status === 'evolution') html = ui.evolve(s);
  else if (finished()) html = ui.results(s);
  modal.hidden = !html;
  modal.innerHTML = html;
  document.querySelector('.photo')?.classList.toggle('awakened', !!s?.talent);
  hud.inert = lobby.inert = !!html;
  if (s) {
    ui.updateHud(s, target, touch);
    if (html && !finished()) save();
  }
  if (scroll && modal.querySelector('.market')) modal.querySelector('.market').scrollTop = scroll;
  if (html)
    modal.querySelector('button:not(:disabled)')?.focus({ preventScroll: true, focusVisible: false });
}
function end() {
  if (s.mode === 'normal' && read('run')?.id === recordId) write('run', null);
  write(
    'log',
    [
      { mode: s.mode, hero: s.hero, time: s.time, kills: s.kills, win: s.status === 'won' },
      ...read('log', []),
    ].slice(0, 8)
  );
}
async function start(mode) {
  loading = true;
  const pics = await preload();
  loading = false;
  if (!pics) {
    notify('资源载入失败，点击重试');
    return;
  }
  const stored = mode === 'load' ? read('run') : null;
  s = mode === 'load' ? restoreGame(stored?.data) : createGame({ hero, mode });
  if (!s) {
    home();
    notify('当前没有可恢复的征战');
    return;
  }
  hero = s.hero;
  target = stored?.target;
  sellId = null;
  // Resuming claims this save. A stale tab may continue playing but cannot roll the new run back.
  recordId = String(Date.now()) + Math.random();
  const unavailable = s.mode === 'normal' && !write('run', { id: recordId, target, data: s });
  synced = s.time;
  nextHud = 0;
  panel = '';
  streak = 0;
  streakAt = -5;
  lobby.hidden = true;
  hud.hidden = game.hidden = false;
  hud.innerHTML = ui.hud(s);
  view = new View(game, pics);
  view.draw(s, 0);
  display();
  if (unavailable) notify('本地存储不可用，本局将无法存档');
}
function events() {
  const batch = drainEvents(s);
  view.events(batch);
  for (const f of batch) {
    snd.effect(f.type);
    if (f.type === 'kill') {
      streak = s.time - streakAt < 1.4 ? streak + 1 : 1;
      streakAt = s.time;
      if (streak % 10 === 0) notify(streak + ' 连斩', 920);
      if (f.elite) notify('斩杀 ' + ENEMIES[f.kind].name + '　+22 金');
    }
    if (f.type === 'awaken') {
      snd.effect('evolution');
      notify('觉醒 · ' + TALENTS[f.talent].name, 1900);
    }
    if (f.type === 'rune') notify(f.name, 850);
    if (f.type === 'spawn') notify(ENEMIES[f.kind].name + ' 来袭');
    if (f.type === 'phase') notify('魔君狂暴 · 躲开落石');
    if (f.type === 'ult') notify(HEROES[s.hero].ult, 900);
  }
}
function active() {
  return s?.status === 'playing' && !panel;
}
function action(a, id) {
  if (loading) return;
  if (a === 'music') {
    snd.muted = !snd.muted;
    write('muted', snd.muted);
    if (snd.muted) snd.silence();
    else snd.unlock();
    if (s) display();
    else home();
    return;
  }
  snd.unlock();
  if (a !== 'ult' && a !== 'dash') snd.effect('click');
  if (a === 'hero') {
    hero = id;
    write('hero', id);
    home();
    return;
  }
  if (a === 'load' || a === 'trial') return start(a);
  if (a === 'discard') return home();
  if (a === 'retry') {
    if (s.mode === 'normal' && snapshot()) {
      home();
      panel = 'replace';
      display();
      return;
    }
    return start(s.mode);
  }
  if (a === 'start' && snapshot()) panel = 'replace';
  else if (a === 'start' || a === 'replace') return start('normal');
  else if (a === 'home') {
    if (!finished() && !save()) {
      panel = 'unsaved';
      display();
      return;
    }
    home();
    return;
  } else if (a === 'dash' || a === 'ult') {
    if (!active()) return;
    if (a === 'dash') dash = true;
    else if (s.player.charge >= 100) ult = true;
    else notify('大招充能 ' + Math.floor(s.player.charge) + '%', 600);
    return;
  } else if (a === 'help') {
    panel = 'help';
    tab = 'rules';
  } else if (a === 'page') tab = id;
  else if (a === 'pause' || a === 'records') panel = a;
  else if (a === 'shop') {
    panel = 'shop';
    sellId = null;
  } else if (a === 'track') {
    target = id;
    sellId = null;
  } else if (a === 'offer') sellId = sellId === id ? null : id;
  else if (a === 'sell') {
    sell(s, id);
    sellId = null;
  } else if (a === 'buy') {
    if (buy(s, id)) {
      snd.effect('buy');
      sellId = null;
      if (s.status === 'evolution') {
        target = null;
        panel = '';
        events();
      }
    }
  } else if (a === 'choose') {
    choose(s, id);
  } else if (a === 'close') {
    if (s?.status === 'evolution') confirmEvolution(s);
    panel = (panel === 'help' || panel === 'unsaved') && s ? 'pause' : '';
  }
  display();
  if (a === 'choose') events();
  if (s && active()) save();
}
// Browsers suppress click on a second finger while a joystick drag is active.
hud.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-a]');
  if (e.pointerType !== 'touch' || !b || !active()) return;
  e.preventDefault();
  action(b.dataset.a, b.dataset.id);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled || b.closest('[inert]') || (e.pointerType === 'touch' && hud.contains(b))) return;
  action(b.dataset.a, b.dataset.id);
});
const ownedKeys = [
  'Space',
  'KeyR',
  'KeyE',
  'KeyB',
  'KeyP',
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
];
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.code;
  if (s && ownedKeys.includes(k)) e.preventDefault();
  if (e.repeat) return;
  if (k === 'Escape' || k === 'KeyP') {
    if (panel || s?.status === 'evolution') action('close');
    else if (active()) action('pause');
  }
  if (!s) return;
  if (s.status === 'levelup') {
    const card = s.choices[Number(e.key) - 1];
    if (card) action('choose', card.id);
  } else if (k === 'KeyB' && s.status === 'playing' && (!panel || panel === 'shop'))
    action(panel ? 'close' : 'shop');
  else if (active()) {
    keys.add(k);
    if (k === 'Space') action('dash');
    if (['KeyR', 'KeyE'].includes(k)) action('ult');
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
game.addEventListener('pointerdown', (e) => {
  if (!active() || joy || e.button !== 0) return;
  touch = e.pointerType !== 'mouse';
  game.setPointerCapture(e.pointerId);
  joy = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: 0, y: 0 };
  stick.style.left = joy.cx + 'px';
  stick.style.top = joy.cy + 'px';
  stick.firstChild.style.transform = 'none';
  stick.hidden = false;
});
game.addEventListener('pointermove', (e) => {
  if (joy?.id !== e.pointerId) return;
  const dx = e.clientX - joy.cx,
    dy = e.clientY - joy.cy,
    n = Math.max(34, Math.hypot(dx, dy));
  joy.x = dx / n;
  joy.y = dy / n;
  stick.firstChild.style.transform = 'translate(' + joy.x * 34 + 'px,' + joy.y * 34 + 'px)';
});
game.addEventListener('lostpointercapture', (e) => {
  if (joy?.id === e.pointerId) {
    joy = null;
    stick.hidden = true;
  }
});
function suspend() {
  if (active()) {
    panel = 'pause';
    display();
  }
  clear();
  save();
  snd.silence();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
});
window.addEventListener('blur', suspend);
window.addEventListener('pagehide', suspend);
window.addEventListener('resize', () => {
  if (view) {
    view.resize();
    view.draw(s, 0);
  }
});
window.addEventListener('storage', (e) => {
  if (e.key === prefix + 'run' && !s && (!panel || panel === 'replace')) home();
});
const dir = (a, b) => Number(keys.has(a) || keys.has(b));
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.095, Math.max(0, (now - last) / 1000));
  last = now;
  if (!active() || document.hidden) return;
  const x = joy?.x ?? dir('KeyD', 'ArrowRight') - dir('KeyA', 'ArrowLeft');
  const y = joy?.y ?? dir('KeyS', 'ArrowDown') - dir('KeyW', 'ArrowUp');
  advance(s, dt, { x, y, dash, ult });
  dash = ult = false;
  events();
  view.draw(s, dt);
  if (s.status !== 'playing') {
    if (finished()) end();
    display();
    return;
  }
  if (s.time >= nextHud) {
    ui.updateHud(s, target, touch);
    nextHud = s.time + 0.08;
  }
  if (s.time - synced >= 3) {
    synced = s.time;
    save();
  }
}
home();
preload();
requestAnimationFrame(frame);
if (import.meta.env.DEV && location.search.includes('qa=1')) {
  window.qa = {
    get s() {
      return s;
    },
    get panel() {
      return panel;
    },
    redraw: () => {
      view.draw(s, 0);
      display();
    },
    action,
    events,
  };
}
