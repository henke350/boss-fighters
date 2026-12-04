/**
 * Commands go into the engine; events come out. Events are facts for the UI to show and
 * animate. They carry data, not display text, so the UI can translate and style them.
 */
import type {
  CardDefinition,
  DamageType,
  DifficultyLevel,
  HeroTarget,
  StatusKind,
  WheelResult,
} from "./definitions";
import type { FightRules, HeroChoiceReason, RoundPhase } from "./state";

export type Command =
  /** Setup: register a player by their Hero card and Class card (rulebook p. 5). */
  | {
      readonly type: "addHero";
      readonly name: string;
      readonly heroCardId: number;
      readonly classCardId: number;
    }
  | { readonly type: "removeHero"; readonly heroId: string }
  /** Start the fight at a difficulty level (p. 10). Default: 0, Beginners. */
  | {
      readonly type: "startFight";
      readonly difficulty?: DifficultyLevel;
      /** Extra table rules (our rules); anything left out is off. */
      readonly rules?: Partial<FightRules>;
      /**
       * How much tougher than written the boss is (our rule, for campaigns): multiplies its life
       * and its difficulty factor. Default 1.
       */
      readonly bossStrength?: number;
    }
  /** Action phase: pick who starts this round (p. 6). */
  | { readonly type: "chooseStartingHero"; readonly heroId: string }
  /** Action phase: the current hero scanned a card. */
  | { readonly type: "playCard"; readonly cardId: number }
  /**
   * Action phase: the current hero uses up an Action without playing a card. The rulebook has
   * no such action; this is a convenience for a hero with nothing useful to play.
   */
  | { readonly type: "pass" }
  /**
   * Action phase, before the first card of the round: the current hero spends an Action to
   * spin the boss's wheel of fortune again (our rule). Once per round.
   */
  | { readonly type: "respinWheel" }
  /** Answer to a `chooseHero` prompt (e.g. the target of a Protection). */
  | { readonly type: "chooseHero"; readonly heroId: string }
  /** The check mark: players are done with the current phase (p. 6). */
  | { readonly type: "confirm" }
  /**
   * Change a hero's health by hand, with the `trackHealth` rule: for effects the app can't see
   * (Fire choices, hero and class abilities) and for corrections.
   */
  | { readonly type: "adjustHealth"; readonly heroId: string; readonly change: number }
  /** The skull: a hero reached 0 health, the fight is lost (p. 10). */
  | { readonly type: "giveUp" }
  /**
   * Teach the engine a card it doesn't know (or correct one), at any time before the fight ends.
   * The app sends this when the players describe a newly scanned card.
   */
  | { readonly type: "defineCard"; readonly card: CardDefinition }
  /**
   * Add or remove a hero's status tokens by hand, any time during the fight. For effects the app
   * can't see (Medical Bag choices, hero and class abilities) and for corrections.
   */
  | {
      readonly type: "adjustStatus";
      readonly heroId: string;
      readonly status: StatusKind;
      readonly change: number;
    };

export type RejectReason =
  | "wrongTime"
  | "unknownCard"
  | "unknownHero"
  | "notAHeroCard"
  | "notAClassCard"
  | "notAnActionCard"
  | "cardAlreadyInGroup"
  | "tooManyHeroes"
  | "notEnoughHeroes"
  | "itemUsedUp"
  | "badDifficulty"
  /** startFight with a boss strength that is not a number above 0. */
  | "badStrength"
  | "playTopCardFirst"
  /** startFight with an unknown challenge. */
  | "badRules"
  /** A card with damage that can't reach the boss where it is (flying, under water). */
  | "outOfReach"
  /** Chivalrous Assistance: you can't take over your own boss attack. */
  | "notYourself"
  /** respinWheel when there is no wheel, it was spun again already, or a card was played. */
  | "noRespin";

export type GameEvent =
  | { readonly type: "rejected"; readonly reason: RejectReason; readonly command: Command["type"] }
  | {
      readonly type: "heroAdded";
      readonly heroId: string;
      readonly startingHealth: number;
      readonly handLimit: number;
    }
  | { readonly type: "heroRemoved"; readonly heroId: string }
  | { readonly type: "cardDefined"; readonly cardId: number }
  | {
      readonly type: "fightStarted";
      readonly bossLife: number;
      readonly difficulty: DifficultyLevel;
    }
  | { readonly type: "roundStarted"; readonly round: number }
  | { readonly type: "phaseStarted"; readonly round: number; readonly phase: RoundPhase }
  | {
      readonly type: "attackPlanned";
      readonly heroId: string;
      readonly name: string;
      readonly value: number;
      readonly effects: readonly { readonly status: StatusKind; readonly amount: number }[];
    }
  | { readonly type: "shieldsRaised"; readonly shields: Readonly<Record<DamageType, number>> }
  | { readonly type: "turnStarted"; readonly heroId: string; readonly actionsLeft: number }
  | { readonly type: "cardPlayed"; readonly heroId: string; readonly cardId: number }
  | { readonly type: "passed"; readonly heroId: string }
  | {
      readonly type: "awaitingHeroChoice";
      readonly heroId: string;
      readonly reason: HeroChoiceReason;
    }
  | {
      readonly type: "shieldDamaged";
      readonly damageType: DamageType;
      readonly amount: number;
      readonly remaining: number;
    }
  | { readonly type: "shieldBroken"; readonly damageType: DamageType }
  | { readonly type: "overkillDiscarded"; readonly damageType: DamageType; readonly amount: number }
  | {
      readonly type: "bossDamaged";
      readonly amount: number;
      /** direct: life lost past the shields (bossLosesLife). */
      readonly source: DamageType | "poison" | "direct";
      readonly life: number;
    }
  | { readonly type: "supportFailed"; readonly heroId: string; readonly damageType: DamageType }
  | {
      readonly type: "attackReduced";
      readonly heroId: string;
      readonly by: number;
      readonly remaining: number;
    }
  | { readonly type: "extraActions"; readonly heroId: string; readonly actions: number }
  | {
      readonly type: "instruction";
      readonly heroId: string;
      readonly kind: "heal" | "draw" | "loseHealth" | "cureStatus";
      readonly amount: number;
      readonly target: HeroTarget;
    }
  | { readonly type: "note"; readonly heroId: string; readonly text: string }
  | { readonly type: "bossPoisoned"; readonly added: number; readonly total: number }
  | {
      readonly type: "heroHit";
      readonly heroId: string;
      /** The boss attack card that hit, e.g. "Tail Flick". */
      readonly attack: string;
      readonly damage: number;
      readonly effects: readonly { readonly status: StatusKind; readonly amount: number }[];
    }
  | { readonly type: "heroUnharmed"; readonly heroId: string }
  | {
      readonly type: "statusChanged";
      readonly heroId: string;
      readonly status: StatusKind;
      readonly change: number;
      readonly total: number;
    }
  /** Phase 5 reminder for one hero: what their Poison or Fire tokens make them do (p. 8, 15). */
  | {
      readonly type: "statusTick";
      readonly heroId: string;
      readonly status: "poison" | "fire";
      readonly amount: number;
    }
  /** Face-down curses are turned over at the start of the Action phase (p. 13). */
  | { readonly type: "cursesRevealed"; readonly heroId: string; readonly amount: number }
  | { readonly type: "freePlay"; readonly heroId: string }
  /** A hero's next Attack will be stronger (boostNextAttack). */
  | { readonly type: "attackBoostAdded"; readonly heroId: string; readonly amount: number }
  /** The waiting extra damage went into this Attack. */
  | { readonly type: "attackBoosted"; readonly heroId: string; readonly amount: number }
  /** The hero played a hand card without an Attack: the waiting extra damage is gone. */
  | { readonly type: "attackBoostLost"; readonly heroId: string }
  /** Phoenix Owl: the hero's next Attack will also heal a hero of choice. */
  | { readonly type: "attackHealAdded"; readonly heroId: string }
  /** The hero played a hand card without an Attack: the waiting heal is gone. */
  | { readonly type: "attackHealLost"; readonly heroId: string }
  /** A card gave another hero actions, to take right after this card. */
  | {
      readonly type: "actionGranted";
      readonly heroId: string;
      readonly by: string;
      readonly actions: number;
    }
  /** Chivalrous Assistance: `heroId` now takes the boss attack planned against `fromHeroId`. */
  | {
      readonly type: "attackTaken";
      readonly heroId: string;
      readonly fromHeroId: string;
      /** The attack the hero takes over; null when that hero had none left. */
      readonly attack: { readonly name: string; readonly value: number } | null;
    }
  /** A card's condition was checked ("if you have 15 or more health", "if this deals 9 or more"). */
  | {
      readonly type: "conditionChecked";
      readonly heroId: string;
      readonly condition: "health" | "damage";
      readonly atLeast: number;
      readonly met: boolean;
    }
  | { readonly type: "bossEnraged"; readonly round: number }
  | { readonly type: "bossTookOff" }
  | { readonly type: "bossLanded"; readonly forGood: boolean }
  | { readonly type: "bossDived" }
  | { readonly type: "bossSurfaced"; readonly forGood: boolean }
  /** Already on the ground, it now can't fly (air) or dive (water) again this fight. */
  | { readonly type: "bossPinned"; readonly position: "air" | "water" | "underground" }
  | { readonly type: "bossBurrowed" }
  | { readonly type: "bossEmerged"; readonly forGood: boolean }
  | { readonly type: "weakSpotChosen"; readonly damageType: DamageType; readonly bonus: number }
  | {
      readonly type: "chargeStarted";
      readonly name: string;
      readonly rounds: number;
      readonly damage: number;
      readonly needed: number;
    }
  | { readonly type: "chargeProgress"; readonly dealt: number; readonly needed: number }
  | { readonly type: "chargeBroken"; readonly name: string }
  | { readonly type: "chargeUnleashed"; readonly name: string; readonly damage: number }
  | { readonly type: "preyHunted"; readonly heroId: string; readonly amount: number }
  | { readonly type: "heroCharmed"; readonly heroId: string }
  /** A charmed hero's hit healed the boss by `healed` (of `amount`) instead of hurting it. */
  | {
      readonly type: "charmedHit";
      readonly heroId: string;
      readonly amount: number;
      readonly healed: number;
      readonly life: number;
    }
  /**
   * The wheel of fortune landed on `result`. `discarded` is the better result an enraged boss
   * threw away; `respin` and `heroId` say a hero spent an Action to spin again.
   */
  | {
      readonly type: "wheelSpun";
      readonly result: WheelResult;
      readonly respin: boolean;
      readonly discarded?: WheelResult;
      readonly heroId?: string;
    }
  /** The wheel's result pays out now; the events that follow are what it did. */
  | { readonly type: "wheelSettled"; readonly result: WheelResult }
  /** Sticky Fingers: this hero loses one hand card, taken blindly at the table. */
  | { readonly type: "cardStolen"; readonly heroId: string }
  /** Shuffle: these two heroes swapped their incoming boss attacks. */
  | { readonly type: "attacksSwapped"; readonly heroIds: readonly [string, string] }
  /** Bust: the boss's shields are gone for this round. */
  | { readonly type: "shieldsDropped" }
  | { readonly type: "arenaEvent"; readonly name: string }
  | {
      readonly type: "combo";
      readonly heroId: string;
      readonly damageType: DamageType;
      readonly bonus: number;
    }
  | {
      readonly type: "guardsRose";
      readonly name: string;
      readonly count: number;
      readonly life: number;
    }
  | {
      readonly type: "guardDamaged";
      readonly index: number;
      readonly amount: number;
      readonly life: number;
      readonly damageType: DamageType;
    }
  | { readonly type: "guardCut"; readonly index: number }
  /** Guards still standing when the boss surfaced. */
  | { readonly type: "guardsSank"; readonly count: number }
  /** Attack phase: a standing guard grabbed this hero (one action fewer next round). */
  | { readonly type: "heroGrabbed"; readonly heroId: string }
  /** Round start: this hero is still held and has one action fewer. */
  | { readonly type: "heroHeld"; readonly heroId: string }
  /** Attack phase: the hold is over; the tentacle token goes back. */
  | { readonly type: "heroReleased"; readonly heroId: string }
  | { readonly type: "abilityTriggered"; readonly index: number; readonly name: string }
  | { readonly type: "abilityBlocked"; readonly index: number; readonly name: string }
  | { readonly type: "reactionBlockAdded"; readonly heroId: string; readonly total: number }
  | { readonly type: "bossMessage"; readonly text: string }
  | { readonly type: "bossHealed"; readonly amount: number; readonly life: number }
  | {
      readonly type: "shieldRaised";
      readonly damageType: DamageType;
      readonly amount: number;
      readonly value: number;
    }
  | {
      readonly type: "attackStrengthened";
      readonly heroId: string;
      readonly by: number;
      readonly value: number;
    }
  | { readonly type: "heroDamaged"; readonly heroId: string; readonly amount: number }
  /** With the `trackHealth` rule: a hero's health changed, by the game or by the players' hand. */
  | {
      readonly type: "healthChanged";
      readonly heroId: string;
      readonly change: number;
      readonly health: number;
      readonly by: "game" | "players";
    }
  /** With the `trackHealth` rule: a hero reached 0 health. The players end the fight (p. 10). */
  | { readonly type: "heroDown"; readonly heroId: string }
  | { readonly type: "won"; readonly round: number }
  | { readonly type: "lost"; readonly round: number };
