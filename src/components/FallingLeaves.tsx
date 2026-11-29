import type { CSSProperties } from "react";

import {
  LEAF_COUNT,
  momijiLeaves,
  PETAL_COUNT,
  PHONE_LEAF_COUNT,
  PHONE_PETAL_COUNT,
  sakuraPetals,
  type FallingPiece,
} from "@/lib/falling";

const petals = sakuraPetals(PETAL_COUNT);
const leaves = momijiLeaves(LEAF_COUNT);

const pieceStyle = (piece: FallingPiece) =>
  ({
    "--x": `${piece.left}%`,
    "--size": `${piece.size}px`,
    "--fall": `${piece.fall}s`,
    "--delay": `${piece.delay}s`,
    "--drift": `${piece.drift}vw`,
    "--sway": `${piece.sway}px`,
    "--flutter": `${piece.flutter}s`,
    "--opacity": piece.opacity,
  }) as CSSProperties;

/**
 * Sakura petals and red, orange and gold momiji leaves falling behind the content of the section it is
 * placed in (that section needs `position: relative`). Moved by CSS only (see `.falling` in globals.css):
 * fewer pieces on phones, and none for visitors who ask for less motion.
 */
export function FallingLeaves() {
  return (
    <div aria-hidden="true" className="falling">
      {petals.map((petal, index) => (
        <span
          key={`petal-${index}`}
          className="falling-piece sakura-petal"
          data-wide-only={index >= PHONE_PETAL_COUNT || undefined}
          style={pieceStyle(petal)}
        />
      ))}
      {leaves.map((leaf, index) => (
        <span
          key={`leaf-${index}`}
          className="falling-piece momiji-leaf"
          data-tone={leaf.tone}
          data-wide-only={index >= PHONE_LEAF_COUNT || undefined}
          style={pieceStyle(leaf)}
        />
      ))}
    </div>
  );
}
