// Deterministic random numbers: every world is drawn from one seed, so the same seed
// always grows the same island and the screenshots always show the same frame.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function pick(rand, arr) {
  return arr[Math.floor(rand() * arr.length)];
}
export function range(rand, lo, hi) {
  return lo + rand() * (hi - lo);
}
export function intRange(rand, lo, hi) {
  return lo + Math.floor(rand() * (hi - lo + 1));
}
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
