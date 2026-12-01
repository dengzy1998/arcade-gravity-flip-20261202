// GRAVITY FLIP — deterministic seeded random numbers.
// One job: every random choice in the game, reproducible from a seed
// (screenshot staging and the autopilot both depend on it).

/** Mulberry32: a small fast seeded PRNG. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max). */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min));
}

/** Pick one element of an array. */
export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** True with probability p. */
export function randChance(rng, p) {
  return rng() < p;
}
