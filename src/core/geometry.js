export const DT = 1 / 60,
  TAU = 2 * Math.PI,
  WORLD = { width: 2400, height: 1600 };
export const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
export const distSq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
export const radial = (p, angle, r) => ({ x: p.x + r * Math.cos(angle), y: p.y + r * Math.sin(angle) });
export function confine(p) {
  p.x = clamp(p.x, -1200 + p.r, 1200 - p.r);
  p.y = clamp(p.y, -800 + p.r, 800 - p.r);
}
export function nearest(s, p, range, preferElite = false, skip = null) {
  let best = null,
    score = Infinity;
  for (const e of s.enemies) {
    if (e.hp <= 0 || skip?.has(e.id)) continue;
    const d = distSq(p, e);
    if (d > (range + e.r) ** 2) continue;
    const weight = d - (preferElite && e.elite ? (e.boss ? 2 : 1) * 1e7 : 0);
    if (weight < score) {
      best = e;
      score = weight;
    }
  }
  return best;
}

export function inZone(p, z) {
  if (z.kind === 'circle') return distSq(p, z) <= (z.r + p.r) ** 2;
  if (z.kind === 'ring') return Math.abs(Math.sqrt(distSq(p, z)) - z.r) <= 26 + p.r;
  const x = z.x2 - z.x,
    y = z.y2 - z.y;
  const t = clamp(((p.x - z.x) * x + (p.y - z.y) * y) / (x * x + y * y || 1), 0, 1);
  return (p.x - z.x - t * x) ** 2 + (p.y - z.y - t * y) ** 2 <= (z.r + p.r) ** 2;
}
