/**
 * The Gambler Djinn, our dice-rolling boss: a scripted fight that checks his boss file with the
 * practice deck.
 */
import { createGame, dispatch, type Command, type GameEvent, type GameState } from "@bfc/engine";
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
  it("has 46 life against two heroes and no dice in round 1", () => {
    const state = fight();
    expect(state.boss.life).toBe(46);
    expect(state.boss.dice).toBeNull();
  });

  it("stakes his life on one last die: back with 5 life per hero on a 1 or 2", () => {
    expect(djinn.lastStand).toEqual({
      kind: "lastRoll",
      returnFaces: 2,
      returnLifePerHero: 5,
    });
  });

  it("offers the dice every round from round 2", () => {
    let state = fight();
    for (let round = 2; round <= 5; round++) {
      const next = nextRound(state);
      state = next.state;
      const offers = next.events.filter((event) => event.type === "diceOffered");
      expect(offers, `round ${round}`).toHaveLength(1);
      expect(state.boss.dice).toMatchObject({ pot: 0, open: true });
    }
  });

  it("a roll either grows the pot or busts, and a pot can be cashed in", () => {
    let state = nextRound(fight()).state;
    const life = state.boss.life;
    const rolled = run(state, { type: "rollDice" });
    state = rolled.state;
    if (state.boss.dice?.bust) {
      expect(state.boss.dice).toMatchObject({ pot: 0, open: false });
      return;
    }
    expect(state.boss.dice?.pot).toBe(2);
    expect(run(state, { type: "cashInDice" }).state.boss.life).toBe(life - 2);
  });

  it("is enraged from round 6 and then doubles the stakes", () => {
    let state = fight();
    for (let round = 2; round <= 6; round++) ({ state } = nextRound(state));
    expect(state.boss.enraged).toBe(true);
    const rolled = run(state, { type: "rollDice" });
    const dice = rolled.state.boss.dice;
    if (dice?.bust) {
      const stronger = rolled.events.filter((event) => event.type === "attackStrengthened");
      for (const event of stronger) expect(event).toMatchObject({ by: 4 });
    } else {
      expect(dice?.pot).toBe(4);
    }
  });
});
