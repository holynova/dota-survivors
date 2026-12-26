import { HEROES, TALENTS, ITEMS, ENEMIES, SKILLS, shop, valueOfItem, stats } from './core/index.js';
import { art, face, tile, mark, svg } from './art.js';
export const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':');
const roles = {
  ember: ['近战', '吸血', '战士'],
  frost: ['远程', '冰冻', '游侠'],
  storm: ['连锁', '召唤', '术士'],
};
const ids = Object.keys(HEROES);
const recipes = Object.values(ITEMS).filter((i) => i.parts);
const sound = (muted) =>
  `<button data-a="music" class="sq music" aria-label="${muted ? '开启声音' : '关闭声音'}">${svg(muted ? 'mute' : 'sound')}</button>`;
const label = (t) => `<div class="line"><i></i>${t}<i></i></div>`;
const close = `<button data-a="close" class="sq close" aria-label="关闭">${svg('cross')}</button>`;
const coin = (n) => `<span class="coin">${svg('gold')}${n}</span>`;
const mode = (s) => (s.mode === 'trial' ? '试炼' : '征战');
const slot = (s, i) => (s.items[i] ? tile(s.items[i]) : '<i class="empty"></i>');
const slots = (s) => Array.from({ length: 6 }, (_, i) => slot(s, i)).join('');
export function lobby(hero, save, muted) {
  const h = HEROES[hero],
    [type, skill, role] = roles[hero];
  return `<img class="wall" alt="" src="${art(hero)}"><div class="shade"></div>
    <div class="sparks">${Array.from({ length: 26 }, (_, i) => `<i style="left:${19 + Math.random() * 80}%;bottom:${Math.random() * 37}%;animation-delay:-${Math.random() * 6}s;animation-duration:${5 + Math.random() * 6}s"></i>`).join('')}</div>
    <header><div class="brand">${mark}<div>遗迹幸存者<small>R E L I C F A L L</small></div></div>
    <nav><button data-a="help" aria-label="战斗指南">${svg('book')}<span>战斗指南</span></button><button data-a="records" aria-label="战绩">${svg('trophy')}<span>战绩</span></button>${sound(muted)}</nav></header>
    <main>
      <div class="picker"><div class="subhead">选择英雄<span></span></div>
      <div class="faces">${ids.map((id) => `<button data-a="hero" data-id="${id}" aria-label="${HEROES[id].title}" aria-pressed="${id === hero}">${face(id)}</button>`).join('')}</div></div>
      <div class="bio"><div class="heroName"><h1>${h.title}</h1><b>${h.name}</b></div>
        <div class="traits">${role}<i></i>${type}<i></i>${skill}</div></div>
      <div class="abilities">
        <div>${tile(hero)}<section><h3>${h.attack}<small>自动攻击</small></h3><p>${h.desc}</p></section></div>
        <div>${tile(hero + 'Ult')}<section><h3>${h.ult}<small>终极技能</small></h3><p>${h.ultDesc}</p></section></div>
      </div>
      <div class="actions">
        <button class="primary" data-a="start">${svg('blades')}开始征战 <small>10 分钟</small></button>
        <button class="steel" data-a="trial">${svg('clock')}90 秒试炼</button>
      </div>
      ${save ? `<button class="resume" data-a="load">${svg('play')}继续征战 · ${HEROES[save.hero].title}　Lv.${save.level}　${clock(save.time)}</button>` : ''}
    </main>`;
}
export const hud = (
  s
) => `<div class="heroHud"><div class="photo">${face(s.hero)}<b id="level"></b></div>
  <div class="vitals"><div class="topline"><b>${HEROES[s.hero].title}</b><span id="hp"></span></div><div class="bar"><i id="life"></i></div><div class="bar exp"><i id="xp"></i></div></div></div>
  <div class="duration"><div id="time"></div><span id="wave"></span></div>
  <div class="upper"><div id="kills"></div><button class="sq" data-a="pause" aria-label="暂停">${svg('pause')}</button></div>
  <div id="boss" hidden><div id="bossName"></div><div class="bar"><i id="bossLife"></i></div></div>
  <div id="buffs"></div><div id="talent"></div>
  <div id="intro"></div>
  <div class="gearbar"><button class="shop" data-a="shop" aria-label="装备商店">${svg('cart')}<span id="gold"></span><kbd>B</kbd></button>
    <button class="slots" data-a="shop" aria-label="查看装备" id="slots"></button><button id="next" data-a="shop"></button></div>
  <div class="controls"><button data-a="dash" id="dash" aria-label="闪避">${tile('dash')}<i></i><span></span><kbd>空格</kbd></button>
  <button data-a="ult" id="ult" aria-label="终极技能">${tile(s.hero + 'Ult')}<i></i><span></span><kbd>R</kbd></button></div>`;
export function route(s, target) {
  const offers = shop(s);
  const pick =
    offers.find((i) => i.id === target && !i.owned) || offers.find((i) => i.parts && i.recommended);
  return {
    offers,
    pick,
    next: !pick
      ? null
      : !pick.missing.length || pick.topUp
        ? pick
        : offers.find((i) => i.id === pick.missing[0]),
  };
}
const $ = (id) => document.getElementById(id);
function set(id, txt) {
  const el = $(id);
  if (el.textContent !== txt) el.textContent = txt;
}
const bar = (id, v) => ($(id).style.width = Math.min(1, Math.max(0, v)) * 100 + '%');
function skill(id, v, txt) {
  const el = $(id);
  el.classList.toggle('ready', v >= 1);
  el.children[1].style.height = (1 - v) * 100 + '%';
  el.children[2].textContent = v >= 1 ? '' : txt;
}
export function updateHud(s, target, touch) {
  const p = s.player;
  set('level', s.level);
  set('hp', Math.ceil(p.hp) + ' / ' + p.maxHp);
  bar('life', p.hp / p.maxHp);
  bar('xp', s.xp / s.xpNext);
  set('time', clock(Math.ceil(s.duration - s.time)));
  set('wave', mode(s) + ' · 第 ' + s.wave + ' 波');
  set('kills', '击杀  ' + s.kills);
  set('gold', s.gold + ' 金');
  if (s.talent && !$('talent').childElementCount)
    $('talent').innerHTML = tile(s.talent) + ' ' + TALENTS[s.talent].name;
  const key = [s.items, target, s.gold, s.status].join('|');
  if ($('slots').dataset.key !== key) {
    $('slots').dataset.key = key;
    $('slots').innerHTML = slots(s);
    const { next } = route(s, target);
    $('next').innerHTML = next
      ? `${tile(next.id)}${next.canBuy ? (next.parts ? '可合成 ' : '可购买 ') : ''}${next.name} ${next.cost} 金`
      : '';
    $('next').hidden = !next;
    $('next').classList.toggle('lit', !!next?.canBuy);
    document.querySelector('.shop').classList.toggle('lit', !!next?.canBuy);
  }
  set(
    'buffs',
    [
      [p.frenzy, '剑速翻倍'],
      [p.buffs.haste, '疾行'],
      [p.buffs.fury, '狂怒'],
    ]
      .filter(([t]) => t > 0)
      .map(([t, name]) => name + ' ' + Math.ceil(t) + '秒')
      .join('　')
  );
  const chief = s.enemies.find((e) => e.boss);
  $('boss').hidden = !chief;
  if (chief) {
    bar('bossLife', chief.hp / chief.maxHp);
    set(
      'bossName',
      ENEMIES.boss.name +
        (chief.phase === 2 ? ' · 狂暴' : '') +
        '　' +
        Math.ceil((chief.hp / chief.maxHp) * 100) +
        '%'
    );
  }
  skill('dash', 1 - p.dashCd / p.dashMax, p.dashCd.toFixed(1));
  skill('ult', p.charge / 100, Math.floor(p.charge) + '%');
  set(
    'intro',
    s.time < 5
      ? touch
        ? '拖动走位 · 自动攻击 · 右下释放技能'
        : 'WASD 移动　·　自动攻击　·　空格闪避　·　R 大招　·　B 商店'
      : ''
  );
}
const pane = (title, html, cls = '', allow = true) =>
  `<div class="pane ${cls}" role="dialog" aria-label="${title}">${allow ? close : ''}<h2>${title}</h2>${html}</div>`;
const btn = (a, t, cls = 'primary') => `<button data-a="${a}" class="${cls}">${t}</button>`;
const recipe = (item, s) =>
  `<div class="formula">${item.parts.map((id) => `<div class="${s?.items.includes(id) ? 'owned' : ''}">${tile(id)}<span>${ITEMS[id].name}</span></div>`).join('<b>+</b>')}${svg('arrow')}<div>${tile(item.id)}<span>${item.name}</span></div></div>`;
export function guide(tab) {
  const body =
    tab === 'awaken'
      ? `<p>6 级觉醒，每位英雄的三条路线只能选一条。本局内持续生效。</p>
    <div class="talents">${ids
      .map(
        (id) =>
          `<section><h3>${HEROES[id].title}</h3>${Object.values(TALENTS)
            .filter((t) => t.hero === id)
            .map((t) => `<div>${tile(t.id)}<b>${t.name}</b><p>${t.desc}</p></div>`)
            .join('')}</section>`
      )
      .join('')}</div>`
      : tab === 'forge'
        ? `<p>两件材料各 60 金，另付 30 金合成。成品继承材料属性，所有英雄通用。</p>
    <div class="bookgrid">${recipes.map((i) => `<div>${recipe(i)}<p>${i.desc}</p></div>`).join('')}</div>`
        : tab === 'enemy'
          ? `<div class="notes">
    <h3>清理小怪，留好退路</h3><p>地鬼包围，猎犬疾追，巨魔挡路。优先处理远处的弓手和绕行的幽影，避免被逼到墙角。</p>
    <h3>双斧督军</h3><p>红色冲锋路径锁定后，向侧面移动。不要沿着冲锋方向逃跑。</p>
    <h3>邪眼祭司</h3><p>同时封锁脚下和前路。看到紫色预警时立刻转弯，从魔弹的间隙穿过。</p>
    <h3>灭世魔君</h3><p>冲锋、落石、震荡环依次施放。半血狂暴，震荡环内侧也有爆炸。留一次闪避越过危险区。</p></div>`
          : `<div class="notes"><h3>在倒计时结束前，击败灭世魔君</h3><p>征战共 10 分钟，最后 50 秒决战。试炼压缩至 90 秒，最后 22 秒决战。击败首领立即获胜。</p>
    <h3>自动索敌，主动闪避</h3><p>用 WASD、方向键或拖动屏幕移动。接触敌人会受伤。空格闪避可穿过敌群，充能满后按 R 施放大招。触屏点右下技能。</p>
    <h3>收集经验，强化招式</h3><p>靠近蓝色碎晶升级，按 1、2、3 选强化。6 级时三选一觉醒，整局生效。绿色神符回血，红色双倍伤害，金色加速，蓝色吸取全场经验。</p>
    <h3>随时按 B 打开商店，战斗暂停</h3><p>击杀直接获得金币。点选目标装备，再购买材料进行合成。六格满时可出售装备。按 Esc 暂停，征战自动存档，试炼不占存档。</p></div>`;
  return pane(
    '战斗指南',
    `<div class="tabs">${[
      ['rules', '玩法'],
      ['awaken', '觉醒'],
      ['forge', '装备合成'],
      ['enemy', '敌军图鉴'],
    ]
      .map(
        ([id, t]) =>
          `<button class="${id === tab ? 'active' : ''}" data-a="page" data-id="${id}">${t}</button>`
      )
      .join('')}</div>${body}`,
    'guide'
  );
}
export function market(s, target, sellId) {
  const { offers, pick } = route(s, target);
  const current = offers.find((i) => i.id === target && i.parts) || pick || offers[6];
  const parts = current.parts.map((id) => offers.find((i) => i.id === id));
  const sale = s.items.includes(sellId) && ITEMS[sellId];
  return pane(
    '装备商店',
    `<div class="wallet">${coin(s.gold)}</div>
  <div class="store"><section class="recipes"><h3>选择合成目标</h3>
  ${offers
    .filter((i) => i.parts)
    .sort((a, b) => Number(b.hero === s.hero) - Number(a.hero === s.hero))
    .map(
      (i) =>
        `<button data-a="track" data-id="${i.id}" class="${i.id === current.id ? 'active' : ''}">${tile(i.id)}<span>${i.name}<small>${i.owned ? '已装备' : i.canBuy ? '可合成' : i.hero === s.hero ? '本命推荐' : '通用'}</small></span></button>`
    )
    .join('')}</section>
  <section class="forge"><h3>${current.name}</h3><p>${current.desc}</p>
  ${recipe(current, s)}
  <div class="parts">${parts.map((i) => `<button data-a="buy" data-id="${i.id}" ${!i.canBuy || current.owned ? 'disabled' : ''}>${tile(i.id)}<span>${i.name}　${i.owned ? '已备齐' : coin(i.cost)}<small>${i.desc}</small></span></button>`).join('')}</div>
  <button class="primary" data-a="buy" data-id="${current.id}" ${current.canBuy ? '' : 'disabled'}>${current.canBuy ? (current.topUp ? '补齐并合成' : '立即合成') : current.reason || '暂不可用'} ${current.owned ? '' : current.canBuy ? coin(current.cost) : '· ' + (current.topUp ? '补齐共 ' : '合成费 ') + current.cost + ' 金'}</button></section></div>
  <div class="inventory"><span>装备 ${s.items.length}/6</span>${Array.from({ length: 6 }, (_, i) => (s.items[i] ? `<button data-a="offer" data-id="${s.items[i]}" aria-label="出售${ITEMS[s.items[i]].name}">${slot(s, i)}</button>` : slot(s, i))).join('')}
  ${sale ? `<button class="sale" data-a="sell" data-id="${sale.id}">出售${sale.name} +${Math.floor(valueOfItem(sale.id) / 2)} 金</button>` : '<small>点装备可出售</small>'}</div>
  <div class="foot">${btn('close', '返回战斗', 'steel')}</div>`,
    'market'
  );
}
export function level(s) {
  return pane(
    s.level === 6 ? '英雄觉醒' : '选择强化',
    `${label(s.level === 6 ? HEROES[s.hero].title + ' · 本局仅选一项' : '英雄等级 ' + s.level)}
    <div class="cards">${s.choices
      .map(
        (
          c,
          i
        ) => `<button data-a="choose" data-id="${c.id}" class="${c.recommended ? 'recommended' : ''}"><kbd>${i + 1}</kbd>${c.recommended ? '<small>推荐</small>' : ''}
      ${tile(c.id === 'main' ? s.hero : c.id)}<div><h3>${c.name} ${s.level === 6 ? '' : `<b>Lv.${c.level}</b>`}</h3><p>${c.desc}</p></div>
      <em>${c.hint}</em></button>`
      )
      .join('')}</div>`,
    'level',
    false
  );
}
export function evolve(s) {
  const i = ITEMS[s.evolution];
  return pane(
    '神装铸成',
    `<div class="reveal"><div></div>${tile(i.id)}</div><h2>${i.name}</h2><p>${i.desc}</p>${label(i.parts.map((id) => ITEMS[id].name).join(' ＋ '))}${btn('close', '携装再战')}`,
    'evolve',
    false
  );
}
function summary(s) {
  return `${label(HEROES[s.hero].title + ' · Lv.' + s.level + '　' + mode(s) + ' ' + clock(s.time))}
    <div class="nums"><span>击杀<b>${s.kills}</b></span><span>精英<b>${s.elites}</b></span><span>伤害<b>${Math.floor(s.damage).toLocaleString()}</b></span><span>金币<b>${s.earned}</b></span></div>
    <div class="summarySlots">${slots(s)}</div>${s.talent ? `<p class="spec">${tile(s.talent)} ${TALENTS[s.talent].name} · ${TALENTS[s.talent].desc}</p>` : ''}`;
}
export function pause(s, muted) {
  const b = stats(s);
  return pane(
    '战斗暂停',
    `${summary(s)}<p>攻击 ${Math.round(b.power)}　攻速 ${(1 / b.interval).toFixed(1)} / 秒　暴击 ${Math.round(b.crit * 100)}%</p>
    <div class="build">${Object.entries(s.skills)
      .filter(([, n]) => n)
      .map(
        ([k, n]) =>
          `<span>${tile(k === 'main' ? s.hero : k)} ${k === 'main' ? HEROES[s.hero].attack : SKILLS[k].name} ×${n}</span>`
      )
      .join('')}</div>
    <div class="foot">${sound(muted)}${btn('help', '指南', 'steel')}${btn('shop', '装备商店', 'steel')}</div>
    ${btn('close', '继续战斗')}${btn('home', s.mode === 'trial' ? '结束试炼' : '保存并退出', 'plain')}`,
    'center'
  );
}
export function results(s) {
  return pane(
    s.status === 'won' ? '遗迹守住了' : '征战失败',
    `<p>${s.status === 'won' ? '灭世魔君已被击败' : s.cause.startsWith('未能') ? s.cause : '被' + s.cause + '击败'}</p>${summary(s)}
    <div class="foot">${btn('home', '重选英雄', 'steel')}${btn('retry', '再战一局')}</div>`,
    'center',
    false
  );
}
export function records(log) {
  return pane(
    '最近战绩',
    log.length
      ? log
          .map(
            (r) =>
              `<div class="record">${face(r.hero)}<b>${HEROES[r.hero].title}</b><span>${mode(r)}　${clock(r.time)}</span><span>${r.kills} 击杀</span><b>${r.win ? '胜利' : '失败'}</b></div>`
          )
          .join('')
      : '<p>完成首局征战或试炼后，战绩将保存在这里。</p>',
    'center'
  );
}
export function unsaved() {
  return pane(
    '本局未保存',
    `<p>当前无法写入存档。可以继续战斗，或放弃本局回到选人页。已有存档会保留。</p><div class="foot">${btn('discard', '放弃本局', 'steel')}${btn('close', '返回暂停')}</div>`,
    'center'
  );
}
export function replace(s) {
  return pane(
    '开始新的征战？',
    `<p>当前保存了 ${HEROES[s.hero].title} Lv.${s.level} · ${clock(s.time)} 的进度。开始新局会覆盖这份存档。</p><div class="foot">${btn('load', '继续旧局', 'steel')}${btn('replace', '覆盖并开局')}</div>`,
    'center'
  );
}
