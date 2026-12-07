// A tiny seeded random source (mulberry32) so a screenshot seed always stages
// the same frame. Every bit of chance in the match — shot spread, keeper
// reactions, crowd sparkle — draws from one of these, never Math.random.

/** Create a generator seeded by a whole number. */
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value in [min, max) from the generator. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one entry of an array. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** True with the given probability. */
export function chance(rng, p) {
  return rng() < p;
}
