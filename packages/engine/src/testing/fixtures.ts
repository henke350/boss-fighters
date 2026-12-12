/**
 * Test data: invented cards and a dummy boss. Not original game content; where a number comes
 * from a rulebook example, the page is noted.
 */
import { expect } from "vitest";
import type { BossDefinition, CardCatalog, CardDefinition } from "../definitions";
import { createGame, dispatch } from "../game";
import type { Command, GameEvent } from "../messages";
import type { GameState } from "../state";

export const CARD = {
  // Hero/Class cards
  dwarf: 101, // 14 health, 5 cards: rulebook p. 4 / p. 6 example
  halfling: 102,
  troll: 103,
  elf: 104,
  warrior: 201, // 10 health, 1 card: rulebook p. 4 / p. 6 example
  mage: 202,
  rogue: 203,
  druid: 204,
  // Action cards
  meleeAttack3: 1,
  meleeSupport3: 2,
  rangedAttack4: 3,
  protection3: 4,
  hasteMagic2: 5,
  healSelf2: 6,
  meteor: 7,
  poisonBlade: 8,
  drawAll1: 9,
  pact: 10,
  shieldThenStrike: 11,
  magicSupport3: 12,
  antiBoss: 13,
  // Items (invented names; rules from p. 9, 13)
  potion: 301,
  charm: 302,
  bag: 303,
} as const;

const cardList: CardDefinition[] = [
  { id: CARD.dwarf, name: "Test Dwarf", kind: "hero", health: 14, handSize: 5 },
  { id: CARD.halfling, name: "Test Halfling", kind: "hero", health: 11, handSize: 6 },
  { id: CARD.troll, name: "Test Troll", kind: "hero", health: 16, handSize: 4 },
  { id: CARD.elf, name: "Test Elf", kind: "hero", health: 14, handSize: 5 },
  { id: CARD.warrior, name: "Test Warrior", kind: "class", health: 10, handSize: 1 },
  { id: CARD.mage, name: "Test Mage", kind: "class", health: 7, handSize: 2 },
  { id: CARD.rogue, name: "Test Rogue", kind: "class", health: 10, handSize: 1 },
  { id: CARD.druid, name: "Test Druid", kind: "class", health: 7, handSize: 2 },
  {
    id: CARD.meleeAttack3,
    name: "Club",
    kind: "action",
    effects: [{ kind: "attack", damageType: "melee", amount: 3 }],
  },
  {
    id: CARD.meleeSupport3,
    name: "Battle Cry",
    kind: "action",
    effects: [{ kind: "support", damageType: "melee", amount: 3 }],
  },
  {
    id: CARD.rangedAttack4,
    name: "Long Shot",
    kind: "action",
    effects: [{ kind: "attack", damageType: "ranged", amount: 4 }],
  },
  {
    id: CARD.protection3,
    name: "Buckler",
    kind: "action",
    effects: [{ kind: "protection", amount: 3 }],
  },
  {
    id: CARD.hasteMagic2,
    name: "Spark",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "magic", amount: 2 },
      { kind: "haste", actions: 1 },
    ],
  },
  {
    id: CARD.healSelf2,
    name: "Herb",
    kind: "action",
    effects: [{ kind: "heal", amount: 2, target: "self" }],
  },
  {
    id: CARD.meteor,
    name: "Hail of Stones",
    kind: "action",
    effects: [
      { kind: "attack", damageType: "melee", amount: { random: [1, 3] } },
      { kind: "attack", damageType: "ranged", amount: { random: [1, 3] } },
      { kind: "attack", damageType: "magic", amount: { random: [1, 3] } },
    ],
  },
  {
    id: CARD.poisonBlade,
    name: "Venom Dart",
    kind: "action",
    effects: [{ kind: "poisonBoss", amount: 1 }],
  },
  {
    id: CARD.drawAll1,
    name: "Rally",
    kind: "action",
    effects: [{ kind: "draw", amount: 1, target: "all" }],
  },
  {
    id: CARD.pact,
    name: "Blood Oath",
    kind: "action",
    effects: [
      { kind: "protection", amount: 5 },
      { kind: "loseHealth", amount: 2 },
    ],
  },
  {
    id: CARD.shieldThenStrike,
    name: "Guard and Strike",
    kind: "action",
    effects: [
      { kind: "protection", amount: 2 },
      { kind: "attack", damageType: "melee", amount: 2 },
    ],
  },
  {
    id: CARD.magicSupport3,
    name: "Focus",
    kind: "action",
    effects: [{ kind: "support", damageType: "magic", amount: 3 }],
  },
  {
    id: CARD.antiBoss,
    name: "Jammer",
    kind: "action",
    effects: [{ kind: "blockReaction" }],
  },
  {
    id: CARD.potion,
    name: "Test Tonic",
    kind: "item",
    usesPerHero: 1,
    effects: [{ kind: "heal", amount: 8, target: "chosen" }],
  },
  { id: CARD.charm, name: "Test Clover", kind: "item", effects: [{ kind: "playTopCard" }] },
  {
    id: CARD.bag,
    name: "Test Satchel",
    kind: "item",
    effects: [{ kind: "cureStatus", amount: 2 }],
  },
];

export const CARDS: CardCatalog = Object.fromEntries(cardList.map((c) => [c.id, c]));

/** A training-dummy boss: no shields in round 1, shields from round 2 (rulebook p. 6, 8). */
export const DUMMY_BOSS: BossDefinition = {
  id: "test-dummy",
  name: "Test Dummy",
  life: { base: 30 },
  attacks: [
    { name: "Swipe", value: 4, copies: 2 },
    { name: "Toxic Swipe", value: 4, effects: [{ status: "poison", amount: 2 }] },
  ],
  shields: { fromRound: 2, values: { melee: 3, ranged: 5, magic: 7 } },
};

/** A boss whose every attack is the same, so tests know exactly what each hero faces. */
export function bossWith(overrides: Partial<BossDefinition> = {}): BossDefinition {
  return {
    ...DUMMY_BOSS,
    attacks: [{ name: "Slam", value: 5, effects: [{ status: "poison", amount: 2 }] }],
    ...overrides,
  };
}

export interface Run {
  readonly state: GameState;
  readonly events: GameEvent[];
}

/** Apply commands in order; fail the test if any is rejected. */
export function run(state: GameState, ...commands: Command[]): Run {
  const events: GameEvent[] = [];
  let current = state;
  for (const command of commands) {
    const result = dispatch(current, command);
    const rejected = result.events.find((e) => e.type === "rejected");
    expect(rejected, `command ${JSON.stringify(command)} was rejected`).toBeUndefined();
    events.push(...result.events);
    current = result.state;
  }
  return { state: current, events };
}

/** Apply a command that must be rejected; returns the reason. */
export function rejectionOf(state: GameState, command: Command): string | undefined {
  const result = dispatch(state, command);
  expect(result.state).toBe(state);
  const event = result.events[0];
  return event?.type === "rejected" ? event.reason : undefined;
}

export const addDwarfWarrior: Command = {
  type: "addHero",
  name: "Lisa",
  heroCardId: CARD.dwarf,
  classCardId: CARD.warrior,
};
export const addHalflingMage: Command = {
  type: "addHero",
  name: "Max",
  heroCardId: CARD.halfling,
  classCardId: CARD.mage,
};
export const addTrollRogue: Command = {
  type: "addHero",
  name: "Sam",
  heroCardId: CARD.troll,
  classCardId: CARD.rogue,
};

/**
 * A started fight with heroes hero-1 (Lisa) and hero-2 (Max), sitting clockwise in that order,
 * in round 1's Action phase with hero-1 chosen to start.
 */
export function fightInActionPhase(
  boss: BossDefinition = bossWith(),
  extraHeroes: Command[] = [],
  seed = "test",
): Run {
  const game = createGame({ boss, cards: CARDS, seed });
  return run(
    game,
    addDwarfWarrior,
    addHalflingMage,
    ...extraHeroes,
    { type: "startFight" },
    { type: "chooseStartingHero", heroId: "hero-1" },
  );
}

export const play = (cardId: number): Command => ({ type: "playCard", cardId });
export const choose = (heroId: string): Command => ({ type: "chooseHero", heroId });
export const confirm: Command = { type: "confirm" };
export const pass: Command = { type: "pass" };

/** Pass every remaining action of the round so the Action phase ends. */
export function passUntilAttackPhase(state: GameState): Run {
  const events: GameEvent[] = [];
  let current = state;
  while (current.prompt.kind === "action") {
    const step = run(current, pass);
    events.push(...step.events);
    current = step.state;
  }
  return { state: current, events };
}

/** From the Action phase, go to the next round's Action phase, hero-1 starting. */
export function toNextRound(state: GameState): Run {
  const toAttack = passUntilAttackPhase(state);
  const rest = run(toAttack.state, confirm, confirm, confirm, confirm, {
    type: "chooseStartingHero",
    heroId: "hero-1",
  });
  return { state: rest.state, events: [...toAttack.events, ...rest.events] };
}

export function eventsOfType<T extends GameEvent["type"]>(
  events: readonly GameEvent[],
  type: T,
): Extract<GameEvent, { type: T }>[] {
  return events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
}
