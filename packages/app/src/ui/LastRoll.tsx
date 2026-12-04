/**
 * The boss's last die (our rule, see laststand.ts in the engine): at 0 life it stakes everything
 * on one roll. One hero rolls; the die tumbles to the face and the panel says how it ended.
 */
import { LAST_ROLL_FACES, type LastStandState } from "@bfc/engine";
import { Die, useTumble } from "./Die";

interface Props {
  readonly stand: Extract<LastStandState, { kind: "lastRoll" }>;
  readonly bossName: string;
  readonly heroName: string;
  /** On a face this low the boss comes back. */
  readonly returnFaces: number;
  readonly onRoll: () => void;
  /** Painted faces 1 to 6, when the asset pack has them. */
  readonly faces?: readonly string[] | undefined;
}

export function LastRoll({ stand, bossName, heroName, returnFaces, onRoll, faces }: Props) {
  const serial = stand.face === null ? 0 : 1;
  const tumbling = useTumble(serial);
  const returns = stand.face !== null && stand.face <= returnFaces;
  const settled = stand.face !== null && !tumbling;

  let status: string;
  if (stand.face === null) {
    status = `${bossName} is at 0 life and stakes everything on one roll. ${heroName} rolls: on ${
      returnFaces + 1
    } or higher ${bossName} is finished, on ${returnFaces} or lower ${bossName} comes back.`;
  } else if (tumbling) status = "Rolling…";
  else if (returns) status = `A ${stand.face}. ${bossName} is back, and furious.`;
  else status = `A ${stand.face}. ${bossName} is finished.`;

  return (
    <section
      class={`arena dice last-roll${settled && returns ? " dice-bust" : ""}`}
      aria-label={`${bossName}'s last die`}
    >
      <Die face={stand.face} serial={serial} broken={settled && returns} faces={faces} />
      <div class="dice-text">
        <p class="arena-title">
          <span class="arena-label">The last die</span>
          <strong class="arena-name">Double or nothing</strong>
        </p>
        <p class="dice-status" aria-live="polite">
          {status}
        </p>
        {stand.face === null && (
          <ol class="dice-risk" aria-hidden="true">
            {Array.from({ length: LAST_ROLL_FACES }, (_, index) => (
              <li key={index} class={index < returnFaces ? "risk-bust" : "risk-safe"} />
            ))}
          </ol>
        )}
      </div>
      {stand.face === null && (
        <div class="dice-buttons">
          <button type="button" onClick={onRoll}>
            Roll the last die
          </button>
        </div>
      )}
    </section>
  );
}
