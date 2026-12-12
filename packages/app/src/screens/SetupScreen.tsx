import {
  CHALLENGES,
  DIFFICULTY_LEVELS,
  lifeFactor,
  MAX_HEROES,
  MIN_HEROES,
  type BossDefinition,
  type Challenge,
  type DifficultyLevel,
  type FightRules,
  type GameState,
} from "@bfc/engine";
import type { ComponentChildren } from "preact";
import { cardLabel, type CardLibrary } from "../cards/library";
import type { CardKind } from "../ui/CardPicker";
import type { LogLine } from "../session/session";

export interface HeroDraft {
  readonly name: string;
  readonly heroCardId: number | null;
  readonly classCardId: number | null;
}

export const EMPTY_DRAFT: HeroDraft = { name: "", heroCardId: null, classCardId: null };

/** One fight on its own, or the campaign (our rule): the bosses in order, with rewards. */
export type PlayMode = "single" | "campaign";

const MODE_TEXT: Record<PlayMode, { readonly name: string; readonly help: string }> = {
  single: { name: "Single fight", help: "Pick any boss and fight it once." },
  campaign: {
    name: "Campaign",
    help: "Fight the bosses in order. Each win lets you add better cards from your box, and the next boss is tougher. The app remembers where you are.",
  },
};

interface Props {
  readonly mode: PlayMode;
  readonly onMode: (mode: PlayMode) => void;
  /** In a campaign: the ladder, shown in place of the boss list. */
  readonly campaign?: ComponentChildren;
  /** Text on the start button; undefined for "Start the fight". */
  readonly startLabel?: string | undefined;
  /** A line above the new-hero slots, e.g. that new Hero cards are waiting to be scanned. */
  readonly heroNote?: string | undefined;
  /** Forget the heroes still waiting for a Hero card (a player is not here today). */
  readonly onSkipWaiting?: () => void;
  /** False when there is nothing to start (the campaign is won). */
  readonly canStart?: boolean;
  readonly bosses: readonly BossDefinition[];
  readonly bossId: string;
  readonly onBoss: (id: string) => void;
  readonly difficulty: DifficultyLevel;
  readonly onDifficulty: (level: DifficultyLevel) => void;
  readonly rules: FightRules;
  readonly onRules: (rules: FightRules) => void;
  readonly game: GameState;
  readonly library: CardLibrary;
  readonly draft: HeroDraft;
  readonly onDraft: (draft: HeroDraft) => void;
  readonly onPick: (kind: CardKind) => void;
  readonly onRemoveHero: (heroId: string) => void;
  readonly onStart: () => void;
  readonly onSaveTaughtCards: () => void;
  /** Where the taught cards were saved, or why not. */
  readonly saveNotice: string | null;
  readonly lastLine: LogLine | undefined;
  readonly camera: ComponentChildren;
  readonly soundToggle: ComponentChildren;
}

/** The extra challenges (our rules), as the players read them. */
const CHALLENGE_TEXT: Record<Challenge, { readonly name: string; readonly help: string }> = {
  none: { name: "No challenge", help: "The boss as written." },
  glassBoss: {
    name: "Glass Boss",
    help: "Half the life, but every attack hits 2 harder. A short, sharp fight.",
  },
  ironShields: { name: "Iron Shields", help: "Every shield is 2 higher." },
  shortFuse: { name: "Short Fuse", help: "The boss is enraged from round 3." },
};

/**
 * Boss life grows with the group (and for some bosses with the level), so show it for the
 * smallest and the largest group at the chosen level.
 */
function lifeText(boss: BossDefinition, difficulty: DifficultyLevel): string {
  const { base, perHero } = boss.life;
  const factor = lifeFactor(boss, difficulty);
  const life = (heroes: number) => Math.round((base + heroes * (perHero ?? 0)) * factor);
  return perHero
    ? `${life(MIN_HEROES)} life with ${MIN_HEROES} heroes, ${life(MAX_HEROES)} with ${MAX_HEROES}`
    : `${life(0)} life`;
}

function difficultyHint(boss: BossDefinition | undefined): string {
  if (!boss?.difficulty && !boss?.life.difficulty) return "This boss is the same at every level.";
  if (!boss.difficulty) return "Higher levels give the boss more life.";
  if (!boss.life.difficulty) return "Higher levels make the boss's attacks and shields stronger.";
  return "Higher levels give the boss more life and make its attacks and shields stronger.";
}

export function SetupScreen(props: Props) {
  const { game, library, draft } = props;
  const taught = Object.keys(library.learned).length;
  const known = Object.keys(library.cards).length;

  const slot = (kind: "hero" | "class") => {
    const id = kind === "hero" ? draft.heroCardId : draft.classCardId;
    const label = kind === "hero" ? "Hero card" : "Class card";
    return (
      <div class={`slot ${id === null ? "slot-empty" : "slot-filled"}`}>
        <span class="slot-label">{label}</span>
        <span class="slot-card">
          {id === null ? "Scan it, or pick it" : cardLabel(library, id)}
        </span>
        <div class="slot-actions">
          <button type="button" class="quiet" onClick={() => props.onPick(kind)}>
            Pick
          </button>
          {id !== null && (
            <button
              type="button"
              class="quiet"
              aria-label={`Clear ${label}`}
              onClick={() =>
                props.onDraft(
                  kind === "hero"
                    ? { ...draft, heroCardId: null }
                    : { ...draft, classCardId: null },
                )
              }
            >
              Clear
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <main class="setup">
      <section class="setup-main">
        <header class="setup-head">
          <h1 class="app-title">Boss Fight Companion</h1>
          {props.soundToggle}
        </header>

        <fieldset class="difficulty mode-choice">
          <legend>How do you want to play?</legend>
          <div class="difficulty-levels">
            {(["single", "campaign"] as const).map((mode) => (
              <label key={mode} class="difficulty-level">
                <input
                  type="radio"
                  name="mode"
                  checked={mode === props.mode}
                  onChange={() => props.onMode(mode)}
                />
                <span>{MODE_TEXT[mode].name}</span>
              </label>
            ))}
          </div>
          <p class="hint">{MODE_TEXT[props.mode].help}</p>
        </fieldset>

        {props.campaign ?? (
          <fieldset class="boss-choice">
            <legend>Choose a boss</legend>
            {props.bosses.map((boss) => (
              <label key={boss.id} class="boss-option">
                <input
                  type="radio"
                  name="boss"
                  checked={boss.id === props.bossId}
                  onChange={() => props.onBoss(boss.id)}
                />
                <span class="boss-option-name">{boss.name}</span>
                <span class="boss-option-detail">
                  {lifeText(boss, props.difficulty)},{" "}
                  {boss.attacks.reduce((n, a) => n + (a.copies ?? 1), 0)} attack cards
                  {boss.shields ? `, shields from round ${boss.shields.fromRound}` : ""}
                  {boss.enrage ? `, enraged from round ${boss.enrage.round}` : ""}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        <fieldset class="difficulty">
          <legend>Difficulty</legend>
          <div class="difficulty-levels">
            {DIFFICULTY_LEVELS.map((name, level) => (
              <label key={name} class="difficulty-level">
                <input
                  type="radio"
                  name="difficulty"
                  checked={level === props.difficulty}
                  onChange={() => props.onDifficulty(level as DifficultyLevel)}
                />
                <span>{name}</span>
              </label>
            ))}
          </div>
          <p class="hint">{difficultyHint(props.bosses.find((b) => b.id === props.bossId))}</p>
        </fieldset>

        <fieldset class="extra-rules">
          <legend>Extra rules</legend>
          <p class="hint">Our own table rules. Leave them off for the game as printed.</p>
          <label class="rule-option">
            <input
              type="checkbox"
              checked={props.rules.teamCombos}
              onChange={(e) =>
                props.onRules({ ...props.rules, teamCombos: e.currentTarget.checked })
              }
            />
            <span class="rule-name">Team combos</span>
            <span class="rule-help">
              An Attack deals 1 more when another hero already attacked with the same type this
              round.
            </span>
          </label>
          <label class="rule-option">
            <input
              type="checkbox"
              checked={props.rules.arenaEvents}
              onChange={(e) =>
                props.onRules({ ...props.rules, arenaEvents: e.currentTarget.checked })
              }
            />
            <span class="rule-name">Arena events</span>
            <span class="rule-help">
              From round 2, each round brings fog, a tailwind, falling rocks or another twist.
            </span>
          </label>
          <label class="rule-option">
            <input
              type="checkbox"
              checked={props.rules.trackHealth}
              onChange={(e) =>
                props.onRules({ ...props.rules, trackHealth: e.currentTarget.checked })
              }
            />
            <span class="rule-name">Health in the app</span>
            <span class="rule-help">
              The app counts every hero's health, so you need no health counters. Correct it with −
              and + on a seat when something happens the app can't see.
            </span>
          </label>
          <label class="rule-challenge">
            <span class="rule-name">Challenge</span>
            <select
              value={props.rules.challenge}
              onChange={(e) =>
                props.onRules({ ...props.rules, challenge: e.currentTarget.value as Challenge })
              }
            >
              {CHALLENGES.map((challenge) => (
                <option key={challenge} value={challenge}>
                  {CHALLENGE_TEXT[challenge].name}
                </option>
              ))}
            </select>
            <span class="rule-help">{CHALLENGE_TEXT[props.rules.challenge].help}</span>
          </label>
        </fieldset>

        <section class="group" aria-labelledby="group-title">
          <h2 id="group-title">Heroes, clockwise around the table</h2>
          {game.heroes.length === 0 ? (
            <p class="group-empty">
              No heroes yet. Each player scans their Hero card and Class card.
            </p>
          ) : (
            <ol class="group-list">
              {game.heroes.map((hero) => (
                <li key={hero.id}>
                  <span class="group-name">{hero.name}</span>
                  <span class="group-cards">
                    {cardLabel(library, hero.heroCardId)} {cardLabel(library, hero.classCardId)}
                  </span>
                  <span class="group-stats">
                    {hero.startingHealth} health, hand {hero.handLimit}
                  </span>
                  <button type="button" class="quiet" onClick={() => props.onRemoveHero(hero.id)}>
                    Remove
                  </button>
                </li>
              ))}
            </ol>
          )}

          {props.heroNote && (
            <p class="hero-note" role="status">
              {props.heroNote}{" "}
              {props.onSkipWaiting && (
                <button type="button" class="quiet" onClick={props.onSkipWaiting}>
                  Nobody else is playing
                </button>
              )}
            </p>
          )}
          {game.heroes.length < 4 && (
            <div class="new-hero">
              <label class="new-hero-name">
                Player name (optional)
                <input
                  value={draft.name}
                  placeholder={`Player ${game.heroes.length + 1}`}
                  onInput={(e) => props.onDraft({ ...draft, name: e.currentTarget.value })}
                />
              </label>
              {slot("hero")}
              {slot("class")}
            </div>
          )}
          {props.lastLine?.tone === "warn" && (
            <p class="setup-warning" role="alert">
              {props.lastLine.text}
            </p>
          )}
        </section>

        <div class="setup-start">
          <button
            type="button"
            class="primary big"
            disabled={game.heroes.length < 2 || props.canStart === false}
            onClick={props.onStart}
          >
            {props.startLabel ?? "Start the fight"}
          </button>
          {game.heroes.length < 2 && <span class="hint">Add at least 2 heroes.</span>}
        </div>
      </section>

      <aside class="setup-side">
        {props.camera}
        <section class="library" aria-labelledby="library-title">
          <h2 id="library-title">Cards</h2>
          <p>
            The app knows {known} cards
            {taught > 0 && `, ${taught} of them taught at the table`}. Scan an unknown card and the
            app asks what it does.
          </p>
          {taught > 0 && (
            <button type="button" class="quiet" onClick={props.onSaveTaughtCards}>
              Save taught cards to a file
            </button>
          )}
          {props.saveNotice && (
            <p class="hint" role="status">
              {props.saveNotice}
            </p>
          )}
          {library.problems.map((problem) => (
            <pre class="problem" key={problem}>
              {problem}
            </pre>
          ))}
        </section>
      </aside>
    </main>
  );
}
