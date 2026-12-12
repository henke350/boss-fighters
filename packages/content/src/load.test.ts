import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";
import { jsonSchemas } from "./json-schema";
import { ContentError, loadBoss, loadCard, loadCards, mergeCards } from "./load";

const validBoss = {
  id: "test-boss",
  name: "Test Boss",
  life: { base: 10 },
  attacks: [{ name: "Hit", value: 3 }],
};

const errorOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ContentError);
    return (error as Error).message;
  }
  throw new Error("expected a ContentError");
};

describe("built-in content", () => {
  it("the Training Golem loads", () => {
    const golem = BUILT_IN_BOSSES.find((b) => b.id === "training-golem");
    expect(golem?.name).toBe("Training Golem");
    expect(golem).not.toHaveProperty("$schema");
  });

  it("the practice deck has 4 heroes, 4 classes and action cards, with ids from 9001", () => {
    const cards = Object.values(PRACTICE_CARDS);
    expect(cards.filter((c) => c.kind === "hero")).toHaveLength(4);
    expect(cards.filter((c) => c.kind === "class")).toHaveLength(4);
    expect(cards.filter((c) => c.kind === "action").length).toBeGreaterThan(10);
    expect(Math.min(...cards.map((c) => c.id))).toBeGreaterThanOrEqual(9001);
  });

  it("the committed JSON Schema files are up to date (run `npm run schema` if this fails)", () => {
    for (const [file, schema] of Object.entries(jsonSchemas())) {
      const path = fileURLToPath(new URL(`../schema/${file}`, import.meta.url));
      expect(JSON.parse(readFileSync(path, "utf8"))).toEqual(schema);
    }
  });
});

describe("boss file validation", () => {
  it("accepts a minimal boss and strips $schema", () => {
    expect(loadBoss({ $schema: "x", ...validBoss })).toEqual(validBoss);
  });

  it("names the file and the field in the error", () => {
    const message = errorOf(() => loadBoss({ ...validBoss, life: { base: 0 } }, "my.boss.json"));
    expect(message).toContain("my.boss.json");
    expect(message).toContain("life.base");
  });

  it("only lets a card reaction weaken or deny the card", () => {
    const ability = (when: object) => ({
      ...validBoss,
      abilities: [{ name: "Spoilsport", when, then: [{ do: "denyCard" }] }],
    });
    expect(() => loadBoss(ability({ on: "cardPlayed" }))).not.toThrow();
    expect(errorOf(() => loadBoss(ability({ on: "roundStart" })))).toContain("denyCard");
  });

  it("rejects bad ids, empty attack lists and unknown fields", () => {
    expect(errorOf(() => loadBoss({ ...validBoss, id: "Big Boss" }))).toContain("lowercase");
    expect(errorOf(() => loadBoss({ ...validBoss, attacks: [] }))).toContain("attacks");
    expect(errorOf(() => loadBoss({ ...validBoss, lifee: 3 }))).toContain("lifee");
  });

  it("checks locked attacks: one stays open, and abilities name real attacks", () => {
    const attacks = [
      { name: "Jab", value: 1 },
      { name: "Fury", value: 7, locked: true, secret: true },
    ];
    const unlock = (names: string[]) => ({
      ...validBoss,
      attacks,
      abilities: [
        {
          name: "Wakes Up",
          when: { on: "roundStart" },
          then: [{ do: "unlockAttacks", attacks: names }],
        },
      ],
    });
    expect(() => loadBoss(unlock(["Fury"]))).not.toThrow();
    expect(errorOf(() => loadBoss(unlock(["Furry"])))).toContain("Furry");
    const allLocked = { ...validBoss, attacks: [{ name: "Fury", value: 7, locked: true }] };
    expect(errorOf(() => loadBoss(allLocked))).toContain("open");
  });

  it("rejects unknown status effects on attacks", () => {
    const boss = {
      ...validBoss,
      attacks: [{ name: "X", value: 1, effects: [{ status: "sleep", amount: 1 }] }],
    };
    expect(errorOf(() => loadBoss(boss))).toContain("status");
  });
});

describe("card file validation", () => {
  const file = (cards: unknown[]) => ({ name: "Test", cards });

  it("indexes cards by QR id", () => {
    const catalog = loadCards(
      file([
        {
          id: 5,
          name: "Club",
          kind: "action",
          effects: [{ kind: "attack", damageType: "melee", amount: 2 }],
        },
      ]),
    );
    expect(catalog[5]?.name).toBe("Club");
  });

  it("rejects duplicate ids", () => {
    const card = { id: 5, name: "A", kind: "hero", health: 10, handSize: 5 };
    expect(errorOf(() => loadCards(file([card, { ...card, name: "B" }])))).toContain(
      "duplicate card id 5",
    );
  });

  it("rejects unknown effect kinds and backwards random ranges", () => {
    const card = (effect: unknown) =>
      file([{ id: 1, name: "X", kind: "action", effects: [effect] }]);
    expect(() => loadCards(card({ kind: "teleport" }))).toThrow(ContentError);
    expect(
      errorOf(() =>
        loadCards(card({ kind: "attack", damageType: "magic", amount: { random: [3, 1] } })),
      ),
    ).toContain("min must not be greater than max");
  });

  it("mergeCards lets a later set override an earlier one", () => {
    const a = loadCards(file([{ id: 1, name: "Old", kind: "hero", health: 5, handSize: 5 }]));
    const b = loadCards(file([{ id: 1, name: "New", kind: "hero", health: 6, handSize: 5 }]));
    expect(mergeCards(a, b)[1]?.name).toBe("New");
  });
});

describe("single card validation", () => {
  it("loadCard accepts a card typed in at the table and explains mistakes", () => {
    const card = { id: 7, name: "Club", kind: "action", effects: [{ kind: "haste", actions: 1 }] };
    expect(loadCard(card)).toEqual(card);
    expect(errorOf(() => loadCard({ ...card, name: "" }, "This card"))).toContain("This card");
  });
});
