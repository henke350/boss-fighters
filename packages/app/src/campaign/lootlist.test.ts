import { describe, expect, it } from "vitest";
import { lootCardsFor, lootLines, readLootList } from "./lootlist";

// Made-up names: the real list stays on the players' computer (work/cards/loot-unlocks.json).
const FILE = {
  source: "test",
  stages: [
    { starLevelAfterWin: 0 },
    {
      starLevelAfterWin: 1,
      loot: [
        { id: 1, name: "Brass Ring", stars: 1, kind: "loot" },
        { id: 2, name: "Old Map", stars: 1, kind: "loot" },
      ],
      itemsAndCharacters: [{ id: 9, name: "Some Item", stars: 1, kind: "item" }],
      trophyLootUncertain: [{ id: 3, name: "Trophy", stars: 1, kind: "loot" }],
    },
    {
      starLevelAfterWin: 2,
      loot: [{ id: 4, name: "Silver Bell", stars: 2, kind: "loot" }, { name: 7 }, "nonsense"],
    },
  ],
};

describe("the local Loot card list", () => {
  it("names the Loot cards of each star level, with the uncertain ones apart", () => {
    const list = readLootList(FILE);
    expect(lootCardsFor(list, 1)).toEqual({
      star: 1,
      cards: ["Brass Ring", "Old Map"],
      maybe: ["Trophy"],
    });
  });

  it("leaves out entries it cannot read and keeps the rest", () => {
    expect(lootCardsFor(readLootList(FILE), 2)).toEqual({
      star: 2,
      cards: ["Silver Bell"],
      maybe: [],
    });
  });

  it("knows nothing about a star level without cards, or when there is no usable file", () => {
    expect(lootCardsFor(readLootList(FILE), 0)).toBeUndefined();
    expect(lootCardsFor(readLootList(FILE), 5)).toBeUndefined();
    expect(readLootList(undefined).size).toBe(0);
    expect(readLootList({ stages: "nope" }).size).toBe(0);
    expect(readLootList(null).size).toBe(0);
  });
});

describe("the Loot card lines of a reward", () => {
  const list = readLootList(FILE);

  it("names the cards of each unlocked star level, and the ones that may be in the box", () => {
    expect(lootLines([1, 2], list)).toEqual([
      "Star level 1: Brass Ring and Old Map. Perhaps also Trophy, if your box has it.",
      "Star level 2: Silver Bell.",
    ]);
  });

  it("names only the star level when the list does not know it, and nothing without levels", () => {
    expect(lootLines([3], list)).toEqual(["Star level 3: the Loot cards with 3 stars."]);
    expect(lootLines([1], readLootList(undefined))).toEqual([
      "Star level 1: the Loot cards with 1 star.",
    ]);
    expect(lootLines(undefined, list)).toEqual([]);
  });
});
