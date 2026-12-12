/**
 * The players' own list of which Loot cards belong to which star level, so a campaign reward can
 * name the exact cards to take from the box. It lives in the gitignored `work/cards/` folder
 * (`loot-unlocks.json`, built from the original app's data, see docs/ANALYSIS.md §5.9) and is
 * bundled when the app starts. Without it the reward names only the star levels.
 */
const files: Record<string, unknown> = import.meta.glob(
  "../../../../work/cards/loot-unlocks.json",
  {
    eager: true,
    import: "default",
  },
);

export interface LootLevel {
  readonly star: number;
  /** The Loot cards of this star level, by name. */
  readonly cards: readonly string[];
  /** Cards that may or may not be in the players' box (an expansion or a promotion). */
  readonly maybe: readonly string[];
}

export type LootList = ReadonlyMap<number, LootLevel>;

function namesOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    if (typeof entry !== "object" || entry === null) return [];
    const { name } = entry as Record<string, unknown>;
    return typeof name === "string" && name !== "" ? [name] : [];
  });
}

/** Read the list; anything it cannot use is left out, and a broken file is an empty list. */
export function readLootList(json: unknown): LootList {
  const list = new Map<number, LootLevel>();
  if (typeof json !== "object" || json === null) return list;
  const { stages } = json as Record<string, unknown>;
  if (!Array.isArray(stages)) return list;
  for (const stage of stages as unknown[]) {
    if (typeof stage !== "object" || stage === null) continue;
    const { starLevelAfterWin: star, loot, trophyLootUncertain } = stage as Record<string, unknown>;
    if (typeof star !== "number" || !Number.isInteger(star)) continue;
    const cards = namesOf(loot);
    if (cards.length > 0) list.set(star, { star, cards, maybe: namesOf(trophyLootUncertain) });
  }
  return list;
}

export function lootCardsFor(list: LootList, star: number): LootLevel | undefined {
  return list.get(star);
}

/** The list on this computer; empty when there is none. */
export const LOCAL_LOOT: LootList = readLootList(Object.values(files)[0]);

function listOf(names: readonly string[]): string {
  return names.length <= 1
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** One line per star level a reward unlocks: the cards by name, or just the level. */
export function lootLines(starLevels: readonly number[] | undefined, list: LootList): string[] {
  return (starLevels ?? []).map((star) => {
    const level = lootCardsFor(list, star);
    if (!level)
      return `Star level ${star}: the Loot cards with ${star} ${star === 1 ? "star" : "stars"}.`;
    const maybe =
      level.maybe.length > 0 ? ` Perhaps also ${listOf(level.maybe)}, if your box has it.` : "";
    return `Star level ${star}: ${listOf(level.cards)}.${maybe}`;
  });
}
