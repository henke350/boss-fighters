/**
 * Old Starnose, our burrowing boss, plus the new tricks of the Golem (Glowing Rune) and the
 * Wyvern (Inferno): scripted fights that check the boss files with the practice deck.
 */
import {
  createGame,
  dispatch,
  type BossDefinition,
  type Command,
  type GameEvent,
  type GameState,
} from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";

function boss(id: string): BossDefinition {
  const found = BUILT_IN_BOSSES.find((b) => b.id === id);
  if (!found) throw new Error(`${id} missing`);
  return found;
}
const starnose = boss("old-starnose");

const CARD = {
  orc: 9001,
  gnome: 9002,
  guardian: 9011,
  sorcerer: 9012,
  ironClub: 9101, // melee attack 3
  longBow: 9103, //  ranged attack 3
  fireBolt: 9105, // magic attack 4
};

function run(state: GameState, ...commands: Command[]) {
  const events: GameEvent[] = [];
  for (const command of commands) {
    const result = dispatch(state, command);
    expect(result.events[0], JSON.stringify(command)).not.toMatchObject({ type: "rejected" });
    events.push(...result.events);
    state = result.state;
  }
  return { state, events };
}

const play = (cardId: number): Command => ({ type: "playCard", cardId });
const pass: Command = { type: "pass" };
const confirm: Command = { type: "confirm" };
const start: Command = { type: "chooseStartingHero", heroId: "hero-1" };

/** Pass every action left, then finish the round and start the next one. */
function nextRound(state: GameState) {
  const events: GameEvent[] = [];
  while (state.prompt.kind === "action") {
    const step = run(state, pass);
    events.push(...step.events);
    state = step.state;
  }
  const rest = run(state, confirm, confirm, confirm, confirm, start);
  return { state: rest.state, events: [...events, ...rest.events] };
}

function fight(definition: BossDefinition, difficulty: 0 | 1 = 1): GameState {
  return run(
    createGame({ boss: definition, cards: PRACTICE_CARDS, seed: "meadow" }),
    { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
    { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
    { type: "startFight", difficulty },
    start,
  ).state;
}

describe("scripted fight: Old Starnose", () => {
  it("hunts its attacker, burrows so arrows hit tunnel ticks, and erupts under its prey", () => {
    // Round 1: Ben deals the most damage (4 against 3).
    let state = run(fight(starnose), play(CARD.ironClub), play(CARD.fireBolt)).state;

    // Round 2: Ben is hunted, and Old Starnose digs down with a tick per hero.
    const round2 = nextRound(state);
    state = round2.state;
    expect(round2.events).toContainEqual(
      expect.objectContaining({ type: "preyHunted", heroId: "hero-2" }),
    );
    expect(round2.events).toContainEqual({ type: "bossBurrowed" });
    expect(state.boss.position).toBe("underground");
    expect(state.boss.guards.map((g) => g.life)).toEqual([3, 3]);

    // An arrow hits a tick, not the mole; magic still reaches it. Ben deals more again.
    const life = state.boss.life;
    state = run(state, play(CARD.longBow), play(CARD.fireBolt)).state;
    expect(state.boss.guards.map((g) => g.life)).toEqual([0, 3]);
    expect(state.boss.life).toBe(life);
    expect(state.boss.shields?.magic).toBe(0);

    // Round 3: it erupts, the ticks go with it, and its prey's attack is 2 stronger.
    const round3 = nextRound(state);
    expect(round3.state.boss.position).toBe("ground");
    expect(round3.events).toContainEqual({ type: "bossEmerged", forGood: false });
    expect(round3.state.boss.guards).toEqual([]);
    expect(round3.state.heroes.map((h) => h.hunted)).toEqual([false, true]);
    expect(round3.events).toContainEqual(
      expect.objectContaining({ type: "attackStrengthened", heroId: "hero-2", by: 2 }),
    );
  });

  it("bursts out for good when cornered and never digs again", () => {
    const small: BossDefinition = { ...starnose, life: { base: 4 }, shields: undefined };
    let state = nextRound(fight(small)).state;
    expect(state.boss.position).toBe("underground");

    // 4 → 1 is below 25%: Choking Dust and The Meadow Caves In both go off.
    const hit = run(state, play(CARD.ironClub));
    expect(hit.events).toContainEqual({ type: "bossEmerged", forGood: true });
    expect(hit.events.filter((e) => e.type === "statusChanged")).not.toHaveLength(0);
    expect(hit.state.boss.grounded).toBe(true);
    expect(hit.state.boss.enraged).toBe(true);

    state = hit.state;
    for (let round = 3; round <= 5; round++) state = nextRound(state).state;
    expect(state.round).toBe(5);
    expect(state.boss.position).toBe("ground");
  });
});

describe("new tricks of the other bosses", () => {
  it("Training Golem: a glowing rune from round 2", () => {
    const round1 = fight(boss("training-golem"));
    expect(round1.boss.weakSpot).toBeNull();
    const round2 = nextRound(round1);
    expect(round2.events.filter((e) => e.type === "weakSpotChosen")).toHaveLength(1);
    expect(round2.state.boss.weakSpot?.bonus).toBe(2);
  });

  it("Ash Wyvern: charges its Inferno in round 4", () => {
    let state = fight(boss("ash-wyvern"));
    for (let round = 2; round <= 3; round++) state = nextRound(state).state;
    expect(state.boss.charge).toBeNull();
    const round4 = nextRound(state);
    expect(round4.events).toContainEqual(
      expect.objectContaining({ type: "chargeStarted", name: "Inferno", rounds: 2 }),
    );
    expect(round4.state.boss.charge?.name).toBe("Inferno");
  });
});
