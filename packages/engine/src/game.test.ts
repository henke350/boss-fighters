import { describe, expect, it } from "vitest";
import { createGame, dispatch, ROUND_PHASES, type GameState } from "./game";

const confirm = (state: GameState) => dispatch(state, { type: "confirm" });

describe("round and phase cycle", () => {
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

  it("starts in round 1, planning phase", () => {
    const game = createGame({ seed: 1 });
    expect(game.round).toBe(1);
    expect(game.phase).toBe("planning");
  });

  it("skips the shield phase in round 1 (p. 6)", () => {
    const { state, events } = confirm(createGame({ seed: 1 }));
    expect(state.phase).toBe("action");
    expect(events).toEqual([{ type: "phaseStarted", round: 1, phase: "action" }]);
  });

  it("starts round 2 after the draw phase and then has a shield phase (p. 8)", () => {
    let state = createGame({ seed: 1 });
    const phases: string[] = [];
    for (let i = 0; i < 8; i++) {
      state = confirm(state).state;
      phases.push(`${state.round}:${state.phase}`);
    }
    expect(phases).toEqual([
      "1:action",
      "1:attack",
      "1:status",
      "1:discard",
      "1:draw",
      "2:planning",
      "2:shield",
      "2:action",
    ]);
  });

  it("emits roundStarted before the first phase of a new round", () => {
    let state = createGame({ seed: 1 });
    for (let i = 0; i < 5; i++) state = confirm(state).state; // now 1:draw
    expect(confirm(state).events).toEqual([
      { type: "roundStarted", round: 2 },
      { type: "phaseStarted", round: 2, phase: "planning" },
    ]);
  });

  it("never mutates the previous state", () => {
    const before = createGame({ seed: 1 });
    const snapshot = JSON.parse(JSON.stringify(before)) as GameState;
    confirm(before);
    expect(before).toEqual(snapshot);
  });
});
