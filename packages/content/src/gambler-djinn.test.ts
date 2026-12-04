/**
 * The Gambler Djinn, our wheel-spinning boss: a scripted fight that checks his boss file with the
 * practice deck.
 */
import {
  createGame,
  dispatch,
  WHEEL_RESULTS,
  type Command,
  type GameEvent,
  type GameState,
} from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";

const djinn = BUILT_IN_BOSSES.find((boss) => boss.id === "gambler-djinn");
if (!djinn) throw new Error("gambler-djinn missing");

const CARD = { orc: 9001, gnome: 9002, guardian: 9011, sorcerer: 9012 };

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

function fight(): GameState {
  return run(
    createGame({ boss: djinn!, cards: PRACTICE_CARDS, seed: "dice" }),
    { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
    { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
    { type: "startFight", difficulty: 1 },
    start,
  ).state;
}

describe("scripted fight: Gambler Djinn", () => {
  it("has 46 life against two heroes and no wheel in round 1", () => {
    const state = fight();
    expect(state.boss.life).toBe(46);
    expect(state.boss.wheel).toBeNull();
  });

  it("spins the wheel every round from round 2, and the heroes may spin again once", () => {
    let state = fight();
    for (let round = 2; round <= 5; round++) {
      const next = nextRound(state);
      state = next.state;
      const spins = next.events.filter((event) => event.type === "wheelSpun");
      expect(spins, `round ${round}`).toHaveLength(1);
      expect(WHEEL_RESULTS).toContain(state.boss.wheel?.result);
    }
    const again = run(state, { type: "respinWheel" });
    expect(again.state.boss.wheel).toMatchObject({ respun: true, settled: true });
  });

  it("is enraged from round 6 and then keeps the worse of two spins", () => {
    let state = fight();
    let events: GameEvent[] = [];
    for (let round = 2; round <= 6; round++) ({ state, events } = nextRound(state));
    expect(state.boss.enraged).toBe(true);
    const spin = events.find((event) => event.type === "wheelSpun");
    expect(spin).toHaveProperty("discarded");
  });
});
