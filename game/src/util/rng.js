// Deterministic pseudo-random numbers. The whole simulation, every dust mote and
// every spark, draws from one of these so a seeded run renders the same frame twice
// (the screenshot modes depend on it).

/** A small, fast, seedable 32-bit generator (xorshift-style mixing). */
export function createRng(seed = 1) {
  let state = (seed | 0) || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state |= 0;
    return (state >>> 0) / 4294967296;
  };
  return {
    /** A float in [0, 1). */
    float: next,
    /** A float in [lo, hi). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** A float in [-span, span). */
    spread: (span) => (next() * 2 - 1) * span,
    /** An integer in [0, count). */
    int: (count) => Math.floor(next() * count) % Math.max(1, count),
    /** True with probability p. */
    chance: (p) => next() < p,
    /** One element of an array. */
    pick: (items) => items[Math.floor(next() * items.length) % items.length],
  };
}
