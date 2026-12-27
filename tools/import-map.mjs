import fs from 'node:fs';
import sharp from 'sharp';
import MPQ from 'mdx-m3-viewer/dist/cjs/parsers/mpq/archive.js';
import BLP from 'mdx-m3-viewer/dist/cjs/parsers/blp/image.js';
import { createHash } from 'node:crypto';
if (
  !process.argv[2] ||
  createHash('sha256').update(fs.readFileSync(process.argv[2])).digest('hex') !==
    '326d7ea8fb2bf20bd540259ebc3e80d398cf1be79fe1827691927c9008107495'
)
  throw Error('请提供本项目使用的 DotA v6.83d.w3x 原始文件');
const a = new MPQ.default();
a.load(new Uint8Array(fs.readFileSync(process.argv[2])), true);
const dir = '.artifacts/map/';
function tga(b) {
  b = Buffer.from(b);
  const width = b.readUInt16LE(12),
    height = b.readUInt16LE(14),
    channels = b[16] / 8;
  if (b[2] !== 2 || ![3, 4].includes(channels)) throw Error('unsupported TGA');
  const p = b.subarray(18 + b[0], 18 + b[0] + width * height * channels);
  for (let i = 0; i < p.length; i += channels) {
    const t = p[i];
    p[i] = p[i + 2];
    p[i + 2] = t;
  }
  return sharp(p, { raw: { width, height, channels } }).flip(!(b[17] & 32));
}
globalThis.ImageData = class {
  constructor(width, height) {
    Object.assign(this, { data: new Uint8ClampedArray(width * height * 4), width, height });
  }
};
function blp(bytes) {
  const im = new BLP.BlpImage();
  im.load(new Uint8Array(bytes));
  const { data, width, height } = im.getMipmap(0);
  return sharp(Buffer.from(data), { raw: { width, height, channels: 4 } });
}
const get = (name) => a.get(name)?.bytes();
const read = (name) => Buffer.from(get('Units\\' + name) || []).toString('utf8');
function slk(name) {
  let x = 1,
    y = 1,
    rows = [null, {}];
  for (const line of read(name + '.slk').split(/[\n\r]+/)) {
    if (!line.startsWith('C;')) continue;
    const [coords, k] = line.split(';K');
    for (const v of coords.split(';'))
      if (v[0] === 'X') x = +v.slice(1);
      else if (v[0] === 'Y') y = +v.slice(1);
    if (k != null) (rows[y] ??= {})[y === 1 ? x : rows[1][x]] = k.replace(/^"|"$/g, '');
  }
  return Object.fromEntries(
    rows
      .slice(2)
      .filter(Boolean)
      .map((r) => [r[rows[1][1]], r]),
  );
}
function txt(base) {
  const out = {};
  for (const f of ['Campaign', 'Common', 'Human', 'Item', 'Neutral', 'NightElf', 'Orc', 'Undead']) {
    if (base === 'Item' && f !== 'Item') continue;
    for (const suf of ['Strings', 'Func']) {
      const text = read(f + (base === 'Item' ? '' : base) + suf + '.txt');
      let cur = {};
      for (const l of text.split(/[\n\r]+/)) {
        if (/^\[....\]$/.test(l)) cur = out[l.slice(1, 5)] ??= {};
        else if (l.includes('=')) {
          let i = l.indexOf('=');
          cur[l.slice(0, i).toLowerCase()] = l.slice(i + 1).replace(/^"|"$/g, '');
        }
      }
    }
  }
  return out;
}
const units = txt('Unit'),
  skills = txt('Ability'),
  items = txt('Item'),
  ua = slk('UnitAbilities'),
  ui = slk('UnitUI'),
  ab = slk('AbilityData'),
  weap = slk('UnitWeapons'),
  balance = slk('UnitBalance');
function resolve(name) {
  if (!name) return;
  for (const key of [
    name,
    name.replace(/\.tga$/i, '.blp'),
    name.replace(/\.blp$/i, '.tga'),
    name.replace(/\.mdl$/i, '.mdx'),
    name + '.mdx',
    name + '.blp',
  ]) {
    if (a.get(key)) return key;
  }
}

const out = 'public/dota/',
  prices = slk('ItemData');
for (const path of [out, dir]) fs.mkdirSync(path, { recursive: true });
const parts = [];
for (const k of ['TL', 'TR', 'BL', 'BR'])
  parts.push({
    input: await tga(get('LoadingScreen' + k + '.tga'))
      .png()
      .toBuffer(),
    left: k[1] === 'L' ? 0 : 512,
    top: k[0] === 'T' ? 0 : 512,
  });
await sharp({ create: { width: 1024, height: 768, channels: 3, background: 'black' } })
  .composite(parts)
  .webp({ quality: 96 })
  .toFile(out + 'splash.webp');
await blp(get('war3mapMap.blp'))
  .webp({ quality: 95 })
  .toFile(out + 'map.webp');
const roster = {
  Nbbc: ['A05G', 'A047', 'A00K', 'A0M1'],
  Nbrn: ['A026', 'A2WF', 'A2O2', 'A0VC'],
  Hmbr: ['A020', 'A2WQ', 'A0N5', 'A29G'],
  ugho: [],
  unec: [],
  ncnk: ['Awrs'],
  ndtw: ['ACen'],
  nfsh: ['Anh1'],
  edry: [],
  o00C: [],
  Opgh: ['A0I6', 'A0S1', 'A0C6', 'A0E2'],
  U00F: ['A06I', 'A06K', 'A06D', 'A0FL'],
  n00L: ['ANss', 'A14B', 'ACtc'],
};
const gear = 'I0GX I0H0 I0H1 I0AW I0AY I099 I0BE I08G I08H I095 I0MI I0GJ I08O I0AP I047 I044 I048'.split(' ');
const book = {},
  rows = [
    '# DotA v6.83d 资源对照表',
    '',
    '从用户提供的地图读取，只解析档案和对象表。运行时使用下表中的对象和英雄技能顺序。客户端路径表示这张地图没有打包相应文件。英雄头像、缺失的技能图标和不朽之守护用像素画补齐。单位的战场动作均用像素图集呈现。',
    '',
    '地图内还读取了 LoadingScreen{TL,TR,BL,BR}.tga 和 war3mapMap.blp。中路战场另绘，未读取或执行地图脚本。',
    '',
    '|编号|对象|原图标路径|图标|模型路径|模型|',
    '|---|---|---|---|---|---|',
  ];
const csv = [['kind', 'rawcode', 'name', 'icon', 'icon in archive', 'model', 'model in archive']];
let icons = 0;
for (const [key, table, selected] of [
  ['单位', units, Object.keys(roster)],
  ['技能', skills, [...Object.values(roster).flat(), 'Aamk']],
  ['物品', items, gear],
]) {
  for (const [id, v] of Object.entries(table)) {
    const path = resolve(v.art),
      model = key === '单位' ? ui[id]?.file : null;
    csv.push([key, id, v.name, v.art, path, model, resolve(model)]);
  }
  for (const id of selected) {
    const v = table[id],
      path = resolve(v.art),
      model = key === '单位' ? ui[id]?.file : null;
    const label = (file) => (file ? (resolve(file) ? '内嵌' : '客户端') : '—');
    rows.push('|' + [id, v.name, v.art, label(v.art), model || '—', label(model)].join('|') + '|');
    if (path) {
      icons++;
      await (/\.tga$/i.test(path) ? tga : blp)(get(path))
        .webp({ lossless: true })
        .toFile(out + id + '.webp');
    }
    const d = (book[id] = { name: v.name, embedded: Boolean(path) });
    if (roster[id]) {
      const ids = [ua[id].abilList, ua[id].heroAbilList].join(',').split(',');
      if (roster[id].some((k) => !ids.includes(k))) throw Error('技能与单位不匹配 ' + id);
      d.spells = roster[id];
      const b = balance[id];
      if (b.Primary || b.primary)
        for (const k of ['AGI', 'STR', 'INT', 'STRplus', 'AGIplus', 'INTplus', 'spd']) d[k] = +b[k];
      d.range = +weap[id]?.rangeN1 || 0;
    } else if (table === skills) {
      d.key = v.hotkey;
      for (const [key, col] of [
        ['cd', 'Cool'],
        ['cost', 'Cost'],
      ])
        d[key] = [1, 2, 3, 4].map((i) => +ab[id]?.[col + i] || 0);
    } else {
      d.gold = +prices[id]?.goldcost || 0;
    }
  }
}
fs.writeFileSync('src/classic/map.json', JSON.stringify(book, null, 2) + '\n');
fs.writeFileSync('docs/map-assets.md', rows.join('\n') + '\n');
fs.writeFileSync(
  dir + 'inventory.csv',
  '\ufeff' +
    csv
      .map((row) => row.map((val) => '"' + String(val ?? '').replace(/"/g, '""') + '"').join(','))
      .join('\n'),
);
console.log(
  Object.keys(book).length,
  'records',
  icons,
  'embedded icons',
  csv.length - 1,
  'indexed',
  book.Nbbc,
);
