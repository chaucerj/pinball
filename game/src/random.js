// A tiny seeded RNG (mulberry32) so ?shot= scenes and attract-mode lamp
// chases are perfectly deterministic for a given seed.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [0, n) from a seeded source. */
export function randInt(next, n) {
  return Math.floor(next() * n);
}

/** Pick one element of a list with the seeded source. */
export function pick(next, list) {
  return list[Math.floor(next() * list.length) % list.length];
}
