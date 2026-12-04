/**
 * The Glutton Cube, our card-swallowing boss: a scripted fight that checks his boss file with the
 * practice deck.
 */
import { createGame, dispatch, type Command, type GameEvent, type GameState } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";

const cube = BUILT_IN_BOSSES.find((boss) => boss.id === "glutton-cube");
if (!cube) throw new Error("glutton-cube missing");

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
    createGame({ boss: cube!, cards: PRACTICE_CARDS, seed: "cube" }),
    { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
    { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
    { type: "startFight", difficulty: 1 },
    start,
  ).state;
}

describe("scripted fight: Glutton Cube", () => {
  it("has 50 life against two heroes and holds nothing", () => {
    const state = fight();
    expect(state.boss.life).toBe(50);
    expect(state.boss.cube).toMatchObject({ swallowed: [], engulfed: null });
  });

  it("has no melee shield, and shields on ranged and magic from round 2", () => {
    const { state } = nextRound(fight());
    expect(state.boss.shields).toMatchObject({ melee: 0 });
    expect(state.boss.shields?.ranged).toBeGreaterThan(0);
    expect(state.boss.shields?.magic).toBeGreaterThan(0);
  });

  it("swallows a hero in round 3, who then takes acid in the Attack phase", () => {
    let state = nextRound(fight()).state;
    const round3 = nextRound(state);
    state = round3.state;
    expect(round3.events.filter((event) => event.type === "heroEngulfed")).toHaveLength(1);
    const inside = state.boss.cube?.engulfed;
    expect(inside).toMatchObject({ dealt: 0 });
    const round4 = nextRound(state);
    expect(round4.events.filter((event) => event.type === "engulfBurn")).toEqual([
      { type: "engulfBurn", heroId: inside?.heroId, damage: inside?.damage },
    ]);
  });
});
