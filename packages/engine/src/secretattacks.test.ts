/**
 * Secret attacks: the players see an attack's name but not its strength until it hits. The
 * original app shows "?" for a `_secret` attack's value and the real number when it resolves
 * (docs/ANALYSIS.md §5.8). The engine still knows the value; it marks the attack so the app can
 * hide it.
 */
import { describe, expect, it } from "vitest";
import type { BossDefinition } from "./definitions";
import { createGame } from "./game";
import { previewAttacks } from "./preview";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARDS,
  eventsOfType,
  run,
} from "./testing/fixtures";

const ATTACKS: BossDefinition["attacks"] = [
  { name: "Shadow Strike", value: 6, secret: true, copies: 4 },
  { name: "Plain Hit", value: 3, copies: 4 },
];

function fight(attacks = ATTACKS) {
  const boss = bossWith({ attacks });
  return run(
    createGame({ boss, cards: CARDS, seed: "secret" }),
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight" },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

describe("a secret attack", () => {
  it("is planned with its real value but marked secret", () => {
    const { state, events } = fight();
    const planned = eventsOfType(events, "attackPlanned");
    expect(planned.length).toBe(2);
    for (const event of planned) {
      const secret = event.name === "Shadow Strike";
      expect(event.value).toBe(secret ? 6 : 3);
      expect(event.secret).toBe(secret ? true : undefined);
      expect(state.plannedAttacks[event.heroId]?.secret).toBe(secret ? true : undefined);
    }
  });

  it("is marked secret in next round's preview too", () => {
    const { state } = fight([{ name: "Shadow Strike", value: 6, secret: true, copies: 8 }]);
    const preview = Object.values(previewAttacks(state)).filter((next) => next !== null);
    expect(preview).toHaveLength(2);
    for (const next of preview)
      expect(next).toEqual({ name: "Shadow Strike", value: 6, secret: true });
  });
});
