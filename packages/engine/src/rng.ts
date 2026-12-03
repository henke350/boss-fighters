/**
 * Seeded random number generator (Mulberry32).
 *
 * The engine never uses Math.random: all randomness flows through an RngState stored in the
 * game state, so the same seed and the same commands always produce the same game. That makes
 * tests repeatable and lets us replay a fight.
 *
 * Every function is pure: it returns the result *and* the next state.
 */

/** Unsigned 32-bit generator state. */
export type RngState = number;

/** Create a generator state from a number or a text seed (e.g. "test-1"). */
export function seedRng(seed: number | string): RngState {
  if (typeof seed === "number") {
    return seed >>> 0;
  }
  // FNV-1a hash of the string.
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Float in [0, 1). */
export function nextFloat(state: RngState): [value: number, next: RngState] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Integer in [min, max], both inclusive. All results equally likely (bias < 1e-9). */
export function nextInt(
  state: RngState,
  min: number,
  max: number,
): [value: number, next: RngState] {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new RangeError(`nextInt: invalid range [${min}, ${max}]`);
  }
  const [f, next] = nextFloat(state);
  return [min + Math.floor(f * (max - min + 1)), next];
}

/** Fisher–Yates shuffle. Returns a new array; the input is not modified. */
export function shuffle<T>(state: RngState, items: readonly T[]): [shuffled: T[], next: RngState] {
  const out = items.slice();
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    let j: number;
    [j, s] = nextInt(s, 0, i);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return [out, s];
}
