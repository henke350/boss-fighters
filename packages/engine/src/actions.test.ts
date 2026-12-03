import { describe, expect, it } from "vitest";
import { createGame } from "./game";
import {
  addDwarfWarrior,
  addHalflingMage,
  addTrollRogue,
  bossWith,
  CARD,
  CARDS,
  choose,
  confirm,
  DUMMY_BOSS,
  eventsOfType,
  fightInActionPhase,
  pass,
  passUntilAttackPhase,
  play,
  rejectionOf,
  run,
  toNextRound,
} from "./testing/fixtures";

describe("turns in the Action phase (rulebook p. 6)", () => {
  it("a starting hero must be chosen before cards can be played", () => {
    const game = createGame({ boss: bossWith(), cards: CARDS, seed: 1 });
    const { state } = run(game, addDwarfWarrior, addHalflingMage, { type: "startFight" });
    expect(rejectionOf(state, play(CARD.meleeAttack3))).toBe("wrongTime");
  });

  it("turns go clockwise from the starting hero, one action per turn, 3 each", () => {
    const game = createGame({ boss: bossWith(), cards: CARDS, seed: 1 });
    const { state, events } = run(game, addDwarfWarrior, addHalflingMage, addTrollRogue, {
      type: "startFight",
    });
    const started = run(state, { type: "chooseStartingHero", heroId: "hero-2" });
    const rest = passUntilAttackPhase(started.state);
    const order = eventsOfType([...events, ...started.events, ...rest.events], "turnStarted").map(
      (e) => e.heroId.replace("hero-", ""),
    );
    expect(order.join("")).toBe("231231231");
  });

  it("the Action phase ends when every hero has used their actions (p. 7)", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = passUntilAttackPhase(state);
    expect(eventsOfType(events, "passed")).toHaveLength(6);
    expect(after.phase).toBe("attack");
  });

  it("the white dots count down: actionsLeft is reported at each turn", () => {
    const { state } = fightInActionPhase();
    const { events } = run(state, pass, pass);
    expect(eventsOfType(events, "turnStarted")).toEqual([
      { type: "turnStarted", heroId: "hero-2", actionsLeft: 3 },
      { type: "turnStarted", heroId: "hero-1", actionsLeft: 2 },
    ]);
  });

  it("refuses Hero/Class cards and unknown ids without using up an action", () => {
    const { state } = fightInActionPhase();
    expect(rejectionOf(state, play(CARD.dwarf))).toBe("notAnActionCard");
    expect(rejectionOf(state, play(4242))).toBe("unknownCard");
    expect(state.heroes[0]?.actionsLeft).toBe(3);
  });
});

describe("Attacks and boss shields (rulebook p. 6, 8)", () => {
  it("in round 1 there are no shields, so an Attack hits the boss directly", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = run(state, play(CARD.meleeAttack3));
    expect(after.boss.life).toBe(27);
    expect(events).toContainEqual({ type: "bossDamaged", amount: 3, source: "melee", life: 27 });
  });

  it("damage first goes into the shield of the same type (p. 8)", () => {
    const round2 = toNextRound(fightInActionPhase(DUMMY_BOSS).state).state;
    const { state, events } = run(round2, play(CARD.rangedAttack4));
    expect(state.boss.shields?.ranged).toBe(1);
    expect(state.boss.life).toBe(30);
    expect(events).toContainEqual({
      type: "shieldDamaged",
      damageType: "ranged",
      amount: 4,
      remaining: 1,
    });
  });

  it("other shields are not affected", () => {
    const round2 = toNextRound(fightInActionPhase(DUMMY_BOSS).state).state;
    const { state } = run(round2, play(CARD.rangedAttack4));
    expect(state.boss.shields).toEqual({ melee: 3, ranged: 1, magic: 7 });
  });

  it("damage beyond a breaking shield carries on to the boss (default)", () => {
    const round2 = toNextRound(fightInActionPhase(DUMMY_BOSS).state).state;
    // melee shield 3, then a second melee 3: first breaks it exactly, second hits the boss
    const { state, events } = run(round2, play(CARD.meleeAttack3), play(CARD.meleeAttack3));
    expect(events).toContainEqual({ type: "shieldBroken", damageType: "melee" });
    expect(state.boss.life).toBe(27);
  });

  it("overflow past a breaking shield also reaches the boss within one hit", () => {
    const boss = bossWith({
      shields: { fromRound: 1, values: { melee: 1, ranged: 5, magic: 7 } },
    });
    const { state } = fightInActionPhase(boss);
    const { state: after } = run(state, play(CARD.meleeAttack3));
    expect(after.boss.life).toBe(28);
  });

  it("with discardOverkill, damage beyond the breaking shield is lost", () => {
    const boss = bossWith({
      shields: { fromRound: 1, values: { melee: 1, ranged: 5, magic: 7 }, discardOverkill: true },
    });
    const { state } = fightInActionPhase(boss);
    const { state: after, events } = run(state, play(CARD.meleeAttack3));
    expect(after.boss.life).toBe(30);
    expect(events).toContainEqual({ type: "overkillDiscarded", damageType: "melee", amount: 2 });
  });

  it("shields are renewed at full value every round", () => {
    const round2 = toNextRound(fightInActionPhase(DUMMY_BOSS).state).state;
    const hit = run(round2, play(CARD.meleeAttack3)).state;
    const round3 = toNextRound(hit).state;
    expect(round3.boss.shields).toEqual({ melee: 3, ranged: 5, magic: 7 });
  });

  it("random damage stays within its range and is repeatable (Meteor Shower style, p. 11)", () => {
    const { state } = fightInActionPhase();
    const first = run(state, play(CARD.meteor)).events;
    const again = run(state, play(CARD.meteor)).events;
    const hits = eventsOfType(first, "bossDamaged");
    expect(hits).toHaveLength(3);
    hits.forEach((h) => expect(h.amount).toBeGreaterThanOrEqual(1));
    hits.forEach((h) => expect(h.amount).toBeLessThanOrEqual(3));
    expect(again).toEqual(first);
  });

  it("the fight is won the moment the boss reaches 0 life (p. 6)", () => {
    const { state } = fightInActionPhase(bossWith({ life: { base: 5 } }));
    const { state: after, events } = run(state, play(CARD.meleeAttack3), play(CARD.meleeAttack3));
    expect(after.status).toBe("won");
    expect(after.boss.life).toBe(0);
    expect(after.prompt).toEqual({ kind: "none" });
    expect(events.at(-1)).toEqual({ type: "won", round: 1 });
    expect(rejectionOf(after, play(CARD.meleeAttack3))).toBe("wrongTime");
  });
});

describe("Supports (rulebook p. 6)", () => {
  it("a Support with no earlier Attack of its type this round does nothing", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = run(state, play(CARD.meleeSupport3));
    expect(after.boss.life).toBe(30);
    expect(events).toContainEqual({ type: "supportFailed", heroId: "hero-1", damageType: "melee" });
  });

  it("works after an Attack of the same type by any hero, including another player", () => {
    const { state } = fightInActionPhase();
    const { state: after } = run(state, play(CARD.meleeAttack3), play(CARD.meleeSupport3));
    expect(after.boss.life).toBe(24);
  });

  it("an Attack of a different type does not enable it", () => {
    const { state } = fightInActionPhase();
    const { state: after } = run(state, play(CARD.rangedAttack4), play(CARD.meleeSupport3));
    expect(after.boss.life).toBe(26);
  });

  it("Supports are not Attacks, so a Support never enables another Support", () => {
    const { state } = fightInActionPhase();
    const withMagic = run(state, play(CARD.hasteMagic2), pass).state; // magic attack + haste
    expect(withMagic.attackTypesPlayed).toEqual(["magic"]);
    const { state: after } = run(state, play(CARD.meleeSupport3), play(CARD.meleeSupport3));
    expect(after.boss.life).toBe(30);
  });

  it("the record of played Attacks resets every round", () => {
    const { state } = fightInActionPhase(bossWith({ shields: undefined }));
    const attacked = run(state, play(CARD.meleeAttack3)).state;
    const round2 = toNextRound(attacked).state;
    const { events } = run(round2, play(CARD.meleeSupport3));
    expect(eventsOfType(events, "supportFailed")).toHaveLength(1);
  });
});

describe("Protection (rulebook p. 7–8)", () => {
  it("asks which hero to protect, then reduces that hero's boss attack", () => {
    const { state } = fightInActionPhase();
    const asked = run(state, play(CARD.protection3));
    expect(asked.state.prompt).toEqual({
      kind: "chooseHero",
      heroId: "hero-1",
      reason: "protection",
    });
    const { state: after, events } = run(asked.state, choose("hero-2"));
    expect(after.plannedAttacks["hero-2"]?.value).toBe(2);
    expect(events).toContainEqual({ type: "attackReduced", heroId: "hero-2", by: 3, remaining: 2 });
    expect(after.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });

  it("can target yourself (p. 7)", () => {
    const { state } = fightInActionPhase();
    const { state: after } = run(state, play(CARD.protection3), choose("hero-1"));
    expect(after.plannedAttacks["hero-1"]?.value).toBe(2);
  });

  it("never reduces an attack below 0", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = run(
      state,
      play(CARD.pact), // protection 5
      choose("hero-1"),
      play(CARD.protection3),
      choose("hero-1"),
    );
    expect(after.plannedAttacks["hero-1"]?.value).toBe(0);
    expect(eventsOfType(events, "attackReduced").at(-1)).toEqual({
      type: "attackReduced",
      heroId: "hero-1",
      by: 0,
      remaining: 0,
    });
  });

  it("the card's remaining effects resolve after the choice", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = run(state, play(CARD.pact), choose("hero-2"));
    expect(events).toContainEqual({
      type: "instruction",
      heroId: "hero-1",
      kind: "loseHealth",
      amount: 2,
      target: "self",
    });
    const strike = run(after, play(CARD.shieldThenStrike), choose("hero-1"));
    expect(strike.state.boss.life).toBe(28);
  });

  it("other commands are refused while a choice is pending", () => {
    const { state } = fightInActionPhase();
    const asked = run(state, play(CARD.protection3)).state;
    expect(rejectionOf(asked, play(CARD.meleeAttack3))).toBe("wrongTime");
    expect(rejectionOf(asked, choose("hero-9"))).toBe("unknownHero");
  });

  it("an attack reduced to 0 deals no damage and no additional effect (p. 8)", () => {
    const { state } = fightInActionPhase();
    const protectedState = run(state, play(CARD.pact), choose("hero-1")).state;
    const { events } = passUntilAttackPhase(protectedState);
    expect(events).toContainEqual({ type: "heroUnharmed", heroId: "hero-1" });
    expect(eventsOfType(events, "heroHit").map((e) => e.heroId)).toEqual(["hero-2"]);
  });

  it("a partly reduced attack still hits, with its additional effect (p. 8)", () => {
    const { state } = fightInActionPhase();
    const reduced = run(state, play(CARD.protection3), choose("hero-1")).state;
    const { events } = passUntilAttackPhase(reduced);
    expect(eventsOfType(events, "heroHit")[0]).toEqual({
      type: "heroHit",
      heroId: "hero-1",
      attack: "Slam",
      damage: 2,
      effects: [{ status: "poison", amount: 2 }],
    });
  });
});

describe("Lightning, Heal, Draw (rulebook p. 7)", () => {
  it("Lightning gives the same hero an extra action immediately after the current one", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = run(state, play(CARD.hasteMagic2));
    expect(events).toContainEqual({ type: "extraActions", heroId: "hero-1", actions: 1 });
    expect(after.prompt).toEqual({ kind: "action", heroId: "hero-1" });
    // After the extra action, play passes on as normal.
    expect(run(after, pass).state.prompt).toEqual({ kind: "action", heroId: "hero-2" });
  });

  it("Lightning on a hero's last action still grants the extra action", () => {
    const { state } = fightInActionPhase();
    const lastAction = run(state, pass, pass, pass, pass).state; // hero-1 now has 1 action left
    const { state: after } = run(lastAction, play(CARD.hasteMagic2));
    expect(after.prompt).toEqual({ kind: "action", heroId: "hero-1" });
    expect(after.heroes[0]?.actionsLeft).toBe(1);
  });

  it("Heal and Draw become instructions for the table; nothing changes in the app", () => {
    const { state } = fightInActionPhase();
    const { state: after, events } = run(state, play(CARD.healSelf2), play(CARD.drawAll1));
    expect(eventsOfType(events, "instruction")).toEqual([
      { type: "instruction", heroId: "hero-1", kind: "heal", amount: 2, target: "self" },
      { type: "instruction", heroId: "hero-2", kind: "draw", amount: 1, target: "all" },
    ]);
    expect(after.boss.life).toBe(30);
  });
});

describe("Poison on the boss (rulebook p. 8, 11)", () => {
  it("deals 1 damage per token in every Status phase", () => {
    const { state } = fightInActionPhase();
    const poisoned = run(state, play(CARD.poisonBlade), play(CARD.poisonBlade)).state;
    expect(poisoned.boss.poison).toBe(2);
    const atAttack = passUntilAttackPhase(poisoned).state;
    const { state: afterStatus, events } = run(atAttack, confirm);
    expect(events).toContainEqual({ type: "bossDamaged", amount: 2, source: "poison", life: 28 });
    // Poison stays for the rest of the fight (p. 8).
    const round2 = run(afterStatus, confirm, confirm, confirm, {
      type: "chooseStartingHero",
      heroId: "hero-1",
    }).state;
    const status2 = run(passUntilAttackPhase(round2).state, confirm).state;
    expect(status2.boss.life).toBe(26);
  });

  it("can finish the boss off", () => {
    const { state } = fightInActionPhase(bossWith({ life: { base: 1 } }));
    const poisoned = run(state, play(CARD.poisonBlade)).state;
    const { state: after } = run(passUntilAttackPhase(poisoned).state, confirm);
    expect(after.status).toBe("won");
  });
});
