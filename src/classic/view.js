import { asset } from '../art.js';
import { clamp, TAU } from '../core/geometry.js';
import { names } from './catalog.js';
export const art = (k) => asset('dota/' + k + '.webp');
const rows = 'Nbbc Nbrn Hmbr ugho unec ncnk ndtw nfsh Opgh U00F n00L edry o00C'.split(' ');
const heights = [82, 79, 71, 48, 55, 78, 57, 57, 82, 82, 112, 57, 45];
const colors = {
  net: '#b3bdfc',
  hook: '#c9fc51',
  call: '#ff3520',
  stomp: '#ffb057',
  slam: '#ff5128',
};
export const runeNames = { I0H0: '双倍伤害', I0GX: '恢复', I0H1: '加速' };
const imgs = {};
for (const key of ['lane', 'units', 'map', 'I0AW', ...Object.keys(runeNames)]) {
  const img = new Image();
  img.src = art(key);
  imgs[key] = img;
}
export const ready = Promise.all(Object.values(imgs).map((i) => i.decode()));
function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function label(c, x, y, text, color = '#fff1c2', size = 15) {
  c.lineWidth = 3;
  c.strokeStyle = '#100d0c';
  c.fillStyle = color;
  c.textAlign = 'center';
  c.font = 'bold ' + size + 'px system-ui';
  c.strokeText(text, x, y);
  c.fillText(text, x, y);
}
function bolt(c, x, y, a, b, t) {
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 1; i < 12; i++) {
    const k = i / 12;
    c.lineTo(
      x + (a - x) * k + Math.sin(t * 0.2 + i * 15) * 9,
      y + (b - y) * k + Math.cos(i * 12 + t) * 9,
    );
  }
  c.lineTo(a, b);
  c.strokeStyle = '#4476ff';
  c.lineWidth = 7;
  c.stroke();
  c.strokeStyle = '#cbffff';
  c.lineWidth = 2.5;
  c.stroke();
}
function swipe(c, r, a, color, n = 1) {
  c.save();
  c.scale(1, 0.69);
  // A tapered trail with a white hot leading edge, in the actor's local space.
  for (let i = 0; i < n; i++) {
    c.rotate(TAU / n);
    for (let j = 0; j < 16; j++) {
      const angle = a - j * 0.127,
        d = r * (1 - j * 0.011);
      c.beginPath();
      c.arc(0, 0, d, angle - 0.15, angle);
      c.globalAlpha = (1 - j / 16) ** 1.3;
      c.strokeStyle = color;
      c.lineWidth = 1 + (1 - j / 16) * r * 0.154;
      c.stroke();
      if (j < 9) {
        c.strokeStyle = '#fff6c8';
        c.lineWidth = (9 - j) * 0.51;
        c.stroke();
      }
    }
  }
  c.restore();
}
function warning(c, skill, t) {
  const { x, y, angle, op, r, delay, end } = skill;
  const f = 1 - (end - t) / delay,
    color = colors[op];
  c.save();
  c.translate(x, y);
  c.globalAlpha = 0.5 + 0.33 * f;
  if (op === 'hook') {
    c.rotate(angle);
    const g = c.createLinearGradient(0, -34, 0, 34);
    g.addColorStop(0, '#558c0300');
    g.addColorStop(0.5, '#c2e739');
    g.addColorStop(1, '#558c0300');
    c.fillStyle = g;
    c.fillRect(0, -34, r, 68);
    c.fillStyle = '#fffda3';
    for (let i = 0; i < r * f; i += 25) c.fillRect(i, -2, 12, 4);
  } else {
    glow(c, 0, 0, r, color);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color + '11');
    g.addColorStop(0.79, color + '99');
    g.addColorStop(1, color + '00');
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    for (let j = 0; j < 12; j++) {
      c.rotate(TAU / 12);
      c.fillStyle = color;
      c.fillRect(r * (1 - f) * 0.8, -2, 12, 4);
    }
  }
  c.restore();
}
function drawUnit(c, e, s) {
  const player = s.units[0] === e,
    t = s.tick;
  if (!e.hp) return;
  const row = rows.indexOf(e.code);
  if (row === -1) return;
  const h = heights[row] * (e.final ? 1.21 : player ? 1.08 : 1);
  const spin = e.status.immunity;
  const frame =
    e.kind === 'ward'
      ? Math.floor(t / 11) % 4
      : e.swing > t || e.skill || spin || e.status.jumping
        ? 3
        : e.walk
          ? 1 + (Math.floor(t / 8) % 2)
          : 0;
  const bounce = e.walk ? Math.sin(t * 0.42) * 2 : Math.sin(t * 0.075 + e.id) * 1.1;
  c.save();
  c.translate(Math.round(e.x), Math.round(e.y));
  c.fillStyle = '#08090bbc';
  c.beginPath();
  c.ellipse(0, 0, h * 0.37, h * 0.125, 0, 0, TAU);
  c.fill();
  if (player || e.elite || e.kind === 'ward')
    glow(c, 0, -h * 0.32, h * 0.81, player ? '#fff2bb74' : e.elite ? '#e44a2060' : '#72ef5599');
  if (e.rot) glow(c, 0, -30, 133, '#acff4d9a');
  if (e.status.call || e.status.mail || e.status.double || e.status.aura)
    glow(c, 0, -34, h * 0.78, e.status.call ? '#ff451f' : e.status.mail ? '#ffb34c' : '#6bdfff');
  c.save();
  if (!!e.left !== (row >= 3 && row <= 10)) c.scale(-1, 1);
  if (spin && t % 14 < 7) c.scale(-1, 1);
  if (e.status.jumping) c.globalAlpha = 0.48;
  c.drawImage(imgs.units, frame * 192, row * 128, 192, 128, -h * 0.75, -h + bounce + 4, 1.5 * h, h);
  c.restore();
  if (spin) {
    c.save();
    c.translate(0, -29);
    glow(c, 0, 0, 115, '#ff560064');
    for (let i = 0; i < 32; i++) {
      const a = i * 2.4 + t * 0.17,
        d = 51 + ((i * 19 + 2 * t) % 77);
      c.fillStyle = i % 3 ? '#ffb34e' : '#ff5629';
      c.fillRect(Math.cos(a) * d, Math.sin(a) * d * 0.55 - (i % 8) * 3, 3 + (i % 4), 3);
    }
    swipe(c, 109, t * 0.31, '#ff5c17e8', 3);
    swipe(c, 69, t * 0.31 + 1, '#ffc32cdd', 2);
    c.restore();
  }
  if (e.rot)
    for (let i = 0; i < 22; i++) {
      const a = (TAU * i) / 22 + t * 0.028,
        d = (i * 31 + t * 1.5) % 117;
      c.fillStyle = i % 2 ? '#afff48b9' : '#a3c414aa';
      c.fillRect(Math.cos(a) * d, Math.sin(a) * d * 0.66 - 16, 7, 8);
    }
  const status = e.status.stun
    ? '眩晕'
    : e.status.root
      ? '缠绕'
      : e.status.taunt
        ? '嘲讽'
        : e.status.silence
          ? '沉默'
          : e.status.hunger
            ? '饥渴'
            : '';
  const y = -h - 7;
  if (player || e.elite || e.hp < e.maxHp || e.team === 1) {
    const w = player ? 64 : e.elite ? 80 : 36;
    c.fillStyle = '#130d0c';
    c.fillRect(-w / 2 - 1, y - 1, w + 2, 7);
    c.fillStyle =
      e.team === 1 ? '#89ee47' : e.status.chill ? '#6cdaff' : e.elite ? '#ff602e' : '#dc3731';
    c.fillRect(-w / 2, y, (w * e.hp) / e.maxHp, 5);
  }
  if (e.elite || status)
    label(c, 0, y - 6, status || names[e.code], status ? '#ffdf8d' : '#ffbf84', 14);
  if (player && !status) {
    c.fillStyle = '#ffeb82';
    c.beginPath();
    c.moveTo(-6, y - 14);
    c.lineTo(6, y - 14);
    c.lineTo(0, y - 7);
    c.fill();
  }
  c.restore();
}
function effect(c, e, t) {
  const age = t - e.born,
    k = age / e.life;
  c.save();
  c.translate(e.x, e.y - 24);
  c.globalAlpha = Math.min(1, 1.5 * (1 - k));
  const dx = e.x2 - e.x,
    dy = e.y2 - e.y;
  switch (e.type) {
    case 'arc':
      bolt(c, 0, 0, dx, dy, t);
      break;
    case 'lightning':
      bolt(c, 0, -750, 0, 0, t);
      glow(c, 0, 0, 92, '#b5eaff');
      break;
    case 'hook': {
      c.setLineDash([9, 3]);
      c.strokeStyle = '#c5b69a';
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(dx, dy);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(dx, dy, 14, 0, Math.PI * 1.6);
      c.stroke();
      break;
    }
    case 'jump':
    case 'arrow':
    case 'ally': {
      c.strokeStyle =
        e.type === 'jump'
          ? '#fff1ce'
          : e.type === 'ally'
            ? '#9bff45'
            : e.ice
              ? '#79eaff'
              : '#ffd296';
      c.lineWidth = e.type === 'jump' ? 7 : 3;
      c.beginPath();
      c.moveTo(dx * k, dy * k);
      c.lineTo(dx, dy);
      c.stroke();
      glow(c, dx, dy, 22, c.strokeStyle);
      break;
    }
    case 'gust':
      c.rotate(e.angle);
      c.translate(k * 400, 0);
      swipe(c, 135, 0.85, '#a3faff97');
      break;
    case 'helix':
    case 'shout':
    case 'smash':
    case 'net':
      glow(c, 0, 0, 96, e.type === 'net' ? '#85abff' : '#ff793a');
      swipe(
        c,
        (e.r || 144) * (0.4 + 0.6 * k),
        k * 7,
        e.type === 'net' ? '#c6afff' : '#ff6827b3',
        3,
      );
      break;
    case 'cleave':
    case 'slash':
      swipe(c, e.type === 'slash' ? 76 : 125, (e.angle ?? Math.atan2(dy, dx)) + k * 2, '#ffd08e9e');
      break;
    case 'death':
    case 'bite':
    case 'execute':
    case 'flare':
      for (let i = 0; i < 15; i++) {
        c.rotate(1.9);
        c.fillStyle = e.type === 'flare' ? '#fff799' : i % 2 ? '#ffb451' : '#ec463a';
        c.fillRect((e.type === 'flare' ? 135 : 55) * k * (1 + (i % 3) * 0.35), 0, 12, 4);
      }
      break;
    default:
      if (e.text) label(c, e.offset || 0, -40 - k * 42, e.text, e.color, e.size);
  }
  c.restore();
}
export class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.fx = [];
    this.hit = 0;
  }
  events(s, events) {
    const id = s.units[0].id;
    for (const e of events) {
      let life = 14;
      if (e.type === 'damage') {
        if (e.amount < 4) continue;
        if (e.id === id && e.source !== id) this.hit = 10;
        e.color = e.id === id ? '#ff8373' : e.amount >= 145 ? '#ffd968' : '#fff';
        e.text = (e.id === id ? '−' : '') + Math.round(e.amount);
        e.size = e.amount >= 145 ? 21 : 14;
        e.offset = (e.id % 3) * 14 - 14;
        life = 33;
      } else if (e.type === 'heal' && e.amount >= 4) {
        e.text = '+' + Math.round(e.amount);
        e.color = '#9aff8f';
        life = 27;
      } else if (e.type === 'block') {
        e.text = '法术抵挡';
        life = 47;
      } else if (['learn', 'revive', 'bought', 'pickup'].includes(e.type)) {
        e.type = 'flare';
        life = 43;
      } else if (e.type === 'cast') {
        if (e.op === 'call') e.type = 'shout';
        else continue;
      } else if (['heal', 'arrive', 'bounty', 'drop'].includes(e.type)) continue;
      this.fx.push({ ...e, life, born: s.tick });
    }
    if (this.fx.length > 180) this.fx = this.fx.slice(-180);
  }
  draw(s) {
    const c = this.c,
      el = this.canvas,
      w = el.clientWidth,
      h = el.clientHeight,
      p = s.units[0],
      t = s.tick;
    const d = Math.min(2, devicePixelRatio || 1);
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
    }
    const z = Math.max(w / 2400, h / 1600, clamp(Math.min(w / 720, h / 700), 0.68, 1.37));
    const cx = clamp(p.x, w / z / 2 - 1200, 1200 - w / z / 2),
      cy = clamp(p.y, h / z / 2 - 800, 800 - h / z / 2);
    c.setTransform(d * z, 0, 0, d * z, d * (w * 0.5 - cx * z), d * (h * 0.5 - cy * z));
    c.imageSmoothingEnabled = true;
    c.drawImage(imgs.lane, -1200, -800, 2400, 1600);
    c.imageSmoothingEnabled = false;
    for (const u of s.units) if (u.skill) warning(c, u.skill, t);
    for (const item of [...s.drops, ...(s.rune ? [s.rune] : [])]) {
      const key = item === s.rune ? item.id : 'I0AW',
        y = item.y + Math.sin(t * 0.09) * 3;
      glow(c, item.x, y, 46, '#fbf677');
      c.drawImage(imgs[key], item.x - 17, y - 17, 34, 34);
      label(c, item.x, y - 22, runeNames[key] || '不朽之守护', '#ffe593', 14);
    }
    for (const u of [...s.units].sort((a, b) => a.y - b.y)) drawUnit(c, u, s);
    for (const b of s.shots) {
      glow(c, b.x, b.y - 22, 18, '#98ff5f');
      c.fillStyle = '#fcff84';
      c.fillRect(b.x - 4, b.y - 26, 8, 8);
    }
    this.fx = this.fx.filter((e) => t - e.born < e.life);
    for (const e of this.fx) effect(c, e, t);
    c.setTransform(d, 0, 0, d, 0, 0);
    if (this.hit > 0) {
      const grad = c.createRadialGradient(
        w / 2,
        h / 2,
        h * 0.25,
        w / 2,
        h / 2,
        Math.max(w, h) * 0.56,
      );
      grad.addColorStop(0, '#c0000000');
      grad.addColorStop(1, '#ef240078');
      c.fillStyle = grad;
      c.globalAlpha = this.hit / 13;
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
      this.hit--;
    }
    const m = w > 820 && h > 510 ? 114 : 0;
    if (m) {
      const y = h - m - 18;
      c.fillStyle = '#191811';
      c.fillRect(13, y - 4, m + 8, m + 8);
      c.drawImage(imgs.map, 17, y, m, m);
      c.lineWidth = 2;
      c.strokeStyle = '#967647';
      c.strokeRect(16, y - 1, m + 2, m + 2);
      for (const u of [...s.units].reverse()) {
        const size = u.elite || u === p ? 7 : 3;
        c.fillStyle = u === p ? '#afff39' : u.elite ? '#ff7523' : '#ff4233';
        c.fillRect(
          17 + ((u.x + 1200) * m) / 2400 - size / 2,
          y + ((u.y + 800) * m) / 1600 - size / 2,
          size,
          size,
        );
      }
    }
    for (const u of [...s.units.filter((e) => e.elite), ...s.drops]) {
      const x = (u.x - cx) * z + w / 2,
        y = (u.y - cy) * z + h / 2;
      if (x > 25 && x < w - 25 && y > 54 && y < h - 75) continue;
      label(
        c,
        clamp(x, 42, w - 42),
        clamp(y, 94, h - 138),
        (x < w / 2 ? '◂ ' : '') + (names[u.code] || '不朽盾') + (x >= w / 2 ? ' ▸' : ''),
        '#ffd386',
      );
    }
  }
}
