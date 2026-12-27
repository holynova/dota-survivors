export function random(s) {
  // Save the integer state so resumed runs have exactly the same future rolls.
  s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0;
  return s.rng / 4294967296;
}
export function emit(s, type, pos, fields) {
  // Bound pending output for headless clients that never consume visual effects.
  if (s.events.length >= 1024) s.events.splice(0, 512);
  s.events.push({ type, x: pos.x, y: pos.y, ...fields });
}
export function drainEvents(s) {
  const events = s.events;
  s.events = [];
  return events;
}
