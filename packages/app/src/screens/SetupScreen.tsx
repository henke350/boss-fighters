import type { BossDefinition, GameState } from "@bfc/engine";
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

interface Props {
  readonly bosses: readonly BossDefinition[];
  readonly bossId: string;
  readonly onBoss: (id: string) => void;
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
}

function lifeText(boss: BossDefinition): string {
  return boss.life.perHero
    ? `${boss.life.base} life + ${boss.life.perHero} per hero`
    : `${boss.life.base} life`;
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
        <h1 class="app-title">Boss Fight Companion</h1>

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
                {lifeText(boss)}, {boss.attacks.reduce((n, a) => n + (a.copies ?? 1), 0)} attack
                cards
                {boss.shields ? `, shields from round ${boss.shields.fromRound}` : ""}
              </span>
            </label>
          ))}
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
            disabled={game.heroes.length < 2}
            onClick={props.onStart}
          >
            Start the fight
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
