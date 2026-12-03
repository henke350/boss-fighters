import {
  ACTIONS_PER_ROUND,
  ROUND_PHASES,
  type GameEvent,
  type GameState,
  type HeroState,
} from "@bfc/engine";
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { cardLabel, type CardLibrary } from "../cards/library";
import { PHASE_HELP, PHASE_NAME } from "../session/describe";
import type { LogLine } from "../session/session";
import { BossStage } from "../stage/BossStage";
import { Dialog } from "../ui/Dialog";

interface Props {
  readonly game: GameState;
  readonly library: CardLibrary;
  readonly log: readonly LogLine[];
  readonly events: readonly GameEvent[];
  readonly onChooseHero: (heroId: string) => void;
  readonly onPickCard: () => void;
  readonly onPass: () => void;
  readonly onContinue: () => void;
  readonly onGiveUp: () => void;
  readonly onNewFight: () => void;
  readonly camera: ComponentChildren;
}

export function FightScreen(props: Props) {
  const { game } = props;
  const prompt = game.prompt;
  const choosing = prompt.kind === "chooseStartingHero" || prompt.kind === "chooseHero";
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);

  return (
    <main class="fight">
      <div class="fight-main">
        <nav class="phases" aria-label={`Round ${game.round}`}>
          <span class="round">Round {game.round}</span>
          <ol>
            {ROUND_PHASES.map((phase) => (
              <li
                key={phase}
                class={phase === game.phase ? "phase-now" : undefined}
                aria-current={phase === game.phase ? "step" : undefined}
              >
                {PHASE_NAME[phase]}
              </li>
            ))}
          </ol>
        </nav>

        <BossStage boss={game.boss} events={props.events} />

        <ol class="seats" aria-label="Heroes in seating order">
          {game.heroes.map((hero) => (
            <Seat
              key={hero.id}
              hero={hero}
              game={game}
              library={props.library}
              onChoose={choosing ? () => props.onChooseHero(hero.id) : undefined}
            />
          ))}
        </ol>
      </div>

      <aside class="fight-side">
        {props.camera}
        <section class="prompt" aria-live="polite">
          <PromptPanel {...props} />
        </section>
        <Log lines={props.log} />
        {game.status === "fighting" && (
          <button type="button" class="quiet give-up" onClick={() => setConfirmGiveUp(true)}>
            A hero has fallen
          </button>
        )}
      </aside>

      {confirmGiveUp && (
        <Dialog title="A hero has fallen" onClose={() => setConfirmGiveUp(false)}>
          <p>When a hero reaches 0 health, the whole group loses the fight.</p>
          <div class="dialog-actions">
            <button type="button" class="quiet" onClick={() => setConfirmGiveUp(false)}>
              Keep fighting
            </button>
            <button
              type="button"
              class="danger"
              onClick={() => {
                setConfirmGiveUp(false);
                props.onGiveUp();
              }}
            >
              End the fight
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}

function PromptPanel({ game, onPickCard, onPass, onContinue, onNewFight }: Props) {
  const prompt = game.prompt;
  const heroName = (id: string) => game.heroes.find((h) => h.id === id)?.name ?? id;

  if (game.status === "won" || game.status === "lost") {
    return (
      <>
        <h2 class={`result result-${game.status}`}>
          {game.status === "won" ? `${game.boss.name} is defeated` : "The heroes have fallen"}
        </h2>
        <p>
          {game.status === "won"
            ? `Victory in round ${game.round}.`
            : `The fight ended in round ${game.round}.`}
        </p>
        <button type="button" class="primary big" onClick={onNewFight}>
          New fight
        </button>
      </>
    );
  }

  switch (prompt.kind) {
    case "chooseStartingHero":
      return (
        <>
          <h2>Who starts this round?</h2>
          <p>Choose the hero who takes the first turn. Turns then go clockwise.</p>
        </>
      );
    case "action": {
      const hero = game.heroes.find((h) => h.id === prompt.heroId);
      const extra = hero?.immediateActions ?? 0;
      return (
        <>
          <h2>{heroName(prompt.heroId)}'s turn</h2>
          <p>
            {extra > 0
              ? `Take your extra action now.`
              : `${hero?.actionsLeft ?? 0} of ${ACTIONS_PER_ROUND} actions left. Scan a card to play it.`}
          </p>
          <div class="prompt-actions">
            <button type="button" class="primary" onClick={onPickCard}>
              Pick a card
            </button>
            <button type="button" class="quiet" onClick={onPass}>
              Pass this action
            </button>
          </div>
        </>
      );
    }
    case "chooseHero":
      return (
        <>
          <h2>Who gets the Protection?</h2>
          <p>Choose any hero, including {heroName(prompt.heroId)}.</p>
        </>
      );
    case "confirm":
      return (
        <>
          <h2>{PHASE_NAME[prompt.phase]}</h2>
          <p>{PHASE_HELP[prompt.phase]}</p>
          <button type="button" class="primary big" onClick={onContinue}>
            Continue
          </button>
        </>
      );
    default:
      return null;
  }
}

interface SeatProps {
  readonly hero: HeroState;
  readonly game: GameState;
  readonly library: CardLibrary;
  readonly onChoose: (() => void) | undefined;
}

function Seat({ hero, game, library, onChoose }: SeatProps) {
  const planned = game.plannedAttacks[hero.id];
  const prompt = game.prompt;
  const isTurn =
    (prompt.kind === "action" || prompt.kind === "chooseHero") && prompt.heroId === hero.id;
  const pips = Array.from(
    { length: Math.max(ACTIONS_PER_ROUND, hero.actionsLeft) },
    (_, i) => i < hero.actionsLeft,
  );

  const body = (
    <>
      <span class="seat-name">{hero.name}</span>
      <span class="seat-cards">
        {cardLabel(library, hero.heroCardId)} {cardLabel(library, hero.classCardId)}
      </span>
      <span class="seat-stats">
        {hero.startingHealth} health, hand {hero.handLimit}
      </span>
      <span class="pips" aria-label={`${hero.actionsLeft} actions left`}>
        {pips.map((full, i) => (
          <span key={i} class={full ? "pip pip-full" : "pip"} />
        ))}
        {hero.immediateActions > 0 && <span class="pip pip-extra" title="Extra action now" />}
      </span>
      {planned && (
        <span class={`incoming ${planned.value === 0 ? "incoming-blocked" : ""}`}>
          <span class="incoming-label">Incoming</span>
          <span class="incoming-name">{planned.name}</span>
          <span class="incoming-value">{planned.value}</span>
          {planned.effects.length > 0 && (
            <span class="incoming-effects">
              {planned.effects.map((e) => `${e.amount} ${e.status}`).join(", ")}
            </span>
          )}
        </span>
      )}
    </>
  );

  return (
    <li class={`seat ${isTurn ? "seat-turn" : ""}`}>
      {onChoose ? (
        <button type="button" class="seat-body seat-choose" onClick={onChoose}>
          {body}
        </button>
      ) : (
        <div class="seat-body">{body}</div>
      )}
    </li>
  );
}

function Log({ lines }: { lines: readonly LogLine[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lines.length]);

  return (
    <section class="log" aria-label="What happened">
      <ol ref={listRef}>
        {lines.slice(-60).map((line) => (
          <li key={line.id} class={`tone-${line.tone}`}>
            {line.text}
          </li>
        ))}
      </ol>
    </section>
  );
}
