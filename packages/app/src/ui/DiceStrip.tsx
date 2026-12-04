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
import type { DiceArt } from "../assets/packs";
import { Die, useTumble } from "./Die";

interface Props {
  readonly dice: DiceState;
  readonly enraged: boolean;
  /** A hero is to act, so the buttons work; otherwise the strip only explains. */
  readonly canAct: boolean;
  readonly onRoll: () => void;
  readonly onCashIn: () => void;
  /** Painted faces 1 to 6 and the pot, when the asset pack has them. */
  readonly art?: DiceArt;
}

export function DiceStrip({ dice, enraged, canAct, onRoll, onCashIn, art }: Props) {
  const factor = enraged ? DICE_ENRAGED_FACTOR : 1;
  // Every roll gets a new number, so the tumble plays again even on the same face.
  const serial = dice.rolls + (dice.bust ? 1 : 0);
  const tumbling = useTumble(serial);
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
      <Die face={dice.lastFace} serial={serial} broken={settledBust} faces={art?.faces} />

      {art?.pot && <img class="dice-pot-art" src={art.pot} alt="" />}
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
