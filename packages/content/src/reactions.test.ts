/**
 * Boss reactions (our rule, docs/superpowers/specs/2026-12-05-boss-reactions-design.md): each boss
 * answers one kind of card the heroes play. Scripted fights against the real boss files with the
 * practice deck.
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

const CARD = {
  orc: 9001,
  gnome: 9002,
  guardian: 9011,
  sorcerer: 9012,
  ironClub: 9101, //     melee attack 3
  longBow: 9103, //      ranged attack 3
  fireBolt: 9105, //     magic attack 4
  towerShield: 9107, //  protection 3
  healingHerbs: 9109, // heal 3, a hero of choice
  scavenge: 9110, //     draw 2
  wardSigil: 9114, //    cancels the boss's next reaction
  healingDraught: 9201, // item: heal 8, a hero of choice
};

function boss(id: string): BossDefinition {
  const found = BUILT_IN_BOSSES.find((b) => b.id === id);
  if (!found) throw new Error(`${id} missing`);
  return found;
}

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

/** Play a card; when it asks for a hero, pick hero-1. */
function playCard(state: GameState, cardId: number) {
  const played = run(state, play(cardId));
  if (played.state.prompt.kind !== "chooseHero") {
    return played;
  }
  const chosen = run(played.state, { type: "chooseHero", heroId: "hero-1" });
  return { state: chosen.state, events: [...played.events, ...chosen.events] };
}

function nextRound(state: GameState): GameState {
  while (state.prompt.kind === "action") state = run(state, pass).state;
  return run(state, confirm, confirm, confirm, confirm, start).state;
}

function fight(id: string): GameState {
  return run(
    createGame({ boss: boss(id), cards: PRACTICE_CARDS, seed: "react" }),
    { type: "addHero", name: "Ana", heroCardId: CARD.orc, classCardId: CARD.guardian },
    { type: "addHero", name: "Ben", heroCardId: CARD.gnome, classCardId: CARD.sorcerer },
    { type: "startFight", difficulty: 1 },
    start,
  ).state;
}

const fired = (events: readonly GameEvent[], name: string) =>
  events.some((e) => e.type === "abilityTriggered" && e.name === name);

const attackOn = (state: GameState, heroId: string) => state.plannedAttacks[heroId]?.value ?? 0;

describe("every boss reacts to the heroes", () => {
  it("each built-in boss has at least one reaction to a played card", () => {
    for (const b of BUILT_IN_BOSSES) {
      expect(
        (b.abilities ?? []).some((a) => a.when.on === "cardPlayed"),
        b.id,
      ).toBe(true);
    }
  });
});

describe("Training Golem: Stone Recoil", () => {
  it("hurts a hero who hits the stone in melee while the melee shield is up", () => {
    const state = nextRound(fight("training-golem"));
    expect(state.boss.shields?.melee).toBeGreaterThan(0);
    const { events } = playCard(state, CARD.ironClub);
    expect(fired(events, "Stone Recoil")).toBe(true);
    expect(events).toContainEqual({ type: "heroDamaged", heroId: "hero-1", amount: 1 });
  });

  it("does not fire once the melee shield is broken, or for other damage types", () => {
    let state = nextRound(fight("training-golem"));
    const ranged = playCard(state, CARD.longBow);
    expect(fired(ranged.events, "Stone Recoil")).toBe(false);
    state = {
      ...ranged.state,
      boss: { ...ranged.state.boss, shields: { melee: 0, ranged: 1, magic: 1 } },
    };
    expect(fired(playCard(state, CARD.ironClub).events, "Stone Recoil")).toBe(false);
  });
});

describe("Ash Wyvern: Dive at the Archer", () => {
  it("sets an archer on fire while it flies, not once it has landed", () => {
    const flying = fight("ash-wyvern");
    expect(flying.boss.position).toBe("air");
    const shot = playCard(flying, CARD.longBow);
    expect(fired(shot.events, "Dive at the Archer")).toBe(true);
    expect(shot.state.heroes[0]?.statuses.fire).toBe(1);

    const landed = nextRound(flying);
    expect(landed.boss.position).toBe("ground");
    expect(fired(playCard(landed, CARD.longBow).events, "Dive at the Archer")).toBe(false);
  });

  it("does not answer magic in the air", () => {
    expect(fired(playCard(fight("ash-wyvern"), CARD.fireBolt).events, "Dive at the Archer")).toBe(
      false,
    );
  });
});

describe("Old Starnose: Smells Fresh Blood", () => {
  it("raises its attack on a hero who heals, once per round", () => {
    const state = fight("old-starnose");
    const before = attackOn(state, "hero-1");
    const healed = playCard(state, CARD.healingHerbs);
    expect(fired(healed.events, "Smells Fresh Blood")).toBe(true);
    expect(attackOn(healed.state, "hero-1")).toBe(before + 2);
    // Turns go round the table: hero-2 passes, then hero-1 heals again in the same round.
    const again = playCard(run(healed.state, pass).state, CARD.healingHerbs);
    expect(fired(again.events, "Smells Fresh Blood")).toBe(false);
    expect(attackOn(again.state, "hero-1")).toBe(before + 2);
  });
});

describe("Succubus: Spurned", () => {
  it("weakens a hero's Protection by 2, once per hero per round, and again next round", () => {
    const state = fight("succubus");
    const before = attackOn(state, "hero-1");
    const blocked = playCard(state, CARD.towerShield);
    expect(fired(blocked.events, "Spurned")).toBe(true);
    expect(blocked.events).toContainEqual({
      type: "cardWeakened",
      heroId: "hero-1",
      cardId: CARD.towerShield,
      amount: 2,
    });
    // The Tower Shield's 3 Protection, 2 weaker: it blocks only 1.
    expect(attackOn(blocked.state, "hero-1")).toBe(before - 1);
    const twice = playCard(run(blocked.state, pass).state, CARD.towerShield);
    expect(fired(twice.events, "Spurned")).toBe(false);
    // The second Tower Shield of the round blocks its full 3.
    expect(attackOn(twice.state, "hero-1")).toBe(before - 1 - 3);

    const next = nextRound(blocked.state);
    expect(fired(playCard(next, CARD.towerShield).events, "Spurned")).toBe(true);
  });
});

describe("Gambler Djinn: No Card Counting!", () => {
  it("grows every shield when a hero draws cards", () => {
    const state = nextRound(fight("gambler-djinn"));
    const shields = state.boss.shields;
    if (!shields) throw new Error("no shields in round 2");
    const drawn = playCard(state, CARD.scavenge);
    expect(fired(drawn.events, "No Card Counting!")).toBe(true);
    expect(drawn.state.boss.shields).toEqual({
      melee: shields.melee + 1,
      ranged: shields.ranged + 1,
      magic: shields.magic + 1,
    });
  });
});

describe("Glutton Cube: Shiny!", () => {
  it("paralyses a hero who uses an item, but not for a hand card", () => {
    const state = fight("glutton-cube");
    const used = playCard(state, CARD.healingDraught);
    expect(fired(used.events, "Shiny!")).toBe(true);
    expect(used.state.heroes[0]?.statuses.paralysis).toBe(1);
    expect(fired(playCard(state, CARD.towerShield).events, "Shiny!")).toBe(false);
  });
});

describe("Anti-Boss-3000 cancels a reaction", () => {
  it("a Ward Sigil stops the Succubus from answering the next Protection", () => {
    const warded = playCard(fight("succubus"), CARD.wardSigil);
    const blocked = playCard(warded.state, CARD.towerShield);
    expect(fired(blocked.events, "Spurned")).toBe(false);
    expect(blocked.events.some((e) => e.type === "abilityBlocked" && e.name === "Spurned")).toBe(
      true,
    );
  });
});
