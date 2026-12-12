/**
 * Locked attacks: an attack marked `locked` is left out of the boss's attack deck until an
 * ability unlocks it, and `lockAttacks` takes attacks out again. The original app starts most
 * bosses with about 4 attacks and switches the rest on and off with its `EnDisableShieldOrAttack`
 * trigger action (docs/ANALYSIS.md §5.8).
 */
import { describe, expect, it } from "vitest";
import type { AbilityAction, BossAbilityDefinition, BossDefinition } from "./definitions";
import { createGame } from "./game";
import { fullAttackDeck } from "./round";
import type { GameState } from "./state";
import {
  addDwarfWarrior,
  addHalflingMage,
  bossWith,
  CARDS,
  eventsOfType,
  run,
  toNextRound,
} from "./testing/fixtures";

const ATTACKS: BossDefinition["attacks"] = [
  { name: "Jab", value: 1 },
  { name: "Kick", value: 2, copies: 2 },
  { name: "Slam", value: 3 },
  { name: "Fury", value: 7, locked: true },
  { name: "Doom", value: 9, locked: true, copies: 2 },
];

function bossWithAbility(
  then: AbilityAction[],
  when: BossAbilityDefinition["when"] = { on: "roundStart", round: 2 },
) {
  return bossWith({ attacks: ATTACKS, abilities: [{ name: "Wakes Up", when, then }] });
}

function fight(boss: BossDefinition) {
  return run(
    createGame({ boss, cards: CARDS, seed: "locked" }),
    addDwarfWarrior,
    addHalflingMage,
    { type: "startFight" },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

const names = (boss: BossDefinition, cards: readonly number[]) =>
  cards.map((index) => boss.attacks[index]?.name);

/** Deck and discard together are always the whole unlocked attack deck. */
function expectDeckWhole(state: GameState, boss: BossDefinition) {
  const all = [...state.boss.attackDeck, ...state.boss.attackDiscard].sort();
  expect(all).toEqual(fullAttackDeck(boss, false, state.boss.lockedAttacks).sort());
}

describe("locked attacks", () => {
  it("are left out of the attack deck at the start", () => {
    const boss = bossWith({ attacks: ATTACKS });
    let { state } = fight(boss);
    expect(state.boss.lockedAttacks).toEqual(["Fury", "Doom"]);
    const seen: string[] = [];
    for (let round = 1; round <= 6; round++) {
      seen.push(...Object.values(state.plannedAttacks).map((planned) => planned.name));
      const cards = [...state.boss.attackDeck, ...state.boss.attackDiscard];
      expect(names(boss, cards)).not.toContain("Fury");
      expect(names(boss, cards)).not.toContain("Doom");
      expectDeckWhole(state, boss);
      state = toNextRound(state).state;
    }
    expect(seen).not.toContain("Fury");
    expect(seen).not.toContain("Doom");
  });

  it("join the deck when an ability unlocks them, with every copy", () => {
    const boss = bossWithAbility([{ do: "unlockAttacks", attacks: ["Doom"] }]);
    const first = fight(boss);
    expect(eventsOfType(first.events, "attacksUnlocked")).toEqual([]);
    const { state, events } = toNextRound(first.state);
    expect(eventsOfType(events, "attacksUnlocked")).toEqual([
      { type: "attacksUnlocked", names: ["Doom"] },
    ]);
    expect(state.boss.lockedAttacks).toEqual(["Fury"]);
    const doom = boss.attacks.findIndex((attack) => attack.name === "Doom");
    expect(state.boss.attackDeck.filter((index) => index === doom)).toHaveLength(2);
    expectDeckWhole(state, boss);
  });

  it("can be locked again, which takes them out of the deck and the discard", () => {
    const boss = bossWithAbility([{ do: "lockAttacks", attacks: ["Kick", "Slam"] }]);
    const { state, events } = toNextRound(fight(boss).state);
    expect(eventsOfType(events, "attacksLocked")).toEqual([
      { type: "attacksLocked", names: ["Kick", "Slam"] },
    ]);
    expect(state.boss.lockedAttacks).toEqual(["Fury", "Doom", "Kick", "Slam"]);
    expectDeckWhole(state, boss);
    let later = state;
    for (let round = 3; round <= 6; round++) {
      later = toNextRound(later).state;
      for (const planned of Object.values(later.plannedAttacks)) expect(planned.name).toBe("Jab");
    }
  });

  it("an attack already planned this round still hits when it is locked", () => {
    const boss = bossWithAbility([{ do: "lockAttacks", attacks: ["Jab", "Kick"] }]);
    const { state, events } = toNextRound(fight(boss).state);
    const planned = eventsOfType(events, "attackPlanned").map((event) => event.name);
    expect(Object.values(state.plannedAttacks).map((p) => p.name)).toEqual(planned);
  });

  it("never locks the boss's last open attack", () => {
    const boss = bossWithAbility([{ do: "lockAttacks", attacks: ["Jab", "Kick", "Slam"] }]);
    const { state, events } = toNextRound(fight(boss).state);
    expect(eventsOfType(events, "attacksLocked")).toEqual([
      { type: "attacksLocked", names: ["Jab", "Kick"] },
    ]);
    expect(state.boss.lockedAttacks).toEqual(["Fury", "Doom", "Jab", "Kick"]);
    expect(toNextRound(state).state.status).toBe("fighting");
  });

  it("start again from the true form's own locked attacks when the boss unmasks", () => {
    const boss = bossWith({
      attacks: ATTACKS,
      trueForm: {
        name: "True Self",
        attacks: [
          { name: "Claw", value: 4, copies: 2 },
          { name: "Ruin", value: 8, locked: true },
        ],
      },
      abilities: [
        { name: "Unmask", when: { on: "roundStart", round: 2 }, then: [{ do: "unmask" }] },
      ],
    });
    const { state } = toNextRound(fight(boss).state);
    expect(state.boss.lockedAttacks).toEqual(["Ruin"]);
    expect([...state.boss.attackDeck].sort()).toEqual([0, 0]);
  });

  it("does nothing for attacks that are already open, or already locked", () => {
    const boss = bossWithAbility([
      { do: "unlockAttacks", attacks: ["Jab"] },
      { do: "lockAttacks", attacks: ["Fury"] },
    ]);
    const { state, events } = toNextRound(fight(boss).state);
    expect(eventsOfType(events, "attacksUnlocked")).toEqual([]);
    expect(eventsOfType(events, "attacksLocked")).toEqual([]);
    expect(state.boss.lockedAttacks).toEqual(["Fury", "Doom"]);
  });
});
