/**
 * A scripted fight against the Training Golem with the practice deck, checked step by step.
 * This proves a boss file goes all the way from JSON through the engine.
 */
import { createGame, dispatch, type Command, type GameEvent, type GameState } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "./index";

const golem = BUILT_IN_BOSSES.find((b) => b.id === "training-golem");
if (!golem) throw new Error("Training Golem missing");

const CARD = {
  orc: 9001,
  gnome: 9002,
  guardian: 9011,
  sorcerer: 9012,
  ironClub: 9101, //    melee attack 3
  warCry: 9102, //      melee support 3
  longBow: 9103, //     ranged attack 3
  fireBolt: 9105, //    magic attack 4
  arcaneEcho: 9106, //  magic support 3
  towerShield: 9107, // protection 3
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
const confirm: Command = { type: "confirm" };

describe("scripted fight: Training Golem", () => {
  it("two heroes defeat it in round 2", () => {
    let { state } = run(
      createGame({ boss: golem, cards: PRACTICE_CARDS, seed: "golem-1" }),
      { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
      { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
      // Advanced: factor 0.8 + 1 × 0.225 ≈ 1, so attacks and shields are as written.
      { type: "startFight", difficulty: 1 },
    );
    expect(state.boss.life).toBe(28); // 20 + 4 per hero

    // Round 1: no shields yet, so all damage hits the golem directly.
    const r1 = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-1" },
      play(CARD.ironClub), //   Ana: 3 -> 25
      play(CARD.warCry), //     Ben: support after a melee attack: 3 -> 22
      play(CARD.fireBolt), //   Ana: 4 -> 18
      play(CARD.arcaneEcho), // Ben: 3 -> 15
      play(CARD.towerShield),
      { type: "chooseHero", heroId: "hero-2" }, // Ana protects Ben
      play(CARD.longBow), //    Ben: 3 -> 12
    );
    state = r1.state;
    const round1 = r1.events;
    expect(state.boss.life).toBe(12);
    expect(state.phase).toBe("attack");
    // Below half life (14 of 28), Cracked Core fired once and gave every shield 1.
    expect(round1).toContainEqual({ type: "abilityTriggered", index: 0, name: "Cracked Core" });
    expect(state.boss.shields).toEqual({ melee: 1, ranged: 1, magic: 1 });

    // Attack, Status, Discard, Draw, then round 2 with shields melee 4 / ranged 3 / magic 5.
    ({ state } = run(state, confirm, confirm, confirm, confirm));
    expect(state.round).toBe(2);
    expect(state.boss.shields).toEqual({ melee: 4, ranged: 3, magic: 5 });

    // Round 2: break the melee shield, then keep hitting with melee.
    const round2 = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-2" },
      play(CARD.ironClub), // shield 4 -> 1
      play(CARD.warCry), //   shield 1 -> 0, 2 overflow -> 10
      play(CARD.ironClub), // 7
      play(CARD.warCry), //   4
      play(CARD.ironClub), // 1
      play(CARD.warCry), //   0: won
    );
    expect(round2.events).toContainEqual({ type: "shieldBroken", damageType: "melee" });
    expect(round2.state.status).toBe("won");
    expect(round2.events.at(-1)).toEqual({ type: "won", round: 2 });
  });
});
