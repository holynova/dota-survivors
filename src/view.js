import frames from './frames.js';
import { HEROES, ENEMIES } from './core/index.js';
const tau = Math.PI * 2,
  random = Math.random;
const limit = (v, r) => Math.max(-r, Math.min(r, v));
const height = {
  ember: 88,
  frost: 88,
  storm: 90,
  grunt: 53,
  hound: 40,
  archer: 57,
  wisp: 56,
  brute: 77,
  reaver: 113,
  oracle: 108,
  boss: 159,
};
const colors = {
  fire: '#ff5711',
  ice: '#24cdff',
  blood: '#e40f28',
  storm: '#a337ff',
  enemy: '#ff2514',
  heal: '#60fa84',
  haste: '#ffc638',
  fury: '#ff402c',
  vacuum: '#44e7ff',
  xp: '#35dbff',
};
const glows = new Map();
function glow(c, x, y, r, color, alpha = 1) {
  if (!glows.has(color)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 120;
    const g = canvas.getContext('2d');
    const fill = g.createRadialGradient(60, 60, 0, 60, 60, 60);
    fill.addColorStop(0, color);
    fill.addColorStop(0.35, color + '88');
    fill.addColorStop(1, color + '00');
    g.fillStyle = fill;
    g.fillRect(0, 0, 120, 120);
    glows.set(color, canvas);
  }
  const a = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.drawImage(glows.get(color), x - r, y - r, r * 2, r * 2);
  c.globalAlpha = a;
}
function poly(c, color, ...points) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.fill();
}
function caption(c, text, x, y, size, color) {
  c.textAlign = 'center';
  c.font = 'bold ' + size + 'px "PingFang SC", sans-serif';
  c.strokeStyle = '#090916d0';
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.strokeText(text, x, y);
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function warning(c, z, oracle, t) {
  const v = 1 - z.left / z.duration;
  const col = oracle ? '#f33bfb' : '#ff3516';
  c.save();
  c.translate(z.x, z.y);
  c.globalAlpha = 0.43 + 0.23 * v + 0.1 * Math.sin(22 * t);
  const r = z.r;
  if (z.kind === 'line') {
    c.rotate(Math.atan2(z.y2 - z.y, z.x2 - z.x));
    const len = Math.hypot(z.x2 - z.x, z.y2 - z.y);
    c.lineCap = 'round';
    c.lineWidth = r * 2;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(len, 0);
    c.stroke();
    for (let i = (t * 130) % 56; i < len; i += 56)
      poly(c, '#ffc785', i - 14, -r * 0.62, i + 8, 0, i - 14, r * 0.62, i - 4, 0);
  } else {
    const ring = z.kind === 'ring';
    c.fillStyle = col;
    c.beginPath();
    c.arc(0, 0, ring ? r + 26 : r, 0, tau);
    if (ring) {
      c.moveTo(r - 26, 0);
      c.arc(0, 0, r - 26, 0, tau, true);
    }
    c.fill();
    c.globalAlpha = 0.75;
    const n = ring ? 18 : 8;
    for (let i = 0; i < n; i++) {
      c.rotate(tau / n);
      const d = ring ? r : r * (1 - v * 0.65);
      poly(c, oracle ? '#ffcbfc' : '#ffdb93', d - 16, 0, d, 5, d + 4, 0, d, -5);
    }
    if (!ring) glow(c, 0, 0, r * v, '#ffbd70');
  }
  c.restore();
}
function drop(c, d, time) {
  const tiny = d.kind === 'xp',
    col = colors[d.kind];
  const x = Math.round(d.x),
    y = Math.round(d.y + Math.sin(time * 5 + d.id) * (tiny ? 2 : 5));
  const r = tiny ? (d.value > 3 ? 8 : 5) : 15;
  glow(c, x, y, r * 3.5, col, 0.75);
  poly(c, '#0c1525', x - r - 1, y, x, y - r * 1.45, x + r + 1, y, x, y + r * 1.45);
  poly(c, col, x - r, y, x, y - r * 1.3, x + r, y, x, y + r * 1.3);
  poly(c, '#ffffffae', x - r, y, x, y - r * 1.3, x + 1, y + r * 0.47);
  if (!tiny) {
    caption(c, { heal: '✚', haste: '»', fury: '斩', vacuum: '引' }[d.kind], x, y + 6, 16, '#ffffff');
    c.fillStyle = col + '75';
    c.fillRect(x - 2, y - 51, 4, 31);
  }
}
function actor(c, atlas, e, s) {
  const isHero = e === s.player,
    id = isHero ? s.hero : e.kind,
    poses = frames[id];
  const walking = Math.abs(e.vx) + Math.abs(e.vy) > 1;
  const step = Math.floor(s.time * (isHero ? 10 : 8) + (e.id || 0)) % 4;
  const attacking = isHero
    ? e.face > 0.03
    : e.casting > 0 ||
      (!e.freeze && Math.hypot(e.x - s.player.x, e.y - s.player.y) < e.r + 26) ||
      (id === 'archer' && e.spell < 0.2);
  const frame = attacking ? poses.length - 1 : walking ? [1, 0, poses.length === 4 ? 2 : 1, 0][step] : 0;
  const pose = poses[frame],
    h = height[id] * (attacking && !isHero && !e.elite ? 0.89 : 1),
    w = (h * pose[2]) / pose[3];
  const x = Math.round(e.x),
    y = Math.round(e.y + h * 0.35);
  c.save();
  c.translate(x, y);
  c.fillStyle = '#02081288';
  c.beginPath();
  c.ellipse(0, -3, h * 0.42, h * 0.115, 0, 0, tau);
  c.fill();
  if (isHero || e.casting || e.freeze)
    glow(
      c,
      0,
      -h * 0.35,
      h * 0.84,
      e.freeze ? '#45e6ff' : isHero ? HEROES[id].color : id === 'oracle' ? '#e13dff' : '#ff2c15',
      e.frenzy ? 0.95 : 0.45
    );
  c.save();
  if (Math.cos(e.angle) < 0 === isHero) c.scale(-1, 1);
  const dx = -w * (attacking ? (isHero ? 0.38 : 0.59) : 0.5),
    dy = -h + (walking && step % 2 ? -3 : 0);
  if (e.dashing || e.invuln > 0.03) c.globalAlpha = 0.78;
  c.drawImage(atlas, ...pose, dx, dy, w, h);
  if (e.flash || e.freeze) {
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = e.flash ? 0.85 : 0.25;
    c.drawImage(atlas, ...pose, dx, dy, w, h);
  }
  c.restore();
  if (e.freeze) {
    poly(
      c,
      '#6ee7ffad',
      -w * 0.39,
      -h * 0.08,
      -w * 0.3,
      -h * 0.73,
      0,
      -h * 0.3,
      w * 0.28,
      -h * 0.68,
      w * 0.42,
      -h * 0.09,
      0,
      0
    );
  }
  if (isHero || e.elite || e.hp < e.maxHp) {
    const length = isHero ? 60 : e.elite ? 80 : 32,
      offset = -height[id] - 10;
    c.fillStyle = '#100e0f';
    c.fillRect(-length / 2 - 2, offset - 2, length + 4, 8);
    c.fillStyle = isHero ? '#9af059' : e.elite ? '#ffb145' : '#da4341';
    c.fillRect(-length / 2, offset, Math.ceil((length * e.hp) / e.maxHp), 4);
    if (e.elite && !e.boss) caption(c, ENEMIES[id].name, 0, offset - 7, 14, '#ffd890');
    if (isHero) poly(c, '#ffdf88', -7, offset - 15, 7, offset - 15, 0, offset - 6);
  }
  c.restore();
}
function projectile(c, a) {
  const col =
    a.kind === 'needle' ? '#ffd536' : a.hostile ? '#ff3214' : a.kind === 'shard' ? '#ff780b' : '#16bbff';
  c.save();
  c.translate(a.x, a.y);
  c.rotate(a.angle);
  glow(c, 0, 0, 30, col);
  if (a.kind === 'needle') {
    poly(c, col, -113, 0, -8, -6, -13, -12, 25, 0, -13, 12, -8, 6);
    poly(c, '#fffdec', -65, 0, 0, -4, 19, 0, 0, 4);
  } else if (a.kind === 'orb') {
    glow(c, 0, 0, 13, '#ffed8a');
    poly(c, '#fff', -6, 0, 0, -6, 6, 0, 0, 6);
  } else if (a.kind === 'shard') {
    poly(c, col, -45, 0, -29, -8, -38, -24, 12, -4, 15, 0, 12, 6, -39, 26, -23, 6);
    poly(c, '#ffe788', -26, -15, 16, 0, -26, 15, -9, 0);
  } else {
    poly(c, col, -55, 0, 0, -5, 15, 0, 0, 5);
    poly(c, '#fff', -37, 0, 0, -1, -4, -5, 13, 0, -4, 5, 0, 1);
  }
  c.restore();
}
function magic(c, f, atlas) {
  const k = f.age / f.life,
    a = 1 - k;
  c.save();
  c.translate(f.x, f.y);
  c.globalAlpha = Math.min(1, a * 1.7);
  if (f.type === 'meteor') {
    c.rotate(0.32);
    c.translate(0, -160 * Math.max(0, 1 - 6 * k));
    glow(c, 0, -28, 78, '#ff4507');
    poly(c, '#ffbc38', -7, -94, 8, -94, 9, -14, 0, 10, -9, -14);
    poly(c, '#fffbd2', -3, -118, 2, -118, 3, -10, 0, 8, -3, -10);
    c.fillStyle = '#ffb430';
    c.fillRect(-24, -88, 48, 6);
  } else if (f.type === 'echo') {
    if (Math.cos(f.angle) < 0) c.scale(-1, 1);
    c.globalAlpha *= 0.69;
    glow(c, 0, 0, 70, '#309cf2');
    c.drawImage(atlas, ...frames.frost[3], -42, -53, 97, 82);
  } else if (f.type === 'pull') {
    c.strokeStyle = '#d6a1ff';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(10, -30, f.x2 - f.x, f.y2 - f.y);
    c.stroke();
  } else if (f.type === 'awaken') {
    for (let i = 0; i < 28; i++) {
      c.rotate(tau / 28);
      const r = 48 + 160 * (1 - a ** 3);
      poly(c, '#ffd36e', r * 0.32, 0, r, -3, r + 6, 0, r, 3);
    }
  } else if (f.type === 'slash') {
    c.rotate(f.angle - f.width * 0.5);
    const r = f.r * (0.75 + 0.3 * k);
    const head = f.width * Math.min(1, k * 2 + 0.25);
    const tail = f.width * Math.max(0, (k - 0.3) * 1.43);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, '#ff4c0100');
    g.addColorStop(0.66, '#f52f0b2f');
    g.addColorStop(0.93, '#ff7700ae');
    g.addColorStop(1, '#ffefaf');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r, tail, head);
    c.fill();
    for (let j = 0; j < 5; j++) {
      c.lineWidth = j === 0 ? 4 : 1.6;
      c.strokeStyle = j === 0 ? '#fffdd8' : '#ff952b';
      c.beginPath();
      c.arc(0, 0, r * (1.05 - j * 0.05), tail + j * 0.1, Math.max(tail + j * 0.1, head - j * 0.21));
      c.stroke();
    }
    glow(c, r * Math.cos(head), r * Math.sin(head), 40, '#ff860d');
  } else if (f.type === 'chain') {
    c.beginPath();
    c.moveTo(0, 0);
    for (const pair of f.path) c.lineTo(...pair);
    for (const [n, col] of [
      [16, '#8921ff49'],
      [7, '#ce62ffac'],
      [2.5, '#ffffff'],
    ]) {
      c.strokeStyle = col;
      c.lineWidth = n;
      c.stroke();
    }
    glow(c, f.x2 - f.x, f.y2 - f.y, 40, '#cf66ff');
  } else if (f.type === 'blast') {
    const r = f.r * (1 - a ** 3),
      col = colors[f.kind];
    glow(c, 0, 0, r * 1.3, col, 0.58);
    for (let j = 0; j < 22; j++) {
      c.rotate(tau / 22);
      const d = r * (0.82 + 0.18 * Math.sin(j * 357));
      poly(c, col + '99', d * 0.42, 0, d * 0.8, -9, d + 4, j % 2 ? 8 : -8, d * 0.78, 8);
      poly(c, '#fff6c4b0', d * 0.65, 0, d * 0.82, -3, d, 1, d * 0.84, 4);
    }
  } else if (f.type === 'dash') {
    c.rotate(f.angle);
    poly(c, '#6dfff6a1', 0, 0, 150, -20, 150, 20);
  } else if (f.type === 'spark') {
    const t = f.age;
    c.fillStyle = f.col;
    c.fillRect(f.vx * t, f.vy * t + 130 * t * t, f.size * a, f.size * a);
  }
  c.restore();
}
export class View {
  constructor(canvas, pics) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false });
    this.pics = pics;
    this.effects = [];
    this.numbers = [];
    this.shake = 0;
    this.hurt = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas,
      d = Math.min(devicePixelRatio, 1.6);
    this.canvas.width = w * d;
    this.canvas.height = h * d;
    this.scale = Math.max(
      this.canvas.width / 1550,
      this.canvas.height / 1270,
      Math.min(this.canvas.width / 574, this.canvas.height / 664)
    );
    this.w = this.canvas.width / this.scale;
    this.h = this.canvas.height / this.scale;
  }
  events(batch) {
    for (const f of batch) {
      if (f.type === 'hit' || f.type === 'hurt' || f.type === 'heal') {
        const entry =
          f.type === 'hit' &&
          this.numbers.find((n) => n.type === 'hit' && n.id === f.id && n.age < 0.16);
        if (entry) {
          entry.value += f.value;
          entry.crit ||= f.crit;
        } else {
          const x = f.x + random() * 22 - 11;
          let y = f.y - (height[f.type === 'hit' ? f.kind : ''] || 75) * 0.64;
          // Leave the enemy sprite and its cast underneath the damage counters.
          for (let row = 0; row < 3; row++) {
            if (!this.numbers.some((n) => Math.abs(n.x - x) < 40 && Math.abs(n.y - n.age * 88 - y) < 21))
              break;
            y -= 22;
          }
          this.numbers.push({ ...f, x, y, age: 0, life: 0.54 });
        }
        if (f.type === 'hurt') {
          this.shake = 5;
          this.hurt = 0.25;
        }
      }
      if (f.type === 'chain') {
        const dx = f.x2 - f.x,
          dy = f.y2 - f.y,
          n = Math.ceil(Math.hypot(dx, dy) / 18);
        f.path = [];
        for (let j = 1; j < n; j++)
          f.path.push([(dx * j) / n + random() * 17 - 8, (dy * j) / n + random() * 17 - 8]);
        f.path.push([dx, dy]);
      }
      const life = {
        meteor: 0.32,
        echo: 0.4,
        pull: 0.28,
        awaken: 0.64,
        chain: 0.22,
        slash: 0.255,
        blast: 0.38,
        dash: 0.18,
      }[f.type];
      if (life) this.effects.push({ ...f, age: 0, life });
      if (f.type === 'kill' || f.type === 'blast' || f.type === 'hit') {
        const n = f.elite ? 40 : f.type === 'blast' ? 24 : f.type === 'kill' ? 9 : 3;
        for (let j = 0; j < n; j++) {
          const v = 45 + random() * (n > 10 ? 420 : 145),
            angle = tau * random();
          this.effects.push({
            type: 'spark',
            age: 0,
            life: 0.18 + random() * 0.36,
            x: f.x,
            y: f.y,
            col: j % 2 ? '#ffde86' : colors[f.kind] || '#ff6024',
            vx: Math.cos(angle) * v,
            vy: Math.sin(angle) * v - 50,
            size: random() * 6 + 2,
          });
        }
      }
      if (f.type === 'ult' || f.elite) this.shake = 9;
      if (f.type === 'slash') this.shake = Math.max(this.shake, 2);
    }
    if (this.numbers.length > 55) this.numbers = this.numbers.slice(-55);
    if (this.effects.length > 540) this.effects = this.effects.slice(-540);
  }
  draw(s, dt) {
    const { c, w, h, scale } = this,
      p = s.player;
    this.shake = Math.max(0, this.shake - dt * 44);
    this.hurt = Math.max(0, this.hurt - dt);
    const kick = () => (this.reduced ? 0 : this.shake * (random() - 0.5));
    const x = limit(p.x, 1300 - w * 0.5) + kick(),
      y = limit(p.y, 954 - h * 0.5) + kick();
    c.setTransform(
      scale,
      0,
      0,
      scale,
      Math.round((w * 0.5 - x) * scale),
      Math.round((h * 0.5 - y) * scale)
    );
    c.imageSmoothingEnabled = false;
    c.drawImage(this.pics.land, -1440, -960, 2880, 1920);
    c.fillStyle = '#03091444';
    c.fillRect(-1440, -960, 2880, 1920);
    for (const z of s.zones)
      warning(c, z, s.enemies.find((e) => e.id === z.source)?.kind === 'oracle', s.time);
    const visible = (o) => Math.abs(o.x - x) < w / 2 + 120 && Math.abs(o.y - y) < h / 2 + 130;
    for (const d of s.drops) if (visible(d)) drop(c, d, s.time);
    for (const e of [...s.enemies, p].filter(visible).sort((a, b) => a.y - b.y))
      actor(c, this.pics.actors, e, s);
    for (const a of s.projectiles) if (visible(a)) projectile(c, a);
    c.globalCompositeOperation = 'lighter';
    for (const a of s.summons) {
      glow(c, a.x, a.y, 26, '#a130ff');
      glow(c, a.x, a.y, 10, '#ffffff');
      c.fillStyle = '#f0caff';
      c.fillRect(a.x - 3, a.y - 3, 6, 6);
    }
    this.effects = this.effects.filter((f) => (f.age += dt) < f.life);
    for (const f of this.effects) magic(c, f, this.pics.actors);
    c.globalCompositeOperation = 'source-over';
    this.numbers = this.numbers.filter((f) => (f.age += dt) < f.life);
    for (const f of this.numbers) {
      c.globalAlpha = Math.min(1, (f.life - f.age) * 5);
      const hurt = f.type === 'hurt',
        heal = f.type === 'heal';
      caption(
        c,
        (hurt ? '−' : heal ? '+' : '') + f.value + (f.crit ? '!' : ''),
        f.x,
        f.y - f.age * 88,
        (f.crit || hurt ? 25 : 16) + Math.max(0, 5 - f.age * 35),
        hurt ? '#ff7062' : heal ? '#8bff98' : f.crit ? '#ffcc4f' : '#fff4d7'
      );
    }
    c.globalAlpha = 1;
    for (const e of s.enemies) {
      if (!e.elite) continue;
      const dx = e.x - x,
        dy = e.y - y;
      if (Math.abs(dx) < w / 2 - 30 && Math.abs(dy) < h / 2 - 35) continue;
      const k = Math.min((w / 2 - 42) / Math.abs(dx), (h / 2 - 102) / Math.abs(dy));
      c.save();
      c.translate(x + k * dx, y + k * dy);
      c.rotate(Math.atan2(dy, dx));
      glow(c, 0, 0, 30, '#fb3222');
      poly(c, '#fff3b4', 15, 0, -8, -11, -2, 0, -8, 11);
      c.restore();
    }
    if (this.hurt && !this.reduced) {
      c.fillStyle = 'rgba(220,20,0,' + this.hurt * 0.6 + ')';
      c.fillRect(x - w / 2, y - h / 2, w, h);
    }
  }
}
