// Seeded randomness: the same seed always builds the same archipelago,
// so ?shot= frames and repeat runs are identical.
export function hashSeed(value) {
  let hash = 2166136261;
  const text = String(value ?? "7");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
export function makeRandom(seed) {
  let state = hashSeed(seed) || 1;
  return function next() {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return ((state >>> 0) % 100000) / 100000;
  };
}
export function range(random, low, high) { return low + random() * (high - low); }
export function pick(random, items) {
  return items[Math.floor(random() * items.length) % items.length];
}
// Smooth 1-D ridge noise for mountain silhouettes, stable per seed.
export function ridgePoints(random, count, low, high) {
  const points = [];
  let value = range(random, low, high);
  for (let i = 0; i < count; i++) {
    value += range(random, -0.22, 0.22) * (high - low);
    value = Math.max(low, Math.min(high, value));
    points.push(value);
  }
  return points;
}
