/**
 * The complete game state. Plain JSON-friendly data (no classes, Maps or Sets), so it can be
 * saved, compared in tests and replayed.
 */
import type {
  BossAttackDefinition,
  BossDefinition,
  CardCatalog,
  CardEffect,
  DamageType,
} from "./definitions";
import type { RngState } from "./rng";

/** The 7 phases of a round, in order (rulebook p. 6). */
export const ROUND_PHASES = [
  "planning", // 1: boss plans one attack per hero
  "shield", //   2: boss receives shields
  "action", //   3: heroes take 3 actions each
  "attack", //   4: boss attacks resolve
  "status", //   5: status effects such as Poison
  "discard", //  6: discard played cards and hand cards over the limit
  "draw", //     7: draw up to the hand limit
] as const;
export type RoundPhase = (typeof ROUND_PHASES)[number];

/** Actions each hero gets per round (rulebook p. 6). */
export const ACTIONS_PER_ROUND = 3;
/** Number of heroes in a fight (rulebook p. 1: "for 2 to 4 Boss fighters"). */
export const MIN_HEROES = 2;
export const MAX_HEROES = 4;

export type GameStatus = "setup" | "fighting" | "won" | "lost";

export interface HeroState {
  readonly id: string;
  readonly name: string;
  readonly heroCardId: number;
  readonly classCardId: number;
  /** Starting health = hero card + class card (p. 4). Shown only; tracked on the table. */
  readonly startingHealth: number;
  /** Hand limit = hero card + class card hand values (p. 6). Shown only. */
  readonly handLimit: number;
  /** Actions left this round (the white dots, p. 6). */
  readonly actionsLeft: number;
  /** Extra actions from Lightning that this hero must take right now (p. 7). */
  readonly immediateActions: number;
}

export interface PlannedAttack {
  readonly name: string;
  /** Remaining damage; Protection reduces it (p. 7). */
  readonly value: number;
  readonly effects: NonNullable<BossAttackDefinition["effects"]>;
}

export interface BossState {
  readonly name: string;
  readonly life: number;
  readonly startingLife: number;
  /** Current shields, or null when the boss has none this round. */
  readonly shields: Readonly<Record<DamageType, number>> | null;
  /** Poison tokens on the boss: 1 damage each Status phase (p. 11). */
  readonly poison: number;
  /** Indices into the boss definition's expanded attack list. */
  readonly attackDeck: readonly number[];
  readonly attackDiscard: readonly number[];
}

/** A card whose resolution is paused because the players must choose a hero. */
export interface PendingCard {
  readonly heroId: string;
  readonly cardId: number;
  /** The effect waiting for a choice, followed by the effects not resolved yet. */
  readonly remaining: readonly CardEffect[];
}

/** What the engine is waiting for. The UI shows the matching controls. */
export type Prompt =
  | { readonly kind: "setup" }
  | { readonly kind: "chooseStartingHero" }
  | { readonly kind: "action"; readonly heroId: string }
  | { readonly kind: "chooseHero"; readonly heroId: string; readonly reason: "protection" }
  | { readonly kind: "confirm"; readonly phase: RoundPhase }
  | { readonly kind: "none" };

export interface GameState {
  readonly status: GameStatus;
  readonly round: number;
  readonly phase: RoundPhase;
  readonly prompt: Prompt;
  readonly rng: RngState;
  readonly bossDefinition: BossDefinition;
  readonly cards: CardCatalog;
  /** Heroes in clockwise seating order (turn order, p. 6). */
  readonly heroes: readonly HeroState[];
  readonly nextHeroNumber: number;
  readonly boss: BossState;
  /** This round's boss attack per hero id (p. 6). */
  readonly plannedAttacks: Readonly<Record<string, PlannedAttack>>;
  /** Damage types of Attacks (not Supports) played this round, for the Support rule (p. 6). */
  readonly attackTypesPlayed: readonly DamageType[];
  readonly pendingCard: PendingCard | null;
}
