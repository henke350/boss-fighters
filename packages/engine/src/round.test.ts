import { describe, expect, it } from "vitest";
import { createGame, dispatch } from "./game";
import { ROUND_PHASES } from "./state";
import {
  addDwarfWarrior,
  addHalflingMage,
  addTrollRogue,
  bossWith,
  CARDS,
  confirm,
  DUMMY_BOSS,
  eventsOfType,
  fightInActionPhase,
  pass,
  passUntilAttackPhase,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

describe("round sequence (rulebook p. 6–8)", () => {
  it("has 7 phases in rulebook order (p. 6)", () => {
    expect(ROUND_PHASES).toEqual([
      "planning",
      "shield",
      "action",
      "attack",
      "status",
      "discard",
      "draw",
    ]);
  });

  it("round 1: plans attacks, skips the shield phase, then waits for a starting hero (p. 6)", () => {
    const game = createGame({ boss: DUMMY_BOSS, cards: CARDS, seed: 1 });
    const { state, events } = run(game, addDwarfWarrior, addHalflingMage, { type: "startFight" });
    expect(eventsOfType(events, "phaseStarted").map((e) => e.phase)).toEqual([
      "planning",
      "action",
    ]);
    expect(state.boss.shields).toBeNull();
    expect(state.prompt).toEqual({ kind: "chooseStartingHero" });
  });

  it("plans exactly one boss attack per hero (p. 6)", () => {
    const { state, events } = fightInActionPhase();
    expect(eventsOfType(events, "attackPlanned").map((e) => e.heroId)).toEqual([
      "hero-1",
      "hero-2",
    ]);
    expect(state.plannedAttacks["hero-1"]).toEqual({
      name: "Slam",
      value: 5,
      effects: [{ status: "poison", amount: 2 }],
    });
  });

  it("the same seed and commands always give the same game", () => {
    const play = (seed: string) => {
      const game = createGame({ boss: DUMMY_BOSS, cards: CARDS, seed });
      return run(game, addDwarfWarrior, addHalflingMage, { type: "startFight" }).events;
    };
    expect(play("same")).toEqual(play("same"));
  });

  it("reshuffles the attack deck when it runs out, and uses every attack", () => {
    let { state } = fightInActionPhase(DUMMY_BOSS);
    const seen = new Set<string>();
    for (let round = 0; round < 6; round++) {
      Object.values(state.plannedAttacks).forEach((a) => seen.add(a.name));
      state = toNextRound(state).state;
    }
    expect(seen).toEqual(new Set(["Swipe", "Toxic Swipe"]));
    expect(state.round).toBe(7);
  });

  it("the attack deck never gains or loses cards, even when smaller than the group", () => {
    const boss = bossWith({
      attacks: [
        { name: "A", value: 1 },
        { name: "B", value: 2 },
      ],
    });
    let { state } = fightInActionPhase(boss, [addTrollRogue]); // 3 heroes, 2 attack cards
    for (let round = 0; round < 5; round++) {
      const all = [...state.boss.attackDeck, ...state.boss.attackDiscard].sort();
      expect(all).toEqual([0, 1]);
      state = toNextRound(state).state;
    }
  });

  it("from round 2 the boss receives its shields in phase 2 (p. 8)", () => {
    const { state } = fightInActionPhase(DUMMY_BOSS);
    const { state: round2, events } = toNextRound(state);
    expect(events).toContainEqual({ type: "roundStarted", round: 2 });
    expect(events).toContainEqual({
      type: "shieldsRaised",
      shields: { melee: 3, ranged: 5, magic: 7 },
    });
    expect(round2.boss.shields).toEqual({ melee: 3, ranged: 5, magic: 7 });
  });

  it("shields can grow with the group: perExtraHero for each hero above two (our rule)", () => {
    const boss = bossWith({
      shields: { fromRound: 2, values: { melee: 3, ranged: 5, magic: 7 }, perExtraHero: 2 },
    });
    const pair = toNextRound(fightInActionPhase(boss).state).state;
    expect(pair.boss.shields).toEqual({ melee: 3, ranged: 5, magic: 7 });
    const trio = toNextRound(fightInActionPhase(boss, [addTrollRogue]).state).state;
    expect(trio.boss.shields).toEqual({ melee: 5, ranged: 7, magic: 9 });
  });

  it("after the Action phase: attack, status, discard and draw each wait for the check mark", () => {
    const { state } = fightInActionPhase();
    const atAttack = passUntilAttackPhase(state).state;
    expect(atAttack.prompt).toEqual({ kind: "confirm", phase: "attack" });
    const phases = [];
    let current = atAttack;
    for (let i = 0; i < 4; i++) {
      current = run(current, confirm).state;
      phases.push(current.prompt.kind === "confirm" ? current.prompt.phase : current.prompt.kind);
    }
    expect(phases).toEqual(["status", "discard", "draw", "chooseStartingHero"]);
    expect(current.round).toBe(2);
  });

  it("the check mark is refused while heroes still have actions", () => {
    const { state } = fightInActionPhase();
    expect(rejectionOf(state, confirm)).toBe("wrongTime");
  });

  it("giving up loses the fight (p. 10), after which play stops", () => {
    const { state } = fightInActionPhase();
    const { state: lost, events } = run(state, { type: "giveUp" });
    expect(lost.status).toBe("lost");
    expect(events).toContainEqual({ type: "lost", round: 1 });
    expect(rejectionOf(lost, pass)).toBe("wrongTime");
  });

  it("never mutates the previous state", () => {
    const { state } = fightInActionPhase();
    const snapshot = JSON.stringify(state);
    dispatch(state, pass);
    dispatch(state, { type: "giveUp" });
    expect(JSON.stringify(state)).toBe(snapshot);
  });

  it("a boss without shields never has a shield phase", () => {
    const { state } = fightInActionPhase(bossWith({ shields: undefined }));
    const { events } = toNextRound(state);
    expect(eventsOfType(events, "phaseStarted").map((e) => e.phase)).not.toContain("shield");
  });
});

describe("Attack phase (rulebook p. 7–8)", () => {
  it("each hero takes their planned attack, named, with its additional effect", () => {
    const { state } = fightInActionPhase();
    const { events } = passUntilAttackPhase(state);
    const poison = [{ status: "poison", amount: 2 }];
    expect(eventsOfType(events, "heroHit")).toEqual([
      { type: "heroHit", heroId: "hero-1", attack: "Slam", damage: 5, effects: poison },
      { type: "heroHit", heroId: "hero-2", attack: "Slam", damage: 5, effects: poison },
    ]);
  });
});
