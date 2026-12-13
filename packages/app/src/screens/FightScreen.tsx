import {
  ACTIONS_PER_ROUND,
  awaitingLastRoll,
  DAMAGE_TYPES,
  meltingDown,
  effectiveHandLimit,
  previewAttacks,
  ROUND_PHASES,
  STATUS_KINDS,
  type DamageType,
  type GameEvent,
  type GameState,
  type HeroChoiceReason,
  type HeroState,
  type PreviewAttack,
  type StatusKind,
} from "@bfc/engine";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { cardLabel, type CardLibrary } from "../cards/library";
import {
  arenaEffects,
  nextAttackText,
  PHASE_HELP,
  PHASE_HELP_TRACKED,
  PHASE_NAME,
  STATUS_HELP,
  STATUS_NAME,
} from "../session/describe";
import { recapOf, type Recap } from "../session/recap";
import { CubePanel } from "../ui/CubePanel";
import { DiceStrip } from "../ui/DiceStrip";
import { LastRoll } from "../ui/LastRoll";
import { DICE_TUMBLE } from "../sound/cues";
import type { DiceArt } from "../assets/packs";
import type { LogLine } from "../session/session";
import { BossStage } from "../stage/BossStage";
import { momentsOf } from "../stage/moments";
import { Dialog } from "../ui/Dialog";
import { StatusTip } from "../ui/Tip";

interface Props {
  readonly game: GameState;
  readonly library: CardLibrary;
  readonly log: readonly LogLine[];
  readonly events: readonly GameEvent[];
  readonly onChooseHero: (heroId: string) => void;
  /** The boss shield a card lowers (lowerShield). */
  readonly onChooseShield: (damageType: DamageType) => void;
  readonly onPickCard: () => void;
  readonly onPass: () => void;
  /** Roll the boss's dice once more, and stop rolling to take the pot. */
  readonly onRollDice: () => void;
  readonly onCashInDice: () => void;
  /** Roll the boss's last die (its last stand at 0 life). */
  readonly onRollLastDie: () => void;
  /** Aim at one half of a split boss. */
  readonly onAim: (half: number) => void;
  /** Painted dice from the asset pack, when it has them. */
  readonly diceArt?: DiceArt;
  readonly onContinue: () => void;
  readonly onGiveUp: () => void;
  readonly onAdjustStatus: (heroId: string, status: StatusKind, change: number) => void;
  readonly onAdjustHealth: (heroId: string, change: number) => void;
  readonly onNewFight: () => void;
  /** Text on the end-of-fight button; undefined for "New fight". */
  readonly endLabel?: string | undefined;
  readonly camera: ComponentChildren;
  readonly soundToggle: ComponentChildren;
}

/** Milliseconds the landed last die stays on screen before the end of the fight covers it. */
const LAST_ROLL_READ = 1600;

export function FightScreen(props: Props) {
  const { game } = props;
  const prompt = game.prompt;
  const choosing = prompt.kind === "chooseStartingHero" || prompt.kind === "chooseHero";
  const [confirmGiveUp, setConfirmGiveUp] = useState(false);
  const [tokensFor, setTokensFor] = useState<string | null>(null);
  const tokenHero = game.heroes.find((h) => h.id === tokensFor);

  // What the latest command means for the screen. `beat` changes with every command so the same
  // effect (a second hit on the same shield) plays again.
  const beatRef = useRef(0);
  const { moments, beat } = useMemo(
    () => ({ moments: momentsOf(props.events, game.boss.name), beat: ++beatRef.current }),
    [props.events, game.boss.name],
  );
  // What the boss will do next round, from the top of its attack deck (our addition).
  const preview = useMemo(() => (game.status === "fighting" ? previewAttacks(game) : {}), [game]);
  const [finale, setFinale] = useState(false);
  // The last die decides the fight: the end screen waits until it has landed and been read.
  const rolledLast = props.events.some((event) => event.type === "lastDieRolled");
  useEffect(() => {
    if (!moments.ended) return;
    if (!rolledLast) {
      setFinale(true);
      return;
    }
    const timer = setTimeout(() => setFinale(true), DICE_TUMBLE + LAST_ROLL_READ);
    return () => clearTimeout(timer);
  }, [moments.ended, rolledLast]);
  const lastStand = game.boss.lastStand;
  const lastRollDefinition = game.bossDefinition.lastStand;

  return (
    <main class="fight">
      <div class="fight-main">
        <div class="fight-top">
          <nav class="phases" aria-label={`Round ${game.round}`}>
            <span class="round">Round {game.round}</span>
            <ol>
              {ROUND_PHASES.map((phase) => (
                <li
                  key={phase}
                  class={phase === game.phase ? "phase-now" : undefined}
                  aria-current={phase === game.phase ? "step" : undefined}
                  title={PHASE_NAME[phase]}
                >
                  <span class="phase-name">{PHASE_NAME[phase]}</span>
                </li>
              ))}
            </ol>
            {props.soundToggle}
          </nav>

          {game.arena && (
            // Keyed by round, so each new event flashes once as it arrives.
            <section class="arena" aria-label="Arena event this round" key={game.round}>
              <p class="arena-title">
                <span class="arena-label">Arena this round</span>
                <strong class="arena-name">{game.arena.name}</strong>
              </p>
              <ul class="arena-effects">
                {arenaEffects(game.arena.name).map((effect) => (
                  <li
                    key={effect.text}
                    class={`arena-effect arena-${effect.tone}${
                      effect.damageType ? ` type-${effect.damageType}` : ""
                    }`}
                  >
                    {effect.text}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {game.boss.dice && (
            // Keyed by round, so each round's dice start fresh.
            <DiceStrip
              key={game.round}
              dice={game.boss.dice}
              enraged={game.boss.enraged}
              canAct={prompt.kind === "action"}
              onRoll={props.onRollDice}
              onCashIn={props.onCashInDice}
              art={props.diceArt}
            />
          )}

          {lastStand?.kind === "lastRoll" &&
            lastRollDefinition?.kind === "lastRoll" &&
            (lastStand.face === null || rolledLast) && (
              <LastRoll
                stand={lastStand}
                bossName={game.boss.name}
                heroName={
                  game.heroes.find((hero) => hero.id === lastStand.heroId)?.name ?? "A hero"
                }
                returnFaces={lastRollDefinition.returnFaces}
                onRoll={props.onRollLastDie}
                faces={props.diceArt?.faces}
              />
            )}

          {game.boss.cube && game.bossDefinition.sticky && (
            <CubePanel
              game={game}
              cube={game.boss.cube}
              sticky={game.bossDefinition.sticky}
              faces={props.diceArt?.faces}
            />
          )}
        </div>

        <BossStage
          bossId={game.bossDefinition.id}
          boss={game.boss}
          phase={game.phase}
          events={props.events}
          moments={moments}
          beat={beat}
          trueName={game.bossDefinition.trueForm?.name}
          onAim={props.onAim}
        />

        <ol class="seats" aria-label="Heroes in seating order">
          {game.heroes.map((hero) => (
            <Seat
              key={hero.id}
              hero={hero}
              game={game}
              library={props.library}
              onChoose={choosing ? () => props.onChooseHero(hero.id) : undefined}
              onEditTokens={game.status === "fighting" ? () => setTokensFor(hero.id) : undefined}
              onAdjustHealth={
                game.status === "fighting" && game.rules.trackHealth
                  ? (change) => props.onAdjustHealth(hero.id, change)
                  : undefined
              }
              damage={moments.heroDamage.get(hero.id) ?? 0}
              beat={beat}
              // A core counting down plans no more attacks, so there is nothing to preview.
              next={
                game.status === "fighting" && !meltingDown(game.boss)
                  ? (preview[hero.id] ?? null)
                  : undefined
              }
            />
          ))}
        </ol>
      </div>

      <aside class="fight-side">
        {props.camera}
        <FallenWarning game={game} onEnd={() => setConfirmGiveUp(true)} />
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

      {tokenHero && (
        <Dialog title={`${tokenHero.name}'s status tokens`} onClose={() => setTokensFor(null)}>
          <p>
            Change the counts to match the table, for example after a Medical Bag or a hero ability.
          </p>
          <ul class="token-editor">
            {STATUS_KINDS.map((status) => (
              <li key={status} class={`token-row status-${status}`}>
                <span class="token-row-name">{STATUS_NAME[status]}</span>
                <span class="token-row-help">{STATUS_HELP[status]}</span>
                <span class="token-row-count">
                  <button
                    type="button"
                    class="quiet"
                    aria-label={`Remove 1 ${STATUS_NAME[status]}`}
                    disabled={tokenHero.statuses[status] === 0}
                    onClick={() => props.onAdjustStatus(tokenHero.id, status, -1)}
                  >
                    −
                  </button>
                  <output>{tokenHero.statuses[status]}</output>
                  <button
                    type="button"
                    class="quiet"
                    aria-label={`Add 1 ${STATUS_NAME[status]}`}
                    onClick={() => props.onAdjustStatus(tokenHero.id, status, 1)}
                  >
                    +
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div class="dialog-actions">
            <button type="button" class="primary" onClick={() => setTokensFor(null)}>
              Done
            </button>
          </div>
        </Dialog>
      )}

      {finale && (game.status === "won" || game.status === "lost") && (
        <Finale
          won={game.status === "won"}
          bossName={game.boss.name}
          recap={recapOf(game)}
          onClose={() => setFinale(false)}
          onNewFight={props.onNewFight}
          endLabel={props.endLabel}
        />
      )}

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

/** With health in the app: a hero is at 0. The players end the fight, or correct the count. */
function FallenWarning({ game, onEnd }: { game: GameState; onEnd: () => void }) {
  if (game.status !== "fighting" || !game.rules.trackHealth) return null;
  const fallen = game.heroes.filter((hero) => hero.health <= 0);
  if (fallen.length === 0) return null;
  const names = fallen.map((hero) => hero.name).join(" and ");
  return (
    <section class="fallen" role="alert">
      <h2>
        {names} {fallen.length === 1 ? "is" : "are"} at 0 health
      </h2>
      <p>
        A hero at 0 health loses the fight for the whole group. If the count is wrong, correct it
        with + on the seat.
      </p>
      <button type="button" class="danger" onClick={onEnd}>
        End the fight
      </button>
    </section>
  );
}

/** The question for each reason the players must choose a hero. */
const SHIELD_NAME: Record<DamageType, string> = {
  melee: "Melee",
  ranged: "Ranged",
  magic: "Magic",
};

const CHOICE_TITLE: Record<HeroChoiceReason, string> = {
  protection: "Who gets the Protection?",
  heal: "Who gets the healing?",
  cure: "Whose status tokens are removed?",
  grantAction: "Who takes an action right now?",
  takeAttack: "Whose boss attack do you take?",
  roundBonus: "Who gets the bonus this round?",
};

function PromptPanel(props: Props) {
  const { game, onPickCard, onPass, onContinue, onNewFight, endLabel } = props;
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
          {endLabel ?? "New fight"}
        </button>
      </>
    );
  }

  if (awaitingLastRoll(game.boss) && game.boss.lastStand?.kind === "lastRoll") {
    return (
      <>
        <h2>{game.boss.name}'s last die</h2>
        <p>
          {heroName(game.boss.lastStand.heroId)} rolls it. Nothing else can be done until the die
          has been rolled.
        </p>
        <button type="button" class="primary big" onClick={props.onRollLastDie}>
          Roll the last die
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
      const free = (hero?.freePlays ?? 0) > 0;
      return (
        <>
          <h2>{heroName(prompt.heroId)}'s turn</h2>
          <p>
            {free
              ? "Scan the top card of your draw pile. It costs no action, and its Lightning is ignored."
              : extra > 0
                ? `Take your extra action now.`
                : `${hero?.actionsLeft ?? 0} of ${ACTIONS_PER_ROUND} actions left. Scan a card or an item to use it.`}
          </p>
          {!free && (hero?.statuses.panic ?? 0) > 0 && (
            <p class="reminder">
              Panic: shuffle your hand and play a random card. Items are not affected.
            </p>
          )}
          <div class="prompt-actions">
            <button type="button" class="primary" onClick={onPickCard}>
              Pick a card
            </button>
            <button type="button" class="quiet" onClick={onPass}>
              {free ? "Skip the top card" : "Pass this action"}
            </button>
          </div>
        </>
      );
    }
    case "chooseHero":
      return (
        <>
          <h2>{CHOICE_TITLE[prompt.reason]}</h2>
          <p>
            {prompt.reason === "takeAttack"
              ? `Choose another hero. ${heroName(prompt.heroId)} takes their boss attack instead of their own.`
              : `Choose any hero, including ${heroName(prompt.heroId)}.`}
          </p>
        </>
      );
    case "chooseShield": {
      const shields = game.boss.shields;
      return (
        <>
          <h2>Which shield is lowered?</h2>
          <p>{heroName(prompt.heroId)} lowers a boss shield of choice.</p>
          <div class="prompt-actions">
            {DAMAGE_TYPES.filter((type) => (shields?.[type] ?? 0) > 0).map((type) => (
              <button
                key={type}
                type="button"
                class="primary"
                onClick={() => props.onChooseShield(type)}
              >
                {SHIELD_NAME[type]} shield
              </button>
            ))}
          </div>
        </>
      );
    }
    case "confirm":
      return (
        <>
          <h2>{PHASE_NAME[prompt.phase]}</h2>
          <p>
            {(game.rules.trackHealth ? PHASE_HELP_TRACKED[prompt.phase] : undefined) ??
              PHASE_HELP[prompt.phase]}
          </p>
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
  readonly onEditTokens: (() => void) | undefined;
  /** Change this hero's health by hand; undefined when the app does not keep health. */
  readonly onAdjustHealth: ((change: number) => void) | undefined;
  /** Damage taken in the latest command (0 if none). */
  readonly damage: number;
  readonly beat: number;
  /** The boss's attack on this hero next round: null when not known yet, undefined after the fight. */
  readonly next: PreviewAttack | null | undefined;
}

function Seat(props: SeatProps) {
  const { hero, game, library, onChoose, onEditTokens, onAdjustHealth, damage, beat, next } = props;
  const tracked = game.rules.trackHealth && game.status !== "setup";
  const healthState =
    hero.health <= 0 ? "down" : hero.health * 4 <= hero.startingHealth ? "low" : "fine";
  const planned = game.plannedAttacks[hero.id];
  // A secret attack shows its strength only once it hits, in the Attack phase.
  const hidden = planned?.secret === true && game.phase !== "attack";
  const prompt = game.prompt;
  const isTurn =
    (prompt.kind === "action" || prompt.kind === "chooseHero" || prompt.kind === "chooseShield") &&
    prompt.heroId === hero.id;
  const pips = Array.from(
    { length: Math.max(ACTIONS_PER_ROUND, hero.actionsLeft) },
    (_, i) => i < hero.actionsLeft,
  );

  // A hero added without a player name is named after its cards: no need to say it twice.
  const cards = `${cardLabel(library, hero.heroCardId)} ${cardLabel(library, hero.classCardId)}`;

  const body = (
    <>
      <span class="seat-name">{hero.name}</span>
      {cards !== hero.name && <span class="seat-cards">{cards}</span>}
      {tracked && (
        <span
          class={`seat-health seat-health-${healthState}`}
          aria-label={`${hero.health} of ${hero.startingHealth} health`}
        >
          <span class="seat-health-now">{hero.health}</span>
          <span class="seat-health-of">of {hero.startingHealth} health</span>
          <span class="seat-health-bar" aria-hidden="true">
            <span style={{ width: `${(hero.health / hero.startingHealth) * 100}%` }} />
          </span>
        </span>
      )}
      <span class="seat-stats">
        {tracked ? "Hand" : `${hero.startingHealth} health, hand`}{" "}
        {hero.statuses.paralysis > 0 ? (
          <>
            <s>{hero.handLimit}</s> {effectiveHandLimit(hero)}
          </>
        ) : (
          hero.handLimit
        )}
      </span>
      <span class="pips" aria-label={`${hero.actionsLeft} actions left`}>
        {pips.map((full, i) => (
          <span key={i} class={full ? "pip pip-full" : "pip"} />
        ))}
        {hero.immediateActions > 0 && <span class="pip pip-extra" title="Extra action now" />}
      </span>
      {hero.hunted && (
        <span class="seat-hunted" title="It goes after the hero who hurt it most last round">
          Hunted: its attack on you is stronger
        </span>
      )}
      {hero.charmed && (
        <span class="seat-charmed" title="The boss blew you a kiss: it loves your first hit">
          <svg viewBox="0 0 24 24" aria-hidden="true" width="14" height="14">
            <path
              d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
              fill="currentColor"
            />
          </svg>
          Charmed: your first hit this round heals the boss
        </span>
      )}
      {hero.grabbed && (
        <span class="seat-grabbed">
          Grabbed: 1 action fewer {game.phase === "action" ? "this round" : "next round"}
        </span>
      )}
      {planned && (
        <span class={`incoming ${planned.value === 0 && !hidden ? "incoming-blocked" : ""}`}>
          <span class="incoming-label">Incoming</span>
          <span class="incoming-name">{planned.name}</span>
          <span
            class="incoming-value"
            title={hidden ? "A secret attack: its strength shows when it hits" : undefined}
          >
            {hidden ? "?" : planned.value}
          </span>
          {planned.effects.length > 0 && (
            <span class="incoming-effects">
              {planned.effects.map((e, i) => (
                // The seat can be a button (choosing a hero), so this one is for the mouse only.
                <StatusTip
                  key={e.status}
                  status={e.status}
                  count={e.amount}
                  when="incoming"
                  focusable={false}
                >
                  {i > 0 && ", "}
                  {e.amount} {STATUS_NAME[e.status]}
                  {e.everyone && " to everyone"}
                </StatusTip>
              ))}
            </span>
          )}
          {planned.heal !== undefined && (
            <span class="incoming-effects incoming-heal">Heals the boss {planned.heal}</span>
          )}
        </span>
      )}
      {next !== undefined && <span class="seat-next">{nextAttackText(next)}</span>}
    </>
  );

  const tokens = STATUS_KINDS.filter((status) => hero.statuses[status] > 0);

  return (
    <li class={`seat ${isTurn ? "seat-turn" : ""}`}>
      {onChoose ? (
        <button type="button" class="seat-body seat-choose" onClick={onChoose}>
          <span class="seat-choose-tag">Choose</span>
          {body}
        </button>
      ) : (
        <div class="seat-body">{body}</div>
      )}
      {damage > 0 && (
        <span key={beat} class="seat-hit" aria-hidden="true">
          <span class="seat-hit-amount">−{damage}</span>
        </span>
      )}
      {onAdjustHealth && (
        <div class="seat-health-edit">
          <button
            type="button"
            class="quiet"
            onClick={() => onAdjustHealth(-1)}
            disabled={hero.health <= 0}
            aria-label={`${hero.name} loses 1 health`}
          >
            −
          </button>
          <span>Health</span>
          <button
            type="button"
            class="quiet"
            onClick={() => onAdjustHealth(1)}
            disabled={hero.health >= hero.startingHealth}
            aria-label={`${hero.name} gains 1 health`}
          >
            +
          </button>
        </div>
      )}
      {(tokens.length > 0 || onEditTokens) && (
        <div class="seat-tokens">
          {tokens.map((status) => (
            <StatusTip
              key={status}
              status={status}
              count={hero.statuses[status]}
              when="has"
              class={`token status-${status}`}
            >
              {STATUS_NAME[status]} {hero.statuses[status]}
            </StatusTip>
          ))}
          {onEditTokens && (
            <button
              type="button"
              class="quiet token-edit"
              onClick={onEditTokens}
              aria-label={`Change ${hero.name}'s status tokens`}
            >
              {tokens.length > 0 ? "Change" : "Status tokens"}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

interface FinaleProps {
  readonly won: boolean;
  readonly bossName: string;
  readonly recap: Recap;
  readonly onClose: () => void;
  readonly onNewFight: () => void;
  readonly endLabel: string | undefined;
}

/** The end of the fight, across the whole screen. Closing it shows the fight and its log again. */
function Finale({ won, bossName, recap, onClose, onNewFight, endLabel }: FinaleProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      class={`finale finale-${won ? "won" : "lost"}`}
      aria-label={won ? "Victory" : "Defeat"}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <p class="finale-kicker">Round {recap.rounds}</p>
      <h2 class="finale-title">{won ? "Victory" : "Defeat"}</h2>
      <p class="finale-line">
        {won ? `${bossName} is defeated.` : `${bossName} stands. The heroes have fallen.`}
      </p>
      <table class="recap">
        <caption>The fight in numbers</caption>
        <thead>
          <tr>
            <th scope="col">Hero</th>
            <th scope="col">Damage</th>
            <th scope="col">Cards</th>
            <th scope="col">Shields broken</th>
            <th scope="col">Best hit</th>
          </tr>
        </thead>
        <tbody>
          {recap.heroes.map((hero) => (
            <tr key={hero.heroId} class={hero.heroId === recap.mvp ? "recap-mvp" : undefined}>
              <th scope="row">
                {hero.name}
                {hero.heroId === recap.mvp && <span class="mvp">MVP</span>}
              </th>
              <td>{hero.damage}</td>
              <td>{hero.cards}</td>
              <td>{hero.shieldsBroken}</td>
              <td>{hero.bestHit ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div class="finale-actions">
        <button type="button" class="primary big" onClick={onNewFight}>
          {endLabel ?? "New fight"}
        </button>
        <button type="button" class="quiet" onClick={onClose}>
          Look back at the fight
        </button>
      </div>
    </dialog>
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
