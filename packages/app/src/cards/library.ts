/**
 * The cards the app knows, in layers. A later layer wins when ids clash:
 *
 *   1. the practice deck (built in, invented cards 9001+)
 *   2. local card files in `work/cards/*.cards.json` (gitignored: your physical cards)
 *   3. cards you taught the app at the table (saved in the browser's local storage)
 *
 * Card names from `work/cards/card-names.json` are only hints for teaching new cards.
 */
import { ContentError, loadCards, mergeCards } from "@bfc/content";
import type { CardCatalog, CardDefinition } from "@bfc/engine";

export interface CardLibrary {
  readonly cards: CardCatalog;
  readonly learned: CardCatalog;
  /** Name hints by card id, for cards not defined yet. */
  readonly names: Readonly<Record<number, string>>;
  /** Problems found while loading, shown on the setup screen. */
  readonly problems: readonly string[];
}

/** The part of `Storage` used here, so tests can pass a plain object. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const LEARNED_KEY = "bfc.learned-cards.v1";

export interface LibrarySources {
  readonly practice: CardCatalog;
  /** Parsed JSON of local card files, by file path. */
  readonly localFiles: Readonly<Record<string, unknown>>;
  readonly names: Readonly<Record<number, string>>;
  readonly store: KeyValueStore | null;
  /** Problems found before this step, e.g. unreadable files; listed first. */
  readonly problems?: readonly string[];
}

export function buildLibrary(sources: LibrarySources): CardLibrary {
  const problems: string[] = [...(sources.problems ?? [])];
  const local = Object.entries(sources.localFiles).map(([path, json]) => {
    try {
      return loadCards(json, path.replace(/^.*\/work\//, "work/"));
    } catch (error) {
      problems.push(error instanceof ContentError ? error.message : String(error));
      return {};
    }
  });
  const learned = readLearned(sources.store, problems);
  return {
    cards: mergeCards(sources.practice, ...local, learned),
    learned,
    names: sources.names,
    problems,
  };
}

function readLearned(store: KeyValueStore | null, problems: string[]): CardCatalog {
  const raw = store?.getItem(LEARNED_KEY);
  if (!raw) return {};
  try {
    return loadCards(JSON.parse(raw), "Saved cards");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    problems.push(`${message}\nThe saved cards were ignored.`);
    return {};
  }
}

/** Taught cards in the `*.cards.json` format, ready to save into `work/cards/`. */
export function learnedFile(learned: CardCatalog): { name: string; cards: CardDefinition[] } {
  const cards = Object.values(learned).sort((a, b) => a.id - b.id);
  return { name: "Cards taught at the table", cards };
}

/** Remember a taught card and return the library with it added. */
export function learnCard(
  library: CardLibrary,
  card: CardDefinition,
  store: KeyValueStore | null,
): CardLibrary {
  const learned = { ...library.learned, [card.id]: card };
  store?.setItem(LEARNED_KEY, JSON.stringify(learnedFile(learned)));
  return { ...library, learned, cards: { ...library.cards, [card.id]: card } };
}

/** A card's name, or its name hint, or its number. */
export function cardLabel(library: CardLibrary, id: number): string {
  return library.cards[id]?.name ?? library.names[id] ?? `Card ${id}`;
}
