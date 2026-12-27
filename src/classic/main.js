import './style.css';
import { Sound } from '../audio.js';
import { svg } from '../art.js';
import { drainEvents } from '../core/events.js';
import { DT } from '../core/geometry.js';
import { agility } from './combat.js';
import { map, heroes, names, spells, gear, describe, options, quote } from './catalog.js';
import { ability, buy, use, learn, sell } from './hero.js';
import { start, step, waves } from './run.js';
import { View, art, ready, runeNames } from './view.js';

const el = (k) => document.getElementById(k),
  lobby = el('lobby'),
  canvas = el('game'),
  hud = el('hud'),
  modal = el('modal'),
  notice = el('notice'),
  stick = el('joystick');
const icon = (id) => `<img src="${art(id)}" draggable="false" alt="">`;
const button = (action, text, id = '', cls = '', extra = '') =>
  `<button class="${cls}" data-a="${action}" data-id="${id}" ${extra}>${text}</button>`;
const clock = (seconds) =>
  [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
const pct = (n, max) => Math.max(0, Math.min(100, (100 * n) / max)) + '%';
const prefix = 'allstars.683d.';
function read(key, def) {
  try {
    return JSON.parse(localStorage.getItem(prefix + key)) ?? def;
  } catch {
    return def;
  }
}
function write(key, data) {
  try {
    if (data === null) localStorage.removeItem(prefix + key);
    else localStorage.setItem(prefix + key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
const sound = new Sound(read('mute', false));
const view = new View(canvas);
let hero = Object.hasOwn(heroes, read('hero')) ? read('hero') : 'Nbbc',
  duration = 600,
  s = null,
  panel = '',
  joy,
  saveKey,
  lastSave,
  toastTimer,
  carry = 0,
  last = 0,
  tab = 'controls',
  nextHud = 0,
  starting = false;
const keys = new Set();
function saved() {
  const a = read('run');
  return a?.s?.duration === 600 &&
    a.s.units?.[0]?.code === a.s.hero &&
    heroes[a.s.hero] &&
    !a.s.result
    ? a
    : null;
}
function save() {
  if (!s || !saveKey || s.result || read('run')?.id !== saveKey) return;
  lastSave = s.tick;
  write('run', { id: saveKey, s });
}
function clear() {
  keys.clear();
  joy = null;
  stick.hidden = true;
  carry = 0;
}
function toast(text, big = false) {
  clearTimeout(toastTimer);
  notice.className = big ? 'big' : '';
  notice.textContent = text;
  toastTimer = setTimeout(
    () => {
      notice.textContent = '';
      notice.className = '';
    },
    big ? 1750 : 1400,
  );
}
function audioButton() {
  return button(
    'sound',
    svg(sound.muted ? 'mute' : 'sound'),
    '',
    'square',
    `aria-label="${sound.muted ? '开启' : '关闭'}声音"`,
  );
}
const hotkey = (id) => (['D', 'W'].includes(map[id].key) ? '4' : map[id].key);
function showHome() {
  clear();
  s = null;
  saveKey = null;
  panel = '';
  toast('');
  modal.hidden = hud.hidden = canvas.hidden = true;
  lobby.hidden = false;
  const data = map[hero],
    h = heroes[hero],
    resume = saved()?.s;
  lobby.style.backgroundImage = `url("${art('splash')}")`;
  lobby.innerHTML = `<main class="tavern">
 <header><div class="brand"><h1>DotA <span>幸存者</span></h1><small>ALLSTARS <i></i> SURVIVORS</small></div>
 <nav>${button('guide', svg('book') + '图鉴') + audioButton()}</nav></header>
 <div class="divider"><b></b>选择英雄<b></b></div>
 <div class="portraits">${Object.keys(heroes)
   .map((id) =>
     button(
       'hero',
       icon(id) + `<strong>${heroes[id][0]}</strong>`,
       id,
       id === hero ? 'selected' : '',
       `aria-pressed="${id === hero}"`,
     ),
   )
   .join('')}</div>
 <section class="intro">
 <div class="title"><h2>${h[0]}</h2><span>${h[1]} · ${data.name}</span></div>
 <div class="attributes"><b>${data.range > 200 ? '远程' : '近战'}</b><span>力量 <em>${data.STR}</em></span><span>敏捷 <em>${data.AGI}</em></span><span>智力 <em>${data.INT}</em></span></div>
 <div class="abilities">${data.spells.map((id) => button('info', icon(id) + `<span>${spells[id][0]}</span>`, id, '', `title="${describe(id, 1)}"`)).join('')}</div>
 <p id="summary">${h[2]}</p></section>
 <footer><div class="modes">${[600, 90].map((t) => button('mode', t === 600 ? '经典 · 10 分钟' : '试炼 · 90 秒', t, t === duration ? 'selected' : '')).join('')}</div>
 ${button('start', svg('blades') + '进入战场', '', 'primary')}
 ${resume ? button('resume', `继续上局　${heroes[resume.hero][0]} · Lv.${resume.level}　${clock(resume.tick / 60)}`, '', 'resume') : ''}</footer>
 <div class="credits"><span>v${__GAME_VERSION__}</span><a href="https://github.com/holynova/dota-survivors" target="_blank" rel="noopener noreferrer">GitHub ↗</a></div>
 </main>`;
}
function overlay(title, body, action = 'back') {
  return `<article><header><h2>${title}</h2>${action ? button(action, svg('cross'), '', 'square', 'aria-label="关闭"') : ''}</header>${body}</article>`;
}
function list(id, title, desc, extra = '') {
  return `<div class="entry">${icon(id)}<div><strong>${title}</strong><p>${desc}</p></div>${extra}</div>`;
}
function guide() {
  let content = '';
  if (tab === 'controls')
    content = `<h3>活过倒计时，击败最后的肉山</h3>
 <p>用 WASD、方向键或拖动战场移动。靠近敌人会自动普攻。升级时点击技能加点，大招在 6、11、16 级解锁。</p>
 <p>点击底部技能或按图标上的热键或数字 1–4 施法。宙斯和屠夫的大招用 4，避免和移动键冲突。关闭「自动」可自己留招。小黑的冰箭可以开关，屠夫的腐烂有自动、常开、关闭三档。</p>
 <p>按 B 或点击金币打开商店，六格背包可补差价合成。按空格或 Esc 暂停。经典局自动存档，试炼不影响进度。</p>
 ${list('I0AW', '河道与肉山', '跑过去拾取魔瓶补给。首只肉山掉落不朽盾，落地后 5 分钟内有效，死亡后原地复活一次。')}
 ${list('Opgh', '斧王 · 躲开红光', '狂战士之吼强制你近身，低血量会被淘汰之刃处决。')}
 ${list('U00F', '屠夫 · 横向走位', '黄绿色直线预告肉钩。贴身后要当心腐烂和肢解。')}
 <p>中路有食尸鬼和死灵法师。半人马可汗会踩地，黑暗巨魔首领会撒网，森林巨魔高阶祭司会治疗友军。</p>`;
  else if (tab === 'skills')
    content = Object.keys(heroes)
      .map(
        (h) =>
          `<h3>${heroes[h][0]} · ${map[h].name}</h3>${map[h].spells.map((id) => list(id, spells[id][0] + '　' + (map[id].key || '被动'), describe(id, spells[id][3].length))).join('')}<p>神杖　${heroes[h][4]}</p>`,
      )
      .join('');
  else
    content = Object.entries(gear)
      .map(([id, [name, desc, parts]]) =>
        list(
          id,
          name + '　' + map[id].gold + ' 金',
          desc + (parts ? '　可抵扣 ' + parts.map((i) => gear[i][0]).join('、') : ''),
        ),
      )
      .join('');
  return overlay(
    '战场图鉴',
    `<nav class="tabs">${['controls', 'skills', 'gear'].map((key, i) => button('tab', ['玩法', '满级技能', '装备'][i], key, key === tab ? 'selected' : '')).join('')}</nav><div class="scroll">${content}</div>`,
  );
}
function shop() {
  const items = Object.keys(gear)
    .map((id) => {
      const q = quote(s, id),
        own = s.items.includes(id);
      if (!q && !own) return '';
      const price = q?.price || 0,
        parts = q?.parts || [];
      const info = gear[id][1] + (id === 'I0AY' ? heroes[s.hero][4] : '');
      return button(
        own ? 'offer' : 'buy',
        `${icon(id)}<div><strong>${gear[id][0]}</strong><p>${info}</p>
 ${parts.length ? `<span class="recipe">${parts.map(icon).join('')} ${svg('arrow')} ${icon(id)} 补差价</span>` : ''}</div>
 <b>${own ? (id === 'I0AP' ? '已装备' : '出售') : q.full ? '已满' : price ? price + ' 金' : '合成'}</b>`,
        id,
        'ware ' + (heroes[s.hero][3] === id ? 'recommend' : ''),
        (own ? id === 'I0AP' : q.full || s.gold < price) ? 'disabled' : '',
      );
    })
    .join('');
  return overlay(
    '装备商店　' + s.gold + ' 金',
    `<div class="bag">${bag()}<span>${s.items.length} / 6</span></div><p>金框为推荐装备。配件全额抵扣，已购装备可半价出售。</p><div class="scroll market">${items}</div>${button('back', '返回战斗', '', 'primary')}`,
  );
}
function bag() {
  return Array.from(
    { length: 6 },
    (_, i) =>
      `<span title="${gear[s.items[i]]?.[0] || '空位'}">${s.items[i] ? icon(s.items[i]) : ''}</span>`,
  ).join('');
}
function level() {
  const ids = map[s.hero].spells;
  return overlay(
    '英雄升级　Lv.' + s.level,
    `<p>选择一个技能强化　·　大招在 6 / 11 / 16 级可学</p><div class="scroll">${options(s)
      .map((id) => {
        const n = (s.rank[id] || 0) + 1;
        return button(
          'learn',
          `${icon(id)}<div><strong>${spells[id][0]} <small>${n === 1 ? '学习' : 'Lv.' + (n - 1) + ' → ' + n}</small></strong><p>${describe(id, n)}</p></div>${svg('arrow')}`,
          id,
          'entry ' + (id === ids[3] ? 'ultimate' : ''),
        );
      })
      .join('')}</div>`,
    '',
  );
}
function show(name, chosen) {
  clear();
  if (name) toast('');
  panel = name;
  modal.hidden = !name;
  modal.className = name;
  let body = '';
  if (name === 'confirm')
    body = overlay(
      '开始新的经典局？',
      `<p>当前有一局未完成的经典战斗。开新局会替换它，90 秒试炼会保留它。</p>${button('resume', '继续上局', '', 'primary')}${button('new', '替换存档并开始', '', 'wide')}`,
    );
  if (name === 'guide') body = guide();
  if (name === 'level') body = level();
  if (name === 'shop') body = shop();
  if (name === 'offer')
    body = overlay(
      '出售装备',
      list(chosen, gear[chosen][0], gear[chosen][1]) +
        button('sell', '出售 · ' + Math.floor(map[chosen].gold / 2) + ' 金', chosen, 'primary') +
        button('back', '取消', '', 'wide'),
    );
  if (name === 'pause' || name === 'result') {
    const p = s.units[0],
      over = !!s.result;
    body = overlay(
      over ? (s.result === 'won' ? '近卫军团胜利' : '英雄阵亡') : '战斗暂停',
      `${list(s.hero, heroes[s.hero][0] + ' · Lv.' + s.level, clock(s.tick / 60) + '　击杀 ' + s.kills + '　精英 ' + s.eliteKills + '/6')}
 <div class="bag">${bag()}</div><p>力量 ${Math.round(p.str)}　敏捷 ${Math.round(agility(s, p))}　智力 ${Math.round(p.int)}　护甲 ${p.armor.toFixed(1)}</p>
 <section class="scroll">${map[s.hero].spells.map((id) => list(id, spells[id][0] + ' · ' + (s.rank[id] ? 'Lv.' + s.rank[id] : '未学习'), describe(id, s.rank[id] || 1))).join('')}</section>
 ${button(over ? 'retry' : 'back', over ? '再来一局' : '继续战斗', '', 'primary')}
 <nav class="tabs">${button('guide', svg('book') + '图鉴') + button('home', over ? '返回酒馆' : s.duration === 90 ? '结束试炼' : '保存并退出') + audioButton()}</nav>`,
      over ? '' : 'back',
    );
  }
  modal.innerHTML = body;
  if (name) save();
  last = performance.now();
}
function back() {
  if (['level', 'result'].includes(panel)) return;
  if (panel === 'offer') show('shop');
  else if (panel === 'guide' && s) show(s.result ? 'result' : 'pause');
  else if (panel) show('');
  else if (s) show('pause');
}
function initHUD() {
  const heroData = map[s.hero];
  hud.innerHTML = `<div class="top"><div class="vitals">${icon(s.hero)}<div><strong id="level"></strong><div class="bar hp"><i></i><span></span></div><div class="bar mp"><i></i><span></span></div><div class="bar xp"><i></i></div></div></div>
 <div class="time"><strong id="clock"></strong><span id="kills"></span></div>
 <nav>${button('shop', svg('gold') + '<span id="gold"></span>', '', 'gold') + button('pause', svg('pause'), '', 'square', 'aria-label="暂停"')}</nav></div>
 <div id="boss"></div><div id="state"></div>
 <div class="hotbar">${heroData.spells.map((id) => button('cast', icon(id) + `<small>${hotkey(id) || ''}</small><b></b><i></i><span>${spells[id][0]}</span>`, id, 'slot', `title="${spells[id][0]}"`)).join('')}${button('auto', '自动', '', 'auto')}</div>
 ${button('shop', '', '', 'bag', 'aria-label="查看背包"')}`;
}
function sync() {
  const p = s.units[0],
    remaining = s.duration - s.tick / 60;
  el('level').textContent = heroes[s.hero][0] + '　Lv.' + s.level;
  for (const [key, v, m] of [
    ['hp', p.hp, p.maxHp],
    ['mp', p.mana, p.maxMana],
    ['xp', s.xp, s.need],
  ]) {
    const b = hud.querySelector('.' + key);
    b.firstChild.style.width = pct(v, m);
    if (key !== 'xp') b.lastChild.textContent = Math.ceil(v) + ' / ' + m;
  }
  el('clock').textContent = remaining > 0 ? clock(Math.ceil(remaining)) : '决战';
  el('kills').textContent = '击杀 ' + s.kills;
  el('gold').textContent = Math.floor(s.gold);
  const bagEl = hud.querySelector('.bag'),
    ids = s.items.join();
  if (bagEl.dataset.list !== ids) {
    bagEl.innerHTML = bag();
    bagEl.dataset.list = ids;
  }
  const boss = s.units.find((e) => e.elite);
  el('boss').textContent = boss
    ? (boss.final ? '最终 · ' : '') +
      names[boss.code] +
      '　' +
      Math.ceil(boss.hp) +
      ' / ' +
      Math.round(boss.maxHp)
    : waves[s.wave]
      ? clock(Math.ceil(waves[s.wave][0] * s.duration - s.tick / 60)) +
        ' 后　' +
        names[waves[s.wave][1]] +
        ' 来袭'
      : '坚持到倒计时结束';
  el('boss').style.setProperty('--life', boss ? pct(boss.hp, boss.maxHp) : '0%');
  el('state').textContent = p.reviveAt
    ? '不朽盾复活中 ' + Math.ceil((p.reviveAt - s.tick) / 60)
    : [
        p.revival && '不朽盾',
        p.status.double && '双倍伤害',
        p.status.haste && '加速',
        p.status.immunity && '魔免',
        p.status.mail && '刃甲',
        p.proximity && agility(s, p) === p.agility && '射手天赋失效',
        s.bottle && '魔瓶 ×' + s.bottle,
      ]
        .filter(Boolean)
        .join(' · ');
  for (const b of hud.querySelectorAll('.slot')) {
    const id = b.dataset.id,
      n = s.rank[id] || 0,
      [, op] = spells[id],
      cd = Math.ceil(((p.cd[op] || 0) - s.tick) / 60);
    b.classList.toggle('off', !n || cd > 0);
    b.classList.toggle('maxed', n === spells[id][3].length);
    b.querySelector('b').textContent = !n
      ? '—'
      : op === 'bite' && s.bite
        ? '中断'
        : cd > 0
          ? cd
          : op === 'rot'
            ? ['自动', '开', '关'][s.rotMode]
            : op === 'ice'
              ? s.ice
                ? '开'
                : '关'
              : op && ability(s, id).mana > p.mana
                ? '缺蓝'
                : '';
    b.querySelector('i').textContent = '◆'.repeat(n);
  }
  hud.querySelector('.auto').textContent = s.auto ? '自动' : '手动';
  hud.querySelector('.auto').classList.toggle('selected', s.auto);
}
async function launch(resume = false) {
  if (starting) return;
  starting = true;
  try {
    await ready;
  } catch {
    toast('资源加载失败，请重新打开页面');
    starting = false;
    return;
  }
  starting = false;
  const record = resume ? saved() : null;
  if (resume && !record) {
    showHome();
    return;
  }
  s = record?.s || start(hero, duration);
  hero = s.hero;
  duration = s.duration;
  saveKey = null;
  if (duration === 600) {
    const id = crypto.randomUUID?.() || Date.now() + '-' + Math.random();
    if (write('run', { id, s })) saveKey = id;
  }
  view.fx = [];
  lastSave = s.tick;
  nextHud = 0;
  lobby.hidden = true;
  hud.hidden = canvas.hidden = false;
  initHUD();
  sync();
  view.draw(s);
  show(s.pending ? 'level' : '');
  toast(
    saveKey || duration === 90 ? '移动清兵 · 金币可在商店购买装备' : '本地存储不可用，本局无法续玩',
  );
}
function castKey(id) {
  if (!s || panel) return;
  if (!s.rank[id]) return toast(spells[id][0] + ' · 尚未学习');
  if (!spells[id][1]) return toast(describe(id, s.rank[id]));
  if (!use(s, id, true))
    toast(
      spells[id][0] +
        ' · ' +
        (s.units[0].mana < ability(s, id).mana ? '魔法不足' : '冷却中或无有效目标'),
    );
  sync();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled || starting) return;
  const { a, id } = b.dataset;
  if (a === 'sound') {
    sound.muted = !sound.muted;
    write('mute', sound.muted);
    if (sound.muted) sound.silence();
    else sound.unlock();
    b.outerHTML = audioButton();
    return;
  }
  sound.unlock();
  sound.effect('click');
  if (a === 'hero') {
    write('hero', id);
    hero = id;
    showHome();
  }
  if (a === 'mode') {
    duration = +id;
    showHome();
  }
  if (a === 'info') {
    el('summary').textContent =
      describe(id, 1) + ' ' + (map[id].key ? '热键 ' + hotkey(id) : '被动技能');
  }
  if (a === 'start') {
    if (duration === 600 && saved()) show('confirm');
    else launch();
  }
  if (a === 'new' || a === 'retry') launch();
  if (a === 'resume') launch(true);
  if (a === 'home') {
    save();
    showHome();
  }
  if (a === 'pause' || a === 'back') back();
  if (a === 'guide') {
    tab = 'controls';
    show('guide');
  }
  if (a === 'tab') {
    tab = id;
    show('guide');
  }
  if (a === 'shop') {
    if (panel === 'shop') back();
    else if (!panel) show('shop');
  }
  if (a === 'offer') show('offer', id);
  if (a === 'sell' && sell(s, id)) {
    sync();
    show('shop');
    sound.effect('buy');
  }
  if (a === 'buy') {
    const top = modal.querySelector('.market').scrollTop;
    if (buy(s, id)) {
      sync();
      show('shop');
      modal.querySelector('.market').scrollTop = top;
      toast('获得 · ' + gear[id][0], map[id].gold >= 4000);
      sound.effect('buy');
    }
  }
  if (a === 'learn' && learn(s, id)) {
    sync();
    save();
    show('');
  }
  if (a === 'cast') castKey(id);
  if (a === 'auto') {
    s.auto = !s.auto;
    sync();
    toast(s.auto ? '技能自动施放' : '点击技能或使用热键施放');
  }
});
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'escape' || (s && k === ' ')) {
    e.preventDefault();
    if (!e.repeat) back();
    return;
  }
  if (!s || e.metaKey || e.ctrlKey) return;
  if (k === 'b' && !e.repeat && (!panel || panel === 'shop')) {
    show(panel ? '' : 'shop');
    return;
  }
  if (panel) return;
  keys.add(k);
  if (e.repeat) return;
  const id = map[s.hero].spells.find((i) => map[i].key === k.toUpperCase());
  if (id && k !== 'w' && k !== 'd') castKey(id);
  if (['1', '2', '3', '4'].includes(k)) castKey(map[s.hero].spells[+k - 1]);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  if (joy || panel) return;
  canvas.setPointerCapture(e.pointerId);
  joy = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
  stick.hidden = false;
  stick.style.left = e.clientX + 'px';
  stick.style.top = e.clientY + 'px';
  stick.firstChild.style.transform = '';
});
canvas.addEventListener('pointermove', (e) => {
  if (joy?.id !== e.pointerId) return;
  const x = e.clientX - joy.x,
    y = e.clientY - joy.y,
    k = Math.max(32, Math.hypot(x, y));
  joy.dx = x / k;
  joy.dy = y / k;
  stick.firstChild.style.transform = `translate(${joy.dx * 32}px,${joy.dy * 32}px)`;
});
canvas.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === joy?.id) {
    joy = null;
    stick.hidden = true;
  }
});
addEventListener('blur', () => {
  clear();
  if (s && !panel) show('pause');
});
addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sound.silence();
    if (s && !panel) show('pause');
  }
});
function consume() {
  const events = drainEvents(s);
  for (const e of events) {
    if (e.type === 'learn') {
      toast(
        (e.ultimate ? (s.rank[e.id] === 1 ? '大招解锁 · ' : '大招强化 · ') : '') +
          spells[e.id][0] +
          '　Lv.' +
          s.rank[e.id],
        e.ultimate,
      );
      sound.effect(e.ultimate ? 'evolution' : 'levelup');
    }
    if (e.type === 'arrive') {
      toast(e.final ? '最终决战 · 肉山' : names[e.code] + ' 来袭', true);
      sound.effect('blast');
    }
    if (e.type === 'pickup' || e.type === 'revive' || e.type === 'rune' || e.type === 'bounty') {
      toast(
        e.type === 'bounty'
          ? names[e.code] + ' 已击杀　+750 金'
          : e.type === 'rune'
            ? runeNames[e.id]
            : e.type === 'revive'
              ? '原地复活'
              : '获得不朽之守护',
        e.type !== 'rune',
      );
      sound.effect('rune');
    }
    if (e.type === 'damage' && e.id === s.units[0].id && e.source !== e.id) sound.effect('hurt');
    if (['slash', 'arrow', 'jump', 'arc', 'death', 'smash', 'lightning'].includes(e.type))
      sound.effect(
        {
          arrow: 'shot',
          jump: 'slash',
          arc: 'chain',
          death: 'kill',
          smash: 'blast',
          lightning: 'chain',
        }[e.type] || e.type,
      );
  }
  view.events(s, events);
}
function loop(now) {
  if (s && !panel) {
    carry += Math.min(0.16, (now - last) / 1000);
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    while (carry >= DT && !s.result && !s.pending) {
      step(
        s,
        joy?.dx ?? held('d', 'arrowright') - held('a', 'arrowleft'),
        joy?.dy ?? held('s', 'arrowdown') - held('w', 'arrowup'),
      );
      carry -= DT;
    }
    consume();
    view.draw(s);
    if (s.tick >= nextHud || s.pending || s.result) {
      sync();
      nextHud = s.tick + 5;
    }
    if (s.result) {
      if (saveKey && read('run')?.id === saveKey) write('run', null);
      show('result');
      sound.effect(s.result);
    } else if (s.pending) {
      show('level');
      sound.effect('levelup');
    } else if (s.tick - lastSave > 300) save();
  }
  last = now;
  requestAnimationFrame(loop);
}
showHome();
requestAnimationFrame(loop);
