/**
 * The Ash Wyvern, our flying boss: a scripted fight that checks it flies and lands as written in
 * bosses/ash-wyvern.boss.json, using the practice deck.
 */
import { createGame, dispatch, type Command, type GameEvent, type GameState } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";

const wyvern = BUILT_IN_BOSSES.find((b) => b.id === "ash-wyvern");
if (!wyvern) throw new Error("Ash Wyvern missing");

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

function rejection(state: GameState, command: Command) {
  const first = dispatch(state, command).events[0];
  return first?.type === "rejected" ? first.reason : undefined;
}

const play = (cardId: number): Command => ({ type: "playCard", cardId });
const pass: Command = { type: "pass" };
const confirm: Command = { type: "confirm" };
const start: Command = { type: "chooseStartingHero", heroId: "hero-1" };
/** Two heroes, three actions each: pass the whole Action phase, then the rest of the round. */
const restOfRound: Command[] = [
  pass,
  pass,
  pass,
  pass,
  pass,
  pass,
  confirm,
  confirm,
  confirm,
  confirm,
];

describe("scripted fight: Ash Wyvern", () => {
  it("flies in odd rounds, lands in even ones, and an arrow can bring it down", () => {
    let state = run(
      createGame({ boss: wyvern, cards: PRACTICE_CARDS, seed: "crag" }),
      { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
      { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
      { type: "startFight", difficulty: 1 },
      start,
    ).state;

    // Round 1: in the air. Melee is refused; magic works.
    expect(state.boss.position).toBe("air");
    expect(rejection(state, play(CARD.ironClub))).toBe("outOfReach");
    state = run(state, play(CARD.fireBolt)).state;

    // Round 2: landed. Melee hits the melee shield.
    state = run(
      state,
      pass,
      pass,
      pass,
      pass,
      pass,
      confirm,
      confirm,
      confirm,
      confirm,
      start,
    ).state;
    expect(state.round).toBe(2);
    expect(state.boss.position).toBe("ground");
    // The melee shield is drawn from its pool; the Iron Club takes 3 off it.
    const melee = state.boss.shields?.melee ?? 0;
    expect(run(state, play(CARD.ironClub)).state.boss.shields?.melee).toBe(melee - 3);

    // Round 3: flying again, until a Long Bow breaks the ranged shield (3) and tears its wing.
    state = run(state, ...restOfRound, start).state;
    expect(state.round).toBe(3);
    expect(state.boss.position).toBe("air");
    const shot = run(state, play(CARD.longBow));
    expect(shot.events).toContainEqual({ type: "abilityTriggered", index: 2, name: "Wing Torn" });
    expect(shot.state.boss.position).toBe("ground");
    expect(rejection(shot.state, play(CARD.ironClub))).toBeUndefined();
  });

  it("can't fly again once its wings are broken", () => {
    const weak = { ...wyvern, life: { base: 8 } };
    let state = run(
      createGame({ boss: weak, cards: PRACTICE_CARDS, seed: "crag" }),
      { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
      { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
      { type: "startFight" },
      start,
    ).state;
    // Round 1, no shields yet: 8 → 4 → 1, below 25%: Broken Wings.
    const hit = run(state, play(CARD.fireBolt), play(CARD.longBow));
    expect(hit.events).toContainEqual({ type: "bossLanded", forGood: true });
    state = run(hit.state, pass, pass, pass, pass, confirm, confirm, confirm, confirm, start).state;
    const round3 = run(state, ...restOfRound, start);
    expect(round3.state.round).toBe(3);
    expect(round3.state.boss.position).toBe("ground");
    expect(round3.events).not.toContainEqual(expect.objectContaining({ name: "Takes Wing" }));
  });
});
