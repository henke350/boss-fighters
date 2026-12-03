import { NO_STATS, type GameState, type HeroState } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { recapOf } from "./recap";

const hero = (id: string, name: string, stats: Partial<HeroState["stats"]>) =>
  ({ id, name, stats: { ...NO_STATS, ...stats } }) as HeroState;

const game = (heroes: HeroState[]) =>
  ({
    round: 6,
    heroes,
    cards: { 7: { name: "Iron Club" } },
  }) as unknown as GameState;

describe("fight recap", () => {
  it("lists each hero's numbers and names the best hit's card", () => {
    const recap = recapOf(
      game([
        hero("hero-1", "Ana", {
          damage: 14,
          cards: 9,
          shieldsBroken: 2,
          bestHit: { cardId: 7, damage: 6 },
        }),
        hero("hero-2", "Ben", { damage: 9, cards: 8 }),
      ]),
    );
    expect(recap.rounds).toBe(6);
    expect(recap.heroes[0]).toEqual({
      heroId: "hero-1",
      name: "Ana",
      damage: 14,
      cards: 9,
      shieldsBroken: 2,
      bestHit: "Iron Club (6)",
    });
    expect(recap.heroes[1]?.bestHit).toBeNull();
    expect(recap.mvp).toBe("hero-1");
  });

  it("breaks a damage tie on broken shields, and has no MVP when nobody dealt damage", () => {
    const tie = recapOf(
      game([
        hero("hero-1", "Ana", { damage: 10, shieldsBroken: 1 }),
        hero("hero-2", "Ben", { damage: 10, shieldsBroken: 3 }),
      ]),
    );
    expect(tie.mvp).toBe("hero-2");
    expect(recapOf(game([hero("hero-1", "Ana", {}), hero("hero-2", "Ben", {})])).mvp).toBeNull();
  });
});
