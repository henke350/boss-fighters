/**
 * Cthulhu, our second boss: a scripted fight that checks its abilities work as written in
 * bosses/cthulhu.boss.json, using the practice deck.
 */
import { createGame, dispatch, type Command, type GameEvent, type GameState } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";

const cthulhu = BUILT_IN_BOSSES.find((b) => b.id === "cthulhu");
if (!cthulhu) throw new Error("Cthulhu missing");

const CARD = {
  orc: 9001,
  gnome: 9002,
  guardian: 9011,
  sorcerer: 9012,
  ironClub: 9101, //   melee attack 3
  warCry: 9102, //     melee support 3
  fireBolt: 9105, //   magic attack 4
  arcaneEcho: 9106, // magic support 3
  wardSigil: 9114, //  blocks the boss's next reaction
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
const triggered = (events: GameEvent[]) =>
  events.flatMap((e) => (e.type === "abilityTriggered" ? [e.name] : []));

describe("scripted fight: Cthulhu", () => {
  it("whispers, curses casters, regrows tentacles, and a ward blocks it", () => {
    const start = run(
      createGame({ boss: cthulhu, cards: PRACTICE_CARDS, seed: "rlyeh" }),
      { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
      { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
      { type: "startFight", difficulty: 1 },
    );
    let state = start.state;
    expect(state.boss.life).toBe(52); // 36 + 8 per hero
    expect(triggered(start.events)).toEqual(["The Sleeper Stirs"]);

    // Round 1. Magic draws the boss's gaze: the caster gets a curse. The ward blocks the next one.
    const round1 = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-1" },
      play(CARD.fireBolt), //   Ana: 4 -> 48, Eldritch Backlash curses Ana
      play(CARD.wardSigil), //  Ben
      play(CARD.arcaneEcho), // Ana: 3 -> 45, Eldritch Backlash is blocked
      pass,
      pass,
      pass,
    );
    state = round1.state;
    expect(state.boss.life).toBe(45);
    expect(triggered(round1.events)).toEqual(["Eldritch Backlash"]);
    expect(round1.events).toContainEqual({
      type: "abilityBlocked",
      index: 3,
      name: "Eldritch Backlash",
    });
    expect(round1.events).toContainEqual({
      type: "statusChanged",
      heroId: "hero-1",
      status: "curse",
      change: 1,
      total: 1,
    });

    // Round 2: Ana's curse is turned over, shields go up, and a bad dream causes Panic.
    const round2 = run(state, confirm, confirm, confirm, confirm);
    state = round2.state;
    expect(round2.events).toContainEqual(
      expect.objectContaining({ type: "cursesRevealed", heroId: "hero-1" }),
    );
    expect(state.boss.shields).toEqual({ melee: 6, ranged: 3, magic: 4 });
    expect(triggered(round2.events)).toEqual(["Dreams of R'lyeh"]);
    expect(state.heroes.reduce((n, h) => n + h.statuses.panic, 0)).toBeGreaterThanOrEqual(1);

    // Breaking the melee shield makes the tentacles regrow: the boss heals 3.
    const hits = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-1" },
      play(CARD.ironClub), // shield 6 -> 3
      play(CARD.warCry), //   shield 3 -> 0, broken: heal 3 -> 48
    );
    expect(triggered(hits.events)).toEqual(["Tentacles Regrow"]);
    expect(hits.state.boss.life).toBe(48);
  });

  it("rises enraged with harder shields at half life", () => {
    let state = run(
      createGame({ boss: cthulhu, cards: PRACTICE_CARDS, seed: "stars" }),
      { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
      { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
      { type: "startFight", difficulty: 1 },
      { type: "chooseStartingHero", heroId: "hero-1" },
    ).state;
    // Bring life to 29 by hand (52 is too much for one round of practice cards), then hit once.
    state = { ...state, boss: { ...state.boss, life: 29 } };
    const { state: after, events } = run(state, play(CARD.ironClub)); // 29 -> 26 (50% = 26)
    expect(triggered(events)).toEqual(["The Stars Are Right"]);
    expect(after.boss.enraged).toBe(true);
    expect(after.boss.shields).toEqual({ melee: 2, ranged: 2, magic: 2 });
    // Enraged: this round's attacks are already 2 stronger.
    expect(events.filter((e) => e.type === "attackStrengthened")).toHaveLength(2);
  });
});
