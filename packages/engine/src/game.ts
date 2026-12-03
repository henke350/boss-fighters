/**
 * Engine contract: the game is a pure function.
 *
 *   dispatch(state, command) -> { state, events }
 *
 * The UI sends commands (a card was scanned, the players pressed confirm, ...) and plays the
 * returned events as animations and sounds. The engine never touches the screen.
 *
 * M0 only covers the round/phase cycle. Heroes, the boss, cards and abilities arrive in M1.
 */
import { seedRng, type RngState } from "./rng";

/** The 7 phases of a round, in order (rulebook p. 6). */
export const ROUND_PHASES = [
  "planning", // 1: boss plans one attack per hero
  "shield", //   2: boss receives shields (skipped in round 1, rulebook p. 6)
  "action", //   3: heroes take 3 actions each
  "attack", //   4: boss attacks resolve
  "status", //   5: status effects such as Poison
  "discard", //  6: discard played cards and hand cards over the limit
  "draw", //     7: draw up to the hand limit
] as const;

export type RoundPhase = (typeof ROUND_PHASES)[number];

export interface GameState {
  readonly round: number;
  readonly phase: RoundPhase;
  readonly rng: RngState;
}

export type Command = { readonly type: "confirm" };

export type GameEvent =
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "phaseStarted"; readonly round: number; readonly phase: RoundPhase };

export interface DispatchResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

export interface NewGameOptions {
  readonly seed: number | string;
}

/** A new game starts at round 1, phase 1. */
export function createGame(options: NewGameOptions): GameState {
  return { round: 1, phase: "planning", rng: seedRng(options.seed) };
}

/** Phases the app skips in a given round. */
function isSkipped(phase: RoundPhase, round: number): boolean {
  return phase === "shield" && round === 1;
}

/** Apply one command. Never mutates `state`. */
export function dispatch(state: GameState, command: Command): DispatchResult {
  switch (command.type) {
    case "confirm":
      return advancePhase(state);
  }
}

function advancePhase(state: GameState): DispatchResult {
  const events: GameEvent[] = [];
  let { round } = state;
  let index = ROUND_PHASES.indexOf(state.phase);

  do {
    index++;
    if (index === ROUND_PHASES.length) {
      index = 0;
      round++;
      events.push({ type: "roundStarted", round });
    }
  } while (isSkipped(ROUND_PHASES[index] as RoundPhase, round));

  const phase = ROUND_PHASES[index] as RoundPhase;
  events.push({ type: "phaseStarted", round, phase });
  return { state: { ...state, round, phase }, events };
}
