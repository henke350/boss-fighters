/**
 * A six-sided die built as a real cube: it tumbles to the rolled face whenever `serial` changes.
 * Drawn in code; painted faces from the asset pack replace the drawn ones when they exist.
 */
import { useEffect, useRef, useState } from "preact/hooks";
import { DICE_TUMBLE } from "../sound/cues";

/** Where the pips sit on a 3 × 3 grid, per face. */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

/** How to turn the cube so `face` looks at the table. */
const TURN: Record<number, readonly [x: number, y: number]> = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

function Face({ value, art }: { value: number; art?: string }) {
  return (
    <span
      class={`die-face die-face-${value}${art ? " die-face-art" : ""}`}
      style={art ? { backgroundImage: `url("${art}")` } : undefined}
    >
      {!art &&
        Array.from({ length: 9 }, (_, cell) => (
          <span key={cell} class={PIPS[value]?.includes(cell) ? "pip" : "pip pip-none"} />
        ))}
    </span>
  );
}

/** True while the die is in the air: from a change of `serial` until it has landed. */
export function useTumble(serial: number): boolean {
  const [tumbling, setTumbling] = useState(false);
  const seen = useRef(serial);
  useEffect(() => {
    if (serial === seen.current) return;
    seen.current = serial;
    setTumbling(true);
    const timer = setTimeout(() => setTumbling(false), DICE_TUMBLE);
    return () => clearTimeout(timer);
  }, [serial]);
  return tumbling;
}

interface Props {
  /** The face to land on; null while nothing has been rolled (the die then turns slowly). */
  readonly face: number | null;
  /** A number that changes with every throw, so the tumble plays again even on the same face. */
  readonly serial: number;
  /** Grey and shuddering: a bad result, shown once the die has landed. */
  readonly broken?: boolean;
  /** Painted faces 1 to 6, when the asset pack has them. */
  readonly faces?: readonly string[] | undefined;
}

export function Die({ face, serial, broken = false, faces }: Props) {
  const first = useRef(serial);
  const thrown = serial !== first.current;
  const [turnX, turnY] = TURN[face ?? 6] ?? [0, 0];
  const motion = thrown ? " die-thrown" : face === null ? " die-waiting" : "";
  return (
    <div class="die-stage" aria-hidden="true">
      <div
        key={serial}
        class={`die${motion}${broken ? " die-broken" : ""}`}
        style={{ "--turn-x": `${turnX}deg`, "--turn-y": `${turnY}deg` }}
      >
        {[1, 2, 3, 4, 5, 6].map((value) => (
          <Face key={value} value={value} art={faces?.[value - 1]} />
        ))}
      </div>
    </div>
  );
}
