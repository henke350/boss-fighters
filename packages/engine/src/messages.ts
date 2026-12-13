/**
 * Commands go into the engine; events come out. Events are facts for the UI to show and
 * animate. They carry data, not display text, so the UI can translate and style them.
 */
import type {
  BoostedElement,
  BossAttackEffect,
  CardDefinition,
  DamageType,
  DifficultyLevel,
  HeroTarget,
  StatusKind,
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
   * Action phase, before the first card of the round: the current hero rolls the boss's dice
   * (our rule), as often as they dare. Costs no Action.
   */
  | { readonly type: "rollDice" }
  /** Stop rolling: the pot on the boss's dice is dealt to the boss (our rule). */
  | { readonly type: "cashInDice" }
  /** Roll the boss's last die (our rule, see laststand.ts). */
  | { readonly type: "rollLastDie" }
  /** Choose which half of a split boss the next cards hit (our rule, see laststand.ts). */
  | { readonly type: "aimAt"; readonly half: number }
  /** Answer to a `chooseHero` prompt (e.g. the target of a Protection). */
  | { readonly type: "chooseHero"; readonly heroId: string }
  /** Answer to a `chooseShield` prompt: the boss shield a card lowers. */
  | { readonly type: "chooseShield"; readonly damageType: DamageType }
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
  /** chooseShield with a shield that is already down. */
  | "noShield"
  /** rollDice or cashInDice when the dice are not on offer (any more), or the pot is empty. */
  | "noDice"
  /** Anything but rollLastDie or giveUp while the boss's last die waits to be rolled. */
  | "lastRollFirst";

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
      readonly effects: readonly BossAttackEffect[];
      readonly heal?: number;
      /** A secret attack: the app hides the value until it hits. */
      readonly secret?: true;
    }
  /** A boss ability unlocked attacks: they are now in the attack deck. */
  | { readonly type: "attacksUnlocked"; readonly names: readonly string[] }
  /** A boss ability locked attacks: they left the attack deck. */
  | { readonly type: "attacksLocked"; readonly names: readonly string[] }
  | { readonly type: "shieldsRaised"; readonly shields: Readonly<Record<DamageType, number>> }
  /** A boss ability swapped a hero's planned attack for a new one from the attack deck. */
  | {
      readonly type: "attackRedrawn";
      readonly heroId: string;
      readonly name: string;
      readonly value: number;
      readonly effects: readonly BossAttackEffect[];
      readonly heal?: number;
      /** A secret attack: the app hides the value until it hits. */
      readonly secret?: true;
    }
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
      /** The attack is secret: the app doesn't show what is left of it. */
      readonly secret?: true;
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
      readonly effects: readonly BossAttackEffect[];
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
  /** A card waits for the players to pick the boss shield it lowers. */
  | { readonly type: "awaitingShieldChoice"; readonly heroId: string }
  /** lowerShield found no boss shield standing: nothing happens. */
  | { readonly type: "noShieldToLower"; readonly heroId: string }
  /** A bonus waits for the hero's next hand card (boostNext). */
  | ({ readonly type: "nextBoostAdded"; readonly heroId: string } & BoostDetails)
  /** A waiting bonus made an effect of this card stronger. */
  | ({ readonly type: "nextBoostUsed"; readonly heroId: string } & BoostDetails)
  /** The hero's next hand card had nothing the bonus works on: it is gone. */
  | ({ readonly type: "nextBoostLost"; readonly heroId: string } & BoostDetails)
  /** Until the end of the round, everything of a kind `heroId` plays is stronger (roundBonus). */
  | {
      readonly type: "roundBonusAdded";
      readonly heroId: string;
      readonly by: string;
      readonly cardId: number;
      readonly element: BoostedElement;
      readonly amount: number;
    }
  /** A round bonus made an effect stronger. */
  | {
      readonly type: "roundBonusUsed";
      readonly heroId: string;
      readonly cardId: number;
      readonly element: BoostedElement;
      readonly amount: number;
    }
  /** A card resolves once more (repeatCard); its Lightning is ignored. */
  | { readonly type: "cardRepeated"; readonly heroId: string; readonly cardId: number }
  /** repeatCard with no card with an Attack played yet this fight. */
  | { readonly type: "nothingToRepeat"; readonly heroId: string }
  /** repeatNext: the hero's next hand card resolves twice if it has an Attack of this type. */
  | { readonly type: "repeatNextAdded"; readonly heroId: string; readonly damageType: DamageType }
  /** The hero's next hand card had no such Attack: the repeat is gone. */
  | { readonly type: "repeatNextLost"; readonly heroId: string; readonly damageType: DamageType }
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
      readonly attack: {
        readonly name: string;
        readonly value: number;
        readonly secret?: true;
      } | null;
    }
  /** A card's condition was checked ("if you have 15 or more health", "if this deals 9 or more"). */
  | {
      readonly type: "conditionChecked";
      readonly heroId: string;
      readonly condition: "health" | "damage";
      readonly atLeast: number;
      readonly met: boolean;
    }
  /** ifShieldBroken: did this card break a boss shield? */
  | {
      readonly type: "conditionChecked";
      readonly heroId: string;
      readonly condition: "shieldBroken";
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
  /** The boss put its dice on the table for this round (our rule, see dice.ts). */
  | { readonly type: "diceOffered" }
  /**
   * A hero rolled `face`. Good: `pot` is the new pot. Bust: the pot of `lost` is gone and the
   * attackStrengthened events that follow are the price.
   */
  | {
      readonly type: "diceRolled";
      readonly heroId: string;
      readonly face: number;
      readonly bust: boolean;
      readonly pot: number;
      readonly lost: number;
    }
  /** The pot was cashed in: the bossDamaged event that follows deals it. */
  | { readonly type: "diceCashed"; readonly amount: number }
  /** The boss reached 0 life but its core counts down: `damage` to every hero in `rounds`. */
  | {
      readonly type: "meltdownStarted";
      readonly life: number;
      readonly rounds: number;
      readonly damage: number;
    }
  | {
      readonly type: "coreDamaged";
      readonly amount: number;
      readonly life: number;
      readonly source: DamageType | "direct";
    }
  /** The core was destroyed in time: the won event follows. */
  | { readonly type: "coreDefused" }
  | { readonly type: "meltdownTick"; readonly roundsLeft: number }
  /** Too late: heroDamaged for every hero and the won event follow. */
  | { readonly type: "coreExploded"; readonly damage: number }
  /** The boss reached 0 life and stakes it on one die, rolled by this hero. */
  | { readonly type: "lastRollOffered"; readonly heroId: string }
  /** `returns`: the boss comes back (bossReturned follows); otherwise won follows. */
  | {
      readonly type: "lastDieRolled";
      readonly heroId: string;
      readonly face: number;
      readonly returns: boolean;
    }
  | { readonly type: "bossReturned"; readonly life: number }
  /** The boss burst into two halves of `life` each; both must be destroyed. */
  | { readonly type: "bossSplit"; readonly life: number }
  | {
      readonly type: "halfDamaged";
      readonly half: number;
      readonly amount: number;
      readonly life: number;
      readonly source: DamageType | "direct";
    }
  | { readonly type: "halfDestroyed"; readonly half: number }
  | { readonly type: "aimChanged"; readonly half: number }
  /** One half of a split boss was shaken: its cardsReleased event follows. */
  | { readonly type: "halfShaken"; readonly half: number }
  /** The boss called `count` young of `life` each; each adds `bite` to an attack a round. */
  | {
      readonly type: "broodCalled";
      readonly name: string;
      readonly count: number;
      readonly life: number;
      readonly bite: number;
    }
  /** One of the young bit: the attackStrengthened event that follows is its bite. */
  | { readonly type: "broodBit"; readonly heroId: string; readonly amount: number }
  /** The last of the young fell: the boss can be hit again. */
  | { readonly type: "broodDefeated" }
  /** From now on the app hides the boss's numbers. */
  | { readonly type: "bossVeiled" }
  /** The fight moved underground: ranged damage is halved from now on (our rule). */
  | { readonly type: "cavedIn" }
  /** A hero's ranged damage was halved in the dark, from `from` to `to`. */
  | {
      readonly type: "rangedHalved";
      readonly heroId: string;
      readonly from: number;
      readonly to: number;
    }
  /** The boss showed its true form, under a new name; `freed` heroes are no longer charmed. */
  | { readonly type: "bossUnmasked"; readonly name: string; readonly freed: readonly string[] }
  /**
   * A sticky boss rolled `face` for a melee card (our rule, see cube.ts). `stuck`: the card did
   * its damage but stays in the boss instead of going to the discard pile.
   */
  | {
      readonly type: "stickyRolled";
      readonly heroId: string;
      readonly cardId: number;
      readonly face: number;
      readonly stuck: boolean;
    }
  /** The heroes dealt enough this round: the boss can't grip until the next round. */
  | { readonly type: "cubeShaken" }
  /** These swallowed cards go back to their owners' discard piles. */
  | {
      readonly type: "cardsReleased";
      readonly cards: readonly { readonly heroId: string; readonly cardId: number }[];
      readonly reason: "shaken" | "defeated";
    }
  /** A swallowed card was inside too long: it is out of the fight. */
  | { readonly type: "cardDissolved"; readonly heroId: string; readonly cardId: number }
  /** The boss swallowed this hero: `damage` every Attack phase until `needed` is dealt. */
  | {
      readonly type: "heroEngulfed";
      readonly heroId: string;
      readonly damage: number;
      readonly needed: number;
    }
  | {
      readonly type: "engulfProgress";
      readonly heroId: string;
      readonly dealt: number;
      readonly needed: number;
    }
  | { readonly type: "heroFreed"; readonly heroId: string }
  /** Attack phase: the hero inside takes the acid (a healthChanged event follows). */
  | { readonly type: "engulfBurn"; readonly heroId: string; readonly damage: number }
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
  | {
      readonly type: "abilityTriggered";
      readonly index: number;
      readonly name: string;
      /** A reaction to a card a hero just played (our rule: every boss has one). */
      readonly reaction?: boolean;
    }
  | { readonly type: "abilityBlocked"; readonly index: number; readonly name: string }
  /** A boss reaction weakened the card being played. */
  | {
      readonly type: "cardWeakened";
      readonly heroId: string;
      readonly cardId: number;
      readonly amount: number;
    }
  /** A boss reaction stopped the card being played: it does nothing. */
  | { readonly type: "cardDenied"; readonly heroId: string; readonly cardId: number }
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

/** What a next-card bonus works on and how much it adds (boostNext). */
export interface BoostDetails {
  readonly element: BoostedElement;
  readonly amount: number;
  readonly damageType?: DamageType;
  readonly every?: true;
}
