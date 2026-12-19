// Seeded randomness for the archipelago. The same seed always builds the same islands,
// clouds, ridge lines and trees, so ?shot= frames and repeat runs are identical.

/** FNV-1a over a seed string; any query-string seed becomes one stable 32-bit number. */
export function hashSeed(value) {
  const text = String(value ?? 'skyledger');
  let hash = 2166136261 >>> 0;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** mulberry32: tiny, fast, good enough for scenery, with helpers the world builder reads well with. */
export function createRandom(seed) {
  let state = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (probability) => next() < probability,
    sign: () => (next() < 0.5 ? -1 : 1),
  };
}

/** A seamless 360-degree skyline: integer harmonics wrap, random phases make it new. */
export function ridgeLine(random, samples, base, amplitude) {
  const waves = [
    { frequency: 2, amplitude: amplitude * 0.5, phase: random.range(0, Math.PI * 2) },
    { frequency: 3, amplitude: amplitude * 0.28, phase: random.range(0, Math.PI * 2) },
    { frequency: 5, amplitude: amplitude * 0.16, phase: random.range(0, Math.PI * 2) },
    { frequency: 9, amplitude: amplitude * 0.07, phase: random.range(0, Math.PI * 2) },
  ];
  const heights = new Float32Array(samples);
  for (let index = 0; index < samples; index += 1) {
    const angle = (index / samples) * Math.PI * 2;
    let height = base;
    for (const wave of waves) height += wave.amplitude * Math.sin(angle * wave.frequency + wave.phase);
    heights[index] = Math.max(base * 0.35, height);
  }
  return heights;
}
