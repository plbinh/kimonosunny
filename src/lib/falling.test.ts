import { describe, expect, it } from "vitest";

import {
  LEAF_COUNT,
  LEAF_TONES,
  momijiLeaves,
  PETAL_COUNT,
  PHONE_LEAF_COUNT,
  PHONE_PETAL_COUNT,
  sakuraPetals,
  type FallingPiece,
} from "./falling";

/** How many pieces start in each band of the section's width. */
const bands = (pieces: FallingPiece[], count: number) => {
  const filled = Array.from({ length: count }, () => 0);
  for (const piece of pieces) filled[Math.min(count - 1, Math.floor((piece.left / 100) * count))] += 1;
  return filled;
};

const kinds = [
  { name: "sakura petals", draw: sakuraPetals, count: PETAL_COUNT, phone: PHONE_PETAL_COUNT, size: [10, 30], bands: [10, 5] },
  { name: "momiji leaves", draw: momijiLeaves, count: LEAF_COUNT, phone: PHONE_LEAF_COUNT, size: [14, 30], bands: [4, 2] },
] as const;

describe.each(kinds)("falling $name", ({ draw, count, phone, size, bands: [wide, narrow] }) => {
  it("draws the same pieces for the same seed, so the page is the same on the server and every visit", () => {
    const pieces = draw(count, 7);
    expect(pieces).toHaveLength(count);
    expect(draw(count, 7)).toEqual(pieces);
    expect(draw(count, 8)).not.toEqual(pieces);
    expect(phone).toBeLessThan(count);
  });

  it(`keeps every piece ${size[0]} to ${size[1]} px wide, slow and soft`, () => {
    for (const piece of draw(count, 1)) {
      expect(piece.left).toBeGreaterThanOrEqual(0);
      expect(piece.left).toBeLessThan(100);
      expect(piece.size).toBeGreaterThanOrEqual(size[0]);
      expect(piece.size).toBeLessThanOrEqual(size[1]);
      expect(piece.fall).toBeGreaterThanOrEqual(10);
      expect(piece.fall).toBeLessThanOrEqual(30);
      expect(Math.abs(piece.drift)).toBeLessThanOrEqual(15);
      expect(piece.sway).toBeGreaterThanOrEqual(20);
      expect(piece.sway).toBeLessThanOrEqual(80);
      expect(piece.flutter).toBeGreaterThanOrEqual(2);
      expect(piece.flutter).toBeLessThanOrEqual(8);
      expect(piece.opacity).toBeGreaterThanOrEqual(0.5);
      expect(piece.opacity).toBeLessThanOrEqual(1);
    }
  });

  it("starts each piece part way down, so they are already falling when the page opens", () => {
    for (const piece of draw(count, 1)) {
      expect(piece.delay).toBeLessThanOrEqual(0);
      expect(piece.delay).toBeGreaterThan(-piece.fall);
    }
  });

  it("spreads pieces across the width, also the fewer a phone shows", () => {
    for (const seed of [1, 2, 3, 42]) {
      const pieces = draw(count, seed);
      expect(bands(pieces, wide).every((n) => n > 0)).toBe(true);
      expect(bands(pieces.slice(0, phone), narrow).every((n) => n > 0)).toBe(true);
    }
  });

  it("makes nearer, bigger pieces fall faster and look clearer than far ones", () => {
    const pieces = draw(count, 3).toSorted((a, b) => a.size - b.size);
    const far = pieces[0];
    const near = pieces.at(-1)!;
    expect(near.fall).toBeLessThan(far.fall);
    expect(near.opacity).toBeGreaterThan(far.opacity);
  });
});

describe("momiji leaves", () => {
  it("mix red, orange and gold leaves, also on a phone", () => {
    for (const seed of [1, 2, 3]) {
      const tones = momijiLeaves(LEAF_COUNT, seed).slice(0, PHONE_LEAF_COUNT).map((leaf) => leaf.tone);
      expect(new Set(tones)).toEqual(new Set(LEAF_TONES));
    }
  });

  it("fall apart from the petals", () => {
    const petals = sakuraPetals(PETAL_COUNT).map((petal) => petal.left);
    const leaves = momijiLeaves(LEAF_COUNT).map((leaf) => leaf.left);
    expect(leaves.some((left) => petals.includes(left))).toBe(false);
  });
});
