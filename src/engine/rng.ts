// Seeded random numbers (mulberry32).
// Why not Math.random? A seed makes runs reproducible: same seed + same
// actions = same life. That makes bugs easy to replay and keeps the door
// open for fair leaderboards later.

/** Returns [value between 0 and 1, next rng state]. Pure: never mutates. */
export function nextRandom(state: number): [number, number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

/** Small helper that tracks rng state while an action resolves. */
export class Rng {
  state: number;
  constructor(state: number) {
    this.state = state;
  }
  /** 0 (inclusive) to 1 (exclusive). */
  next(): number {
    const [value, next] = nextRandom(this.state);
    this.state = next;
    return value;
  }
  /** Whole number from min to max, both inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  chance(probability: number): boolean {
    return this.next() < probability;
  }
}
