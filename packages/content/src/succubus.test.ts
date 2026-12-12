/**
 * The Succubus, our charming boss: a scripted fight that checks her boss file with the
 * practice deck.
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
const succubus = boss("succubus");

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
    createGame({ boss: definition, cards: PRACTICE_CARDS, seed: "roses" }),
    { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
    { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
    { type: "startFight", difficulty },
    start,
  ).state;
}

describe("scripted fight: Succubus", () => {
  it("charms the hero who hurt her most, and that hero's first hit heals her", () => {
    // Round 1: Ben deals the most damage (4 against 3): 50 → 43.
    let state = run(fight(succubus), play(CARD.ironClub), play(CARD.fireBolt)).state;
    expect(state.boss.life).toBe(43);

    // Round 2: she blows Ben a kiss.
    const round2 = nextRound(state);
    state = round2.state;
    expect(round2.events).toContainEqual({ type: "heroCharmed", heroId: "hero-2" });
    expect(state.heroes.map((h) => h.charmed)).toEqual([false, true]);
    expect(state.boss.position).toBe("ground");

    // Ana's club hits the melee shield; Ben's fire bolt heals her and leaves the shield alone.
    const magic = state.boss.shields?.magic;
    const club = run(state, play(CARD.ironClub));
    const hits = run(club.state, play(CARD.fireBolt));
    expect(hits.events).toContainEqual({
      type: "charmedHit",
      heroId: "hero-2",
      amount: 4,
      healed: 4,
      life: club.state.boss.life + 4,
    });
    expect(hits.state.boss.shields?.magic).toBe(magic);
    expect(hits.state.heroes[1]?.charmed).toBe(false);
  });

  it("plays hard to get below half life, swoops down, and stays down once heartbroken", () => {
    const small: BossDefinition = { ...succubus, life: { base: 12 }, shields: undefined };
    // Round 1: 12 → 5, below half.
    let state = run(fight(small), play(CARD.ironClub), play(CARD.fireBolt)).state;

    const round2 = nextRound(state);
    expect(round2.events).toContainEqual({ type: "bossTookOff" });
    // Her takeoff warning comes before the kiss, so its voice line is the one spoken.
    const names = round2.events.flatMap((e) => (e.type === "abilityTriggered" ? [e.name] : []));
    expect(names).toEqual(["Hard to Get", "Blown Kiss"]);
    expect(round2.state.boss.position).toBe("air");

    const round3 = nextRound(round2.state);
    expect(round3.events).toContainEqual({ type: "bossLanded", forGood: false });
    expect(round3.state.boss.position).toBe("ground");

    const round4 = nextRound(round3.state);
    expect(round4.state.boss.position).toBe("air");

    // An arrow takes her to 2 of 12: heartbroken, she lands for good and enrages.
    const arrow = run(round4.state, play(CARD.longBow));
    expect(arrow.events).toContainEqual({ type: "bossLanded", forGood: true });
    expect(arrow.state.boss.enraged).toBe(true);
    expect(arrow.state.boss.grounded).toBe(true);

    // No more flying, and no more kisses once she is enraged.
    state = arrow.state;
    const later = [];
    for (let round = 5; round <= 6; round++) {
      const next = nextRound(state);
      later.push(...next.events);
      state = next.state;
    }
    expect(state.boss.position).toBe("ground");
    expect(later.filter((e) => e.type === "heroCharmed")).toEqual([]);
    expect(later.filter((e) => e.type === "bossTookOff")).toEqual([]);
  });
});
