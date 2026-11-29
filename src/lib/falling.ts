/**
 * Sakura petals and momiji (Japanese maple) leaves falling behind the home page's first section. The pieces
 * are drawn from a fixed seed, so the server and every visit show the same page.
 */

/** How many of each fall on a wide screen, and how many of those a phone keeps. */
export const PETAL_COUNT = 22;
export const PHONE_PETAL_COUNT = 12;
export const LEAF_COUNT = 8;
export const PHONE_LEAF_COUNT = 4;

export const LEAF_TONES = ["red", "orange", "gold"] as const;
export type LeafTone = (typeof LEAF_TONES)[number];

export type FallingPiece = {
  /** Where the piece starts, in % of the section's width. */
  left: number;
  /** Width in px. */
  size: number;
  /** Seconds to fall from the top of the section to the bottom. */
  fall: number;
  /** Negative, so the piece is already part way down when the page opens. */
  delay: number;
  /** How far it drifts sideways over the whole fall, in vw. */
  drift: number;
  /** How far it swings left and right, in px. */
  sway: number;
  /** Seconds for one swing. */
  flutter: number;
  opacity: number;
};

export type Leaf = FallingPiece & { tone: LeafTone };

type Range = readonly [min: number, max: number];

type Motion = { size: Range; fall: Range; sway: Range; flutter: Range; opacity: Range; drift: number };

/** Petals are light: they drift slowly and swing gently. */
const PETAL_MOTION: Motion = { size: [10, 30], fall: [14, 26], sway: [20, 60], flutter: [3, 7], opacity: [0.5, 0.9], drift: 12 };

/** Leaves are heavier: they fall a little faster and swing wider. */
const LEAF_MOTION: Motion = { size: [14, 30], fall: [12, 22], sway: [30, 80], flutter: [2.5, 5], opacity: [0.7, 0.95], drift: 15 };

/** A small seeded random generator (mulberry32). */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN = 0.6180339887;
const round = (value: number, digits = 2) => Number(value.toFixed(digits));
const between = ([min, max]: Range, t: number) => min + (max - min) * t;

/**
 * Starting points step along the golden ratio, so any first few pieces (the ones a phone shows) are spread
 * across the width instead of clumping. Each piece gets a depth: near ones are bigger, fall faster and are
 * clearer than far ones.
 */
function fallingPieces(count: number, seed: number, motion: Motion): FallingPiece[] {
  const next = random(seed);
  const offset = next();
  return Array.from({ length: count }, (_, index) => {
    const jitter = (next() - 0.5) * 0.02;
    const left = (((offset + index * GOLDEN + jitter) % 1) + 1) % 1;
    const depth = next();
    const fall = between([motion.fall[1], motion.fall[0]], depth);
    return {
      left: round(left * 100),
      size: round(between(motion.size, depth), 1),
      fall: round(fall, 1),
      delay: -round(next() * fall * 0.98, 1),
      drift: round((next() * 2 - 1) * motion.drift, 1),
      sway: Math.round(between(motion.sway, next())),
      flutter: round(between(motion.flutter, next()), 1),
      opacity: round(between(motion.opacity, depth)),
    };
  });
}

export function sakuraPetals(count: number, seed = 1): FallingPiece[] {
  return fallingPieces(count, seed, PETAL_MOTION);
}

/** Leaves take turns being red, orange and gold, so even a phone's few show all three. */
export function momijiLeaves(count: number, seed = 2): Leaf[] {
  return fallingPieces(count, seed, LEAF_MOTION).map((leaf, index) => ({
    ...leaf,
    tone: LEAF_TONES[(index + seed) % LEAF_TONES.length],
  }));
}
