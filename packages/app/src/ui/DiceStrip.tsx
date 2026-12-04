/**
 * The boss's dice (our rule, see dice.ts in the engine): the pot, the risk of the next roll, a
 * die that tumbles to the face that was rolled, and the two buttons, Roll and Cash in.
 */
import {
  bustFaces,
  canCashIn,
  canRollDice,
  DICE_BUST_PENALTY,
  DICE_ENRAGED_FACTOR,
  DICE_FACES,
  diceGain,
  type DiceState,
} from "@bfc/engine";
import { useEffect, useRef, useState } from "preact/hooks";
import type { DiceArt } from "../assets/packs";
import { DICE_TUMBLE } from "../sound/cues";

interface Props {
  readonly dice: DiceState;
  readonly enraged: boolean;
  /** A hero is to act, so the buttons work; otherwise the strip only explains. */
  readonly canAct: boolean;
  readonly onRoll: () => void;
  readonly onCashIn: () => void;
  /** Painted faces 1 to 6 and a broken die, when the asset pack has them. */
  readonly art?: DiceArt;
}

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

export function DiceStrip({ dice, enraged, canAct, onRoll, onCashIn, art }: Props) {
  const factor = enraged ? DICE_ENRAGED_FACTOR : 1;
  // Every roll gets a new number, so the tumble plays again even on the same face.
  const [throwNo, setThrowNo] = useState(0);
  const [tumbling, setTumbling] = useState(false);
  const seen = useRef({ rolls: dice.rolls, bust: dice.bust });

  useEffect(() => {
    const rolled = dice.rolls !== seen.current.rolls || (dice.bust && !seen.current.bust);
    seen.current = { rolls: dice.rolls, bust: dice.bust };
    if (!rolled || dice.lastFace === null) return;
    setThrowNo((n) => n + 1);
    setTumbling(true);
    const timer = setTimeout(() => setTumbling(false), DICE_TUMBLE);
    return () => clearTimeout(timer);
  }, [dice.rolls, dice.bust, dice.lastFace]);

  const face = dice.lastFace ?? DICE_FACES;
  const [turnX, turnY] = TURN[face] ?? [0, 0];
  const settledBust = dice.bust && !tumbling;
  const risk = bustFaces(dice);
  const gain = diceGain(dice, enraged);

  let status: string;
  if (tumbling) status = "Rolling…";
  else if (dice.bust)
    status = `Bust! The pot is lost and every attack is ${DICE_BUST_PENALTY * factor} stronger this round.`;
  else if (dice.cashed > 0) status = `Cashed in: ${dice.cashed} damage past the shields.`;
  else if (!dice.open) status = "The dice are off the table this round.";
  else if (!canRollDice(dice)) status = "No more rolls: the next one would bust for sure.";
  else if (dice.rolls === 0)
    status = `Roll as often as you dare: a good roll adds ${gain} damage to the pot, and each one adds more. The next roll busts on ${risk} in ${DICE_FACES}.`;
  else status = `A good roll adds ${gain}. The next roll busts on ${risk} in ${DICE_FACES}.`;

  return (
    <section
      class={`arena dice${settledBust ? " dice-bust" : ""}${enraged ? " dice-enraged" : ""}`}
      aria-label="The boss's dice this round"
    >
      <div class="die-stage" aria-hidden="true">
        <div
          key={throwNo}
          class={`die${throwNo > 0 ? " die-thrown" : " die-waiting"}${settledBust ? " die-broken" : ""}`}
          style={{ "--turn-x": `${turnX}deg`, "--turn-y": `${turnY}deg` }}
        >
          {[1, 2, 3, 4, 5, 6].map((value) => (
            <Face
              key={value}
              value={value}
              art={
                settledBust && value === face
                  ? (art?.bust ?? art?.faces[value - 1])
                  : art?.faces[value - 1]
              }
            />
          ))}
        </div>
      </div>

      <div class="dice-text">
        <p class="arena-title">
          <span class="arena-label">The dice</span>
          <strong class="arena-name dice-pot">
            Pot: {tumbling && !dice.bust ? "…" : dice.pot} damage
          </strong>
        </p>
        <p class="dice-status" aria-live="polite">
          {status}
        </p>
        {dice.open && dice.rolls < DICE_FACES - 1 && (
          <ol class="dice-risk" aria-hidden="true">
            {Array.from({ length: DICE_FACES }, (_, index) => (
              <li key={index} class={index < risk ? "risk-bust" : "risk-safe"} />
            ))}
          </ol>
        )}
      </div>

      {dice.open &&
        (canAct ? (
          <div class="dice-buttons">
            <button type="button" onClick={onRoll} disabled={tumbling || !canRollDice(dice)}>
              {dice.rolls === 0 ? "Roll the die" : "Roll again"}
            </button>
            <button
              type="button"
              class="quiet"
              onClick={onCashIn}
              disabled={tumbling || !canCashIn(dice)}
            >
              Cash in
            </button>
          </div>
        ) : (
          <p class="dice-hint">The hero who starts may roll before the first card.</p>
        ))}
    </section>
  );
}
