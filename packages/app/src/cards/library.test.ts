import type { CardCatalog } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { buildLibrary, cardLabel, learnCard, LEARNED_KEY, type KeyValueStore } from "./library";

const practice: CardCatalog = {
  1: { id: 1, name: "Practice Hero", kind: "hero", health: 10, handSize: 5 },
};
const club = {
  id: 2,
  name: "Club",
  kind: "action",
  effects: [{ kind: "attack", damageType: "melee", amount: 2 }],
} as const;

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe("card library", () => {
  it("layers practice cards, local files and taught cards; later layers win", () => {
    const store = memoryStore({
      [LEARNED_KEY]: JSON.stringify({ name: "x", cards: [{ ...club, name: "Taught Club" }] }),
    });
    const library = buildLibrary({
      practice,
      localFiles: { "/r/work/cards/my.cards.json": { name: "Mine", cards: [club] } },
      names: { 3: "Hint Only" },
      store,
    });
    expect(library.cards[1]?.name).toBe("Practice Hero");
    expect(library.cards[2]?.name).toBe("Taught Club");
    expect(cardLabel(library, 3)).toBe("Hint Only");
    expect(cardLabel(library, 4)).toBe("Card 4");
    expect(library.problems).toEqual([]);
  });

  it("reports a broken local file by its path and keeps going", () => {
    const library = buildLibrary({
      practice,
      localFiles: { "C:/x/work/cards/bad.cards.json": { name: "Bad", cards: [] } },
      names: {},
      store: null,
    });
    expect(library.cards[1]).toBeDefined();
    expect(library.problems[0]).toContain("work/cards/bad.cards.json");
  });

  it("lists problems found earlier (e.g. unreadable files next to the exe) first", () => {
    const library = buildLibrary({
      practice,
      localFiles: { "cards/bad.cards.json": { name: "Bad", cards: [] } },
      names: {},
      store: null,
      problems: ["cards/broken.cards.json is not valid JSON"],
    });
    expect(library.problems).toHaveLength(2);
    expect(library.problems[0]).toContain("broken.cards.json");
    expect(library.problems[1]).toContain("cards/bad.cards.json");
  });

  it("ignores unreadable saved cards with a message", () => {
    const store = memoryStore({ [LEARNED_KEY]: "{not json" });
    const library = buildLibrary({ practice, localFiles: {}, names: {}, store });
    expect(library.problems[0]).toContain("ignored");
  });

  it("learnCard saves the card, so the next start knows it", () => {
    const store = memoryStore();
    const before = buildLibrary({ practice, localFiles: {}, names: {}, store });
    expect(learnCard(before, club, store).cards[2]).toEqual(club);
    expect(buildLibrary({ practice, localFiles: {}, names: {}, store }).cards[2]).toEqual(club);
  });
});
