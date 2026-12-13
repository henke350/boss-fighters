/**
 * Engine entry point. The game is a pure function:
 *
 *   dispatch(state, command) -> { state, events }
 *
 * The UI sends commands (a card was scanned, the check mark was pressed, ...) and plays the
 * returned events as animations and sounds. A refused command returns the unchanged state and a
 * single `rejected` event. The engine never touches the screen, the clock or Math.random.
 */
import { castDraft, produce } from "immer";
import { changeStatus } from "./abilities";
import {
  cashInBossDice,
  chooseHero,
  chooseShield,
  chooseStartingHero,
  pass,
  playCard,
  rollBossDice,
} from "./actions";
import { changeHealth, endFight, findHero, reject, Rejection, type Ctx } from "./context";
import type { BossDefinition, CardCatalog } from "./definitions";
import type { Command, GameEvent } from "./messages";
import { seedRng } from "./rng";
import { aimAt, awaitingLastRoll, rollLastDie } from "./laststand";
import { confirm } from "./round";
import { addHero, removeHero, startFight } from "./setup";
import { DEFAULT_RULES, type GameState } from "./state";

export interface NewGameOptions {
  readonly boss: BossDefinition;
  readonly cards: CardCatalog;
  readonly seed: number | string;
}

export interface DispatchResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/** A new game in the setup stage: add heroes, then send `startFight`. */
export function createGame(options: NewGameOptions): GameState {
  const { boss, cards, seed } = options;
  if (boss.attacks.length === 0) {
    throw new Error(`Boss "${boss.id}" needs at least one attack`);
  }
  return {
    status: "setup",
    round: 0,
    phase: "planning",
    prompt: { kind: "setup" },
    rng: seedRng(seed),
    difficulty: 0,
    bossStrength: 1,
    bossDefinition: boss,
    cards,
    heroes: [],
    nextHeroNumber: 1,
    boss: {
      name: boss.name,
      life: boss.life.base,
      startingLife: boss.life.base,
      shields: null,
      poison: 0,
      enraged: false,
      enragedRound: null,
      position: "ground",
      grounded: false,
      guards: [],
      weakSpot: null,
      charge: null,
      dice: null,
      cube: null,
      brood: null,
      lastStand: null,
      veiled: false,
      cavedIn: false,
      unmasked: false,
      lockedAttacks: [],
      attackDeck: [],
      attackDiscard: [],
      shieldDecks: { melee: [], ranged: [], magic: [] },
    },
    plannedAttacks: {},
    rules: DEFAULT_RULES,
    arena: null,
    attacksThisRound: [],
    attackTypesPlayed: [],
    pendingCard: null,
    currentCard: null,
    grantedTurn: null,
    actionReturn: [],
    reactionBlocks: 0,
    lastAttackCardId: null,
    abilitiesUsed: [],
    reactionsThisRound: [],
  };
}

/** Apply one command. Never mutates `state`. */
export function dispatch(state: GameState, command: Command): DispatchResult {
  const events: GameEvent[] = [];
  try {
    const next = produce(state, (draft) => {
      const ctx: Ctx = {
        s: draft,
        boss: state.bossDefinition,
        cards: state.cards,
        emit: (event) => events.push(event),
      };
      handle(ctx, command);
    });
    return { state: next, events };
  } catch (error) {
    if (error instanceof Rejection) {
      return { state, events: [{ type: "rejected", reason: error.reason, command: command.type }] };
    }
    throw error;
  }
}

/** Commands that stay open while the fight waits for the boss's last die. */
const DURING_LAST_ROLL: readonly Command["type"][] = ["rollLastDie", "giveUp", "defineCard"];

function handle(ctx: Ctx, command: Command): void {
  if (ctx.s.status === "fighting" && awaitingLastRoll(ctx.s.boss)) {
    if (!DURING_LAST_ROLL.includes(command.type)) reject("lastRollFirst");
  }
  switch (command.type) {
    case "rollLastDie":
      return rollLastDie(ctx);
    case "aimAt":
      return aimAt(ctx, command.half);
    case "addHero":
      return addHero(ctx, command.name, command.heroCardId, command.classCardId);
    case "removeHero":
      return removeHero(ctx, command.heroId);
    case "startFight":
      return startFight(ctx, command.difficulty, command.rules, command.bossStrength);
    case "chooseStartingHero":
      return chooseStartingHero(ctx, command.heroId);
    case "playCard":
      return playCard(ctx, command.cardId);
    case "pass":
      return pass(ctx);
    case "rollDice":
      return rollBossDice(ctx);
    case "cashInDice":
      return cashInBossDice(ctx);
    case "chooseHero":
      return chooseHero(ctx, command.heroId);
    case "chooseShield":
      return chooseShield(ctx, command.damageType);
    case "confirm":
      return confirm(ctx);
    case "defineCard":
      if (ctx.s.status === "won" || ctx.s.status === "lost") reject("wrongTime");
      ctx.s.cards = castDraft({ ...ctx.cards, [command.card.id]: command.card });
      ctx.emit({ type: "cardDefined", cardId: command.card.id });
      return;
    case "adjustStatus":
      if (ctx.s.status !== "fighting") reject("wrongTime");
      findHero(ctx, command.heroId);
      return changeStatus(ctx, command.heroId, command.status, command.change);
    case "adjustHealth":
      if (ctx.s.status !== "fighting" || !ctx.s.rules.trackHealth) reject("wrongTime");
      findHero(ctx, command.heroId);
      return changeHealth(ctx, command.heroId, command.change, "players");
    case "giveUp":
      if (ctx.s.status !== "fighting") reject("wrongTime");
      return endFight(ctx, "lost");
  }
}
