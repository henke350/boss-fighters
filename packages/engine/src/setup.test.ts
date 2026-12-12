import { describe, expect, it } from "vitest";
import type { DifficultyLevel } from "./definitions";
import { createGame } from "./game";
import {
  addDwarfWarrior,
  addHalflingMage,
  addTrollRogue,
  bossWith,
  CARD,
  CARDS,
  DUMMY_BOSS,
  rejectionOf,
  run,
} from "./testing/fixtures";

const newGame = () => createGame({ boss: DUMMY_BOSS, cards: CARDS, seed: "setup" });

describe("setup (rulebook p. 3–5)", () => {
  it("starting health is Hero health + Class health (p. 4: Dwarf Warrior 14 + 10 = 24)", () => {
    const { state, events } = run(newGame(), addDwarfWarrior);
    expect(state.heroes[0]?.startingHealth).toBe(24);
    expect(events).toContainEqual({
      type: "heroAdded",
      heroId: "hero-1",
      startingHealth: 24,
      handLimit: 6,
    });
  });

  it("hand limit is Hero hand value + Class hand value (p. 6: 5 + 1 = 6)", () => {
    const { state } = run(newGame(), addDwarfWarrior);
    expect(state.heroes[0]?.handLimit).toBe(6);
  });

  it("refuses a Class card in the Hero slot and vice versa", () => {
    const game = newGame();
    expect(
      rejectionOf(game, {
        type: "addHero",
        name: "X",
        heroCardId: CARD.warrior,
        classCardId: CARD.mage,
      }),
    ).toBe("notAHeroCard");
    expect(
      rejectionOf(game, {
        type: "addHero",
        name: "X",
        heroCardId: CARD.dwarf,
        classCardId: CARD.elf,
      }),
    ).toBe("notAClassCard");
  });

  it("refuses an action card or an unknown card id", () => {
    const game = newGame();
    expect(
      rejectionOf(game, {
        type: "addHero",
        name: "X",
        heroCardId: CARD.meleeAttack3,
        classCardId: CARD.mage,
      }),
    ).toBe("notAHeroCard");
    expect(
      rejectionOf(game, { type: "addHero", name: "X", heroCardId: 9999, classCardId: CARD.mage }),
    ).toBe("unknownCard");
  });

  it("each Hero and Class deck can only be used by one player (p. 3)", () => {
    const { state } = run(newGame(), addDwarfWarrior);
    expect(
      rejectionOf(state, {
        type: "addHero",
        name: "Y",
        heroCardId: CARD.dwarf,
        classCardId: CARD.mage,
      }),
    ).toBe("cardAlreadyInGroup");
    expect(
      rejectionOf(state, {
        type: "addHero",
        name: "Y",
        heroCardId: CARD.elf,
        classCardId: CARD.warrior,
      }),
    ).toBe("cardAlreadyInGroup");
  });

  it("allows at most 4 heroes (p. 1: 2 to 4 players)", () => {
    const { state } = run(newGame(), addDwarfWarrior, addHalflingMage, addTrollRogue, {
      type: "addHero",
      name: "Kim",
      heroCardId: CARD.elf,
      classCardId: CARD.druid,
    });
    expect(state.heroes).toHaveLength(4);
    // Every deck is now used, so a 5th player is refused before cards are even checked.
    expect(
      rejectionOf(state, {
        type: "addHero",
        name: "Z",
        heroCardId: CARD.elf,
        classCardId: CARD.druid,
      }),
    ).toBe("tooManyHeroes");
  });

  it("needs at least 2 heroes to start (p. 1)", () => {
    const { state } = run(newGame(), addDwarfWarrior);
    expect(rejectionOf(state, { type: "startFight" })).toBe("notEnoughHeroes");
  });

  it("a hero can be removed during setup", () => {
    const { state } = run(newGame(), addDwarfWarrior, addHalflingMage, {
      type: "removeHero",
      heroId: "hero-1",
    });
    expect(state.heroes.map((h) => h.name)).toEqual(["Max"]);
  });

  it("heroes cannot be added once the fight has started", () => {
    const { state } = run(newGame(), addDwarfWarrior, addHalflingMage, { type: "startFight" });
    expect(rejectionOf(state, addTrollRogue)).toBe("wrongTime");
  });

  it("boss life is base + per-hero life × number of heroes", () => {
    const game = createGame({
      boss: bossWith({ life: { base: 20, perHero: 5 } }),
      cards: CARDS,
      seed: 1,
    });
    const { state, events } = run(game, addDwarfWarrior, addHalflingMage, { type: "startFight" });
    expect(state.boss.life).toBe(30);
    expect(events).toContainEqual({ type: "fightStarted", bossLife: 30, difficulty: 0 });
  });

  it("difficulty scales boss life when the boss asks for it (like the original app)", () => {
    // 30 written life × (0.8 + steps × 0.15), steps 0, 1, 2, 2.6: 24, 28.5 → 29, 33, 35.7 → 36.
    const boss = bossWith({
      life: { base: 20, perHero: 5, difficulty: { base: 0.8, perLevel: 0.15 } },
    });
    const lifeAt = (difficulty: DifficultyLevel) =>
      run(createGame({ boss, cards: CARDS, seed: 1 }), addDwarfWarrior, addHalflingMage, {
        type: "startFight",
        difficulty,
      }).state.boss.startingLife;
    expect(([0, 1, 2, 3] as const).map(lifeAt)).toEqual([24, 29, 33, 36]);
  });

  it("boss life is the same at every level when the boss has no life scaling", () => {
    const boss = bossWith({
      life: { base: 20, perHero: 5 },
      difficulty: { base: 0.8, perLevel: 0.2 },
    });
    const game = createGame({ boss, cards: CARDS, seed: 1 });
    const { state } = run(game, addDwarfWarrior, addHalflingMage, {
      type: "startFight",
      difficulty: 3,
    });
    expect(state.boss.startingLife).toBe(30);
  });

  it("life scaling comes before boss strength and Glass Boss", () => {
    // 30 × 1.19 (Insane, 2.6 steps) × 1.2 strength = 42.84 → 43; Glass Boss halves it: 21.5 → 22.
    const boss = bossWith({
      life: { base: 20, perHero: 5, difficulty: { base: 0.8, perLevel: 0.15 } },
    });
    const game = createGame({ boss, cards: CARDS, seed: 1 });
    const { state } = run(game, addDwarfWarrior, addHalflingMage, {
      type: "startFight",
      difficulty: 3,
      bossStrength: 1.2,
      rules: { challenge: "glassBoss" },
    });
    expect(state.boss.startingLife).toBe(22);
  });

  it("createGame refuses a boss without attacks", () => {
    expect(() => createGame({ boss: bossWith({ attacks: [] }), cards: CARDS, seed: 1 })).toThrow();
  });
});

describe("defineCard (teaching the app a new card)", () => {
  const newCard = { id: 777, name: "New Club", kind: "action", effects: [] } as const;

  it("adds the card, so it can be used afterwards", () => {
    const { state, events } = run(newGame(), { type: "defineCard", card: newCard });
    expect(state.cards[777]).toEqual(newCard);
    expect(events).toEqual([{ type: "cardDefined", cardId: 777 }]);
  });

  it("replaces an existing definition", () => {
    const fixed = { ...newCard, id: CARD.warrior, name: "Warrior (fixed)" };
    const { state } = run(newGame(), { type: "defineCard", card: fixed });
    expect(state.cards[CARD.warrior]?.name).toBe("Warrior (fixed)");
  });

  it("is refused after the fight ended", () => {
    const { state } = run(
      newGame(),
      addDwarfWarrior,
      addHalflingMage,
      { type: "startFight" },
      { type: "giveUp" },
    );
    expect(rejectionOf(state, { type: "defineCard", card: newCard })).toBe("wrongTime");
  });
});
