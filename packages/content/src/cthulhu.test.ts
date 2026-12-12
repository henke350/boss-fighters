/**
 * Cthulhu dives (our rule): a scripted fight that checks bosses/cthulhu.boss.json with the
 * practice deck. Under water only magic reaches him; melee and ranged hit his tentacles, and the
 * tentacles still standing grab heroes.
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

const found = BUILT_IN_BOSSES.find((b) => b.id === "cthulhu");
if (!found) throw new Error("Cthulhu missing");
const cthulhu: BossDefinition = found;

const CARD = {
  orc: 9001,
  gnome: 9002,
  guardian: 9011,
  sorcerer: 9012,
  ironClub: 9101, // melee attack 3
  longBow: 9103, //  ranged attack 3
  fireBolt: 9105, // magic attack 4
  arcaneEcho: 9106, // magic support 3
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
const endOfRound: Command[] = [confirm, confirm, confirm, confirm, start];
/** Pass every action left, then finish the round and start the next one. */
function nextRound(state: GameState) {
  const events: GameEvent[] = [];
  while (state.prompt.kind === "action") {
    const step = run(state, pass);
    events.push(...step.events);
    state = step.state;
  }
  const rest = run(state, ...endOfRound);
  return { state: rest.state, events: [...events, ...rest.events] };
}

function fight(boss = cthulhu, difficulty: 0 | 1 = 1): GameState {
  return run(
    createGame({ boss, cards: PRACTICE_CARDS, seed: "rlyeh" }),
    { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
    { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
    { type: "startFight", difficulty },
    start,
  ).state;
}

describe("scripted fight: Cthulhu dives", () => {
  it("dives in round 2, tentacles take the blows and grab, and he surfaces with a surge", () => {
    let state = nextRound(fight()).state;
    expect(state.round).toBe(2);
    expect(state.boss.position).toBe("water");
    expect(state.boss.guards.map((g) => g.life)).toEqual([4, 4]);

    // Melee and ranged hit the tentacles, not Cthulhu or his shields.
    const life = state.boss.life;
    const shields = state.boss.shields;
    state = run(state, play(CARD.ironClub), play(CARD.longBow)).state;
    expect(state.boss.guards.map((g) => g.life)).toEqual([0, 2]);
    expect(state.boss.life).toBe(life);
    expect(state.boss.shields).toEqual(shields);

    // The one tentacle left grabs a hero at the Attack phase.
    const round3 = nextRound(state);
    expect(round3.events.filter((e) => e.type === "heroGrabbed")).toHaveLength(1);
    expect(round3.state.boss.position).toBe("ground");
    expect(round3.events).toContainEqual({ type: "guardsSank", count: 1 });
    expect(round3.events.filter((e) => e.type === "attackStrengthened")).toHaveLength(2);
    expect(round3.state.heroes.map((h) => h.actionsLeft).sort()).toEqual([2, 3]);
  });

  it("rises for good when the stars are right, even from under water", () => {
    // Life 6: a fire bolt breaks the magic shield (3 at Beginners) and takes 1; the support's 3
    // bring him to 2 of 6, below 35%.
    let state = nextRound(fight({ ...cthulhu, life: { base: 6 } }, 0)).state;
    expect(state.boss.position).toBe("water");
    const hit = run(state, play(CARD.fireBolt), play(CARD.arcaneEcho));
    expect(hit.state.boss.life).toBe(2);
    expect(hit.state.boss.position).toBe("ground");
    expect(hit.state.boss.grounded).toBe(true);
    expect(hit.state.boss.guards).toEqual([]);
    // Beyond Comprehension: from here the app hides his numbers.
    expect(hit.state.boss.veiled).toBe(true);
    expect(hit.events).toContainEqual({ type: "bossVeiled" });

    state = hit.state;
    for (let round = 3; round <= 5; round++) state = nextRound(state).state;
    expect(state.round).toBe(5);
    expect(state.boss.position).toBe("ground");
  });
});
