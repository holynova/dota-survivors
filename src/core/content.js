// Catalog data is shared by the HUD, the codex and the simulation. Positions use
// a right-handed screen angle (0 = east, pi / 2 = south), times use seconds.
export const HEROES = {
  ember: {
    id: 'ember',
    name: '赫铎',
    title: '烬锋',
    color: '#ff7d3f',
    desc: '巨剑横扫近敌，命中吸血。每两斩迸出贯穿焰刃。',
    attack: '碎焰斩',
    ult: '赤地王座',
    ultDesc: '震碎周围敌阵，吸取生命，随后 4 秒剑速翻倍。',
    hp: 260,
    speed: 175,
    power: 52,
    interval: 0.55,
    range: 152,
  },
  frost: {
    id: 'frost',
    name: '伊瑟',
    title: '霜翎',
    color: '#78deff',
    desc: '三箭齐射，贯穿并减速敌人。贴近可让数箭命中同一目标。',
    attack: '霜羽连珠',
    ult: '永夜雪崩',
    ultDesc: '冻结周围敌人 3 秒，向四面射出两圈穿透冰箭。',
    hp: 190,
    speed: 194,
    power: 32,
    interval: 0.54,
    range: 400,
  },
  storm: {
    id: 'storm',
    name: '维迦斯',
    title: '雷契',
    color: '#c491ff',
    desc: '闪电在四名敌人间跳跃，雷灵自动追击强敌。',
    attack: '游雷',
    ult: '诸天共鸣',
    ultDesc: '连续六次降下雷暴，优先锁定强敌并波及附近目标。',
    hp: 204,
    speed: 183,
    power: 31,
    interval: 0.56,
    range: 360,
  },
};

function enemy(id, name, hp, r, speed, damage) {
  return { id, name, hp, r, speed, damage };
}
export const ENEMIES = {
  grunt: enemy('grunt', '灰皮地鬼', 29, 16, 72, 10),
  hound: enemy('hound', '赤牙猎犬', 24, 14, 131, 12),
  archer: enemy('archer', '骸骨弓手', 37, 16, 68, 13),
  brute: enemy('brute', '铁甲巨魔', 115, 23, 54, 19),
  wisp: enemy('wisp', '噬魂幽影', 48, 15, 104, 14),
  reaver: enemy('reaver', '双斧督军', 370, 31, 89, 26),
  oracle: enemy('oracle', '邪眼祭司', 300, 28, 72, 23),
  boss: enemy('boss', '灭世魔君', 1900, 46, 82, 32),
};
export const RUNES = {
  heal: '生命神符',
  haste: '疾行神符',
  fury: '狂怒神符',
  vacuum: '聚灵神符',
};

function item(id, name, desc, cost, parts, hero) {
  return { id, name, desc, cost, parts, hero };
}
export const ITEMS = {
  blade: item('blade', '锻刃', '伤害 +18%', 60),
  fang: item('fang', '血牙', '暴击率 +12%', 60),
  wing: item('wing', '风羽', '攻速 +16%，移速 +8%', 60),
  prism: item('prism', '魔晶', '攻击范围 +16%', 60),
  heart: item('heart', '熔心', '生命上限 +55，每秒恢复 1 点生命', 60),
  coil: item('coil', '雷环', '伤害 +10%，大招充能 +25%', 60),
  cleave: item(
    'cleave',
    '裂地战斧',
    '每 2 击在目标脚下引爆地火，向两侧迸射焰刃',
    30,
    ['blade', 'heart'],
    'ember'
  ),
  feast: item(
    'feast',
    '饮血王冠',
    '每 3 击汲取周围敌人的生命，血量越低威力越高',
    30,
    ['fang', 'heart'],
    'ember'
  ),
  volley: item(
    'volley',
    '飓风长弓',
    '每次攻击追射 2 支贯穿冰箭，优先射向强敌',
    30,
    ['wing', 'blade'],
    'frost'
  ),
  nova: item(
    'nova',
    '极寒棱镜',
    '每 3 击在目标处激起冰爆，冻结敌群 1.3 秒',
    30,
    ['prism', 'wing'],
    'frost'
  ),
  arc: item('arc', '天罚权杖', '每 2 击召唤一道跳跃 6 次的天雷', 30, ['coil', 'prism'], 'storm'),
  swarm: item(
    'swarm',
    '风暴法球',
    '唤醒 2 只常驻雷灵，自主锁定并追击强敌',
    30,
    ['coil', 'fang'],
    'storm'
  ),
};
export const SKILLS = {
  power: { id: 'power', name: '锋芒', desc: '所有伤害 +20%', max: 6 },
  tempo: { id: 'tempo', name: '迅击', desc: '攻击速度 +16%', max: 5 },
  reach: { id: 'reach', name: '扩散', desc: '攻击与爆炸范围 +12%', max: 4 },
  armor: { id: 'armor', name: '铁壁', desc: '受到的伤害降低 8%，每秒恢复 0.8 生命', max: 4 },
  focus: { id: 'focus', name: '洞察', desc: '暴击率 +10%，暴击造成两倍伤害', max: 5 },
  flux: { id: 'flux', name: '涌能', desc: '大招充能 +25%，闪避冷却缩短 0.35 秒', max: 4 },
  magnet: { id: 'magnet', name: '灵引', desc: '吸取距离 +70，移动速度 +6%', max: 3 },
  main: { id: 'main', name: '本命', desc: '英雄招式强化', max: 4 },
};
export const MASTERY = {
  ember: '横扫角度 +26°，吸血增强，额外迸出 1 道焰刃',
  frost: '齐射额外射出 1 支冰箭，穿透次数 +1',
  storm: '闪电多跳跃 1 次，召唤 1 只常驻雷灵',
};

// A single, mutually exclusive specialization changes how this hero plays.
function talent(id, hero, name, desc, hint) {
  return { id, hero, name, desc, hint, level: 1, max: 1 };
}
export const TALENTS = {
  spin: talent('spin', 'ember', '烈焰回旋', '每次闪避结束，向四周劈出十二道贯穿焰刃。', '冲进敌群清场'),
  lion: talent(
    'lion',
    'ember',
    '狮心不灭',
    '生命低于一半时，普攻吸血翻倍，攻击速度提高 45%。',
    '残血反击'
  ),
  comet: talent(
    'comet',
    'ember',
    '天坠重剑',
    '每四斩在目标处降下重剑，造成三倍范围伤害。',
    '持续压制强敌'
  ),
  winter: talent(
    'winter',
    'frost',
    '寒霜足迹',
    '闪避时在出发处留下冰爆，冻结周围敌人 2 秒。',
    '拉开近身距离'
  ),
  needle: talent(
    'needle',
    'frost',
    '裂空一箭',
    '每三次齐射追加一支金箭，贯穿整条战线，造成四倍伤害。',
    '对准首领爆发'
  ),
  echo: talent(
    'echo',
    'frost',
    '霜影双生',
    '每四次齐射召出两道幻影，各自向目标射出三支冰箭。',
    '多角度夹击'
  ),
  spear: talent(
    'spear',
    'storm',
    '贯天雷枪',
    '大招额外落下四道雷暴，连续追踪精英和首领。',
    '延长大招爆发'
  ),
  pact: talent('pact', 'storm', '雷灵契约', '立刻召唤三只额外雷灵，常驻身边并自主追敌。', '召唤流'),
  vortex: talent('vortex', 'storm', '引力风暴', '每四次普攻生成风暴，吸拢附近小怪后引爆。', '聚怪连锁'),
};
