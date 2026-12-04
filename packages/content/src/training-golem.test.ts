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
  it("two heroes bring it to 0 life in round 3 and defuse its core", () => {
    let { state } = run(
      createGame({ boss: golem, cards: PRACTICE_CARDS, seed: "golem-1" }),
      { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
      { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
      // Advanced: factor 0.8 + 1 × 0.225 ≈ 1, so attacks and shields are as written.
      { type: "startFight", difficulty: 1 },
    );
    expect(state.boss.life).toBe(48); // 4 + 22 per hero

    // Round 1: no shields yet, so all damage hits the golem directly.
    const r1 = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-1" },
      play(CARD.ironClub), //   Ana: 3 -> 45
      play(CARD.warCry), //     Ben: support after a melee attack: 3 -> 42
      play(CARD.fireBolt), //   Ana: 4 -> 38
      play(CARD.arcaneEcho), // Ben: 3 -> 35
      play(CARD.towerShield),
      { type: "chooseHero", heroId: "hero-2" }, // Ana protects Ben
      play(CARD.longBow), //    Ben: 3 -> 32
    );
    state = r1.state;
    expect(state.boss.life).toBe(32);
    expect(state.phase).toBe("attack");
    expect(state.boss.shields).toBeNull();

    // Attack, Status, Discard, Draw, then round 2 with shields melee 4 / ranged 3 / magic 5.
    ({ state } = run(state, confirm, confirm, confirm, confirm));
    expect(state.round).toBe(2);
    expect(state.boss.shields).toEqual({ melee: 4, ranged: 3, magic: 5 });

    // Round 2: break the melee shield, then keep hitting with melee.
    const round2 = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-2" },
      play(CARD.ironClub), // shield 4 -> 1
      play(CARD.warCry), //   shield 1 -> 0, 2 overflow -> 30
      play(CARD.ironClub), // 27
      play(CARD.warCry), //   24: half life, Cracked Core gives every shield 1
      play(CARD.ironClub), // shield 1 -> 0, 2 overflow -> 22
      play(CARD.warCry), //   19
    );
    state = round2.state;
    expect(round2.events).toContainEqual({ type: "shieldBroken", damageType: "melee" });
    expect(round2.events).toContainEqual({
      type: "abilityTriggered",
      index: 0,
      name: "Cracked Core",
    });
    expect(state.boss.shields).toEqual({ melee: 0, ranged: 4, magic: 6 });
    expect(state.boss.life).toBe(19);

    // Round 3: the Glowing Rune marks melee (+2 per hit with this seed), and its life runs out.
    ({ state } = run(state, confirm, confirm, confirm, confirm));
    expect(state.boss.weakSpot).toEqual({ type: "melee", bonus: 2 });
    const round3 = run(
      state,
      { type: "chooseStartingHero", heroId: "hero-2" },
      play(CARD.ironClub), // 5: shield 4 -> 0, 1 overflow -> 18
      play(CARD.warCry), //   13
      play(CARD.ironClub), // 8
      play(CARD.warCry), //   3
      play(CARD.ironClub), // 0: Core Meltdown instead of the win
    );
    expect(round3.state.status).toBe("fighting");
    // The core: 6 life per hero, exploding for 6 in the second Attack phase.
    expect(round3.state.boss.lastStand).toMatchObject({
      kind: "meltdown",
      life: 12,
      roundsLeft: 2,
      damage: 6,
    });
    expect(round3.state.boss.shields).toBeNull();
    expect(round3.state.boss.weakSpot).toBeNull();

    // No shields and no rune on the core: every card counts as written.
    const core = run(
      round3.state,
      play(CARD.warCry), //   12 -> 9
      confirm, //             Attack phase: no attacks, the countdown drops to 1
      confirm,
      confirm,
      confirm,
      { type: "chooseStartingHero", heroId: "hero-1" },
      play(CARD.ironClub), // 6
      play(CARD.warCry), //   3
      play(CARD.ironClub), // 0: defused
    );
    expect(core.events.filter((event) => event.type === "heroHit")).toHaveLength(0);
    expect(core.events).toContainEqual({ type: "meltdownTick", roundsLeft: 1 });
    expect(core.events).toContainEqual({ type: "coreDefused" });
    expect(core.state.status).toBe("won");
    expect(core.events.at(-1)).toEqual({ type: "won", round: 4 });
  });
});
