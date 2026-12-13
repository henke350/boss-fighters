/**
 * Static game data the engine is given: card definitions and the boss definition.
 * These are plain JSON-friendly objects. In M2 they get a schema and load from files.
 */

/** The three damage types (rulebook p. 6). Each has its own boss shield (p. 8). */
export const DAMAGE_TYPES = ["melee", "ranged", "magic"] as const;
export type DamageType = (typeof DAMAGE_TYPES)[number];

/**
 * Where the boss is (our rule, not in the original game). Bosses start on the ground. In the air
 * melee can't reach it; under water only magic can; underground ranged can't. Damage that can't
 * reach it hits its guards instead, if it has any.
 */
export const BOSS_POSITIONS = ["ground", "air", "water", "underground"] as const;
export type BossPosition = (typeof BOSS_POSITIONS)[number];

/**
 * Status tokens a hero can receive, mostly from boss attacks (rulebook p. 8, 12–15). The app
 * counts them per hero and reminds the players when they matter.
 */
export const STATUS_KINDS = ["poison", "panic", "paralysis", "fire", "curse"] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];

/** The 4 difficulty levels, chosen before each fight (rulebook p. 10). Index = level. */
export const DIFFICULTY_LEVELS = ["Beginners", "Advanced", "Professionals", "Insane"] as const;
export type DifficultyLevel = 0 | 1 | 2 | 3;

/**
 * How many difficulty steps each level counts for when a boss scales a value: two full steps,
 * then a smaller one to Insane. The proportions are the original app's difficulty values
 * 0.2, 0.7, 1.2 and 1.5: steps of 0.5, 0.5 and 0.3, so (value − 0.2) / 0.5 (docs/ANALYSIS.md
 * §5.6, `DataInstaller.DifficultiesDecimal`, 0x164cdbc). Index = level.
 */
export const DIFFICULTY_STEPS = [0, 1, 2, 2.6] as const;

/**
 * A number, a random whole number between min and max (both included, equal chances), or a
 * number that grows with the round: { round: 1 } is 1 in round 1, 2 in round 2, and so on.
 * Example of the random form: Meteor Shower deals 1–3 per damage type (rulebook p. 11).
 * Example of the round form: Precision Shot, a Ranged Attack as strong as the round number
 * (card front).
 */
export type ValueDef =
  | number
  | { readonly random: readonly [min: number, max: number] }
  | { readonly round: number }
  /** Rune of Vengeance: this many times the boss attack planned against the hero (card front). */
  | { readonly bossAttack: number };

/** Who an instruction applies to: the hero who played the card, a hero of choice, or everyone. */
export type HeroTarget = "self" | "chosen" | "all";

/** One effect on an action card. A card's effects resolve in order (rulebook p. 6). */
/** An effect that happens only if a condition holds; its effects can't be conditions again. */
export type CardEffect =
  | SimpleCardEffect
  /**
   * Bone Club: "If you then have 15 or more health points: …" (card front). The app can only
   * check this with the `trackHealth` rule; otherwise it shows `text` for the players.
   */
  | {
      readonly kind: "ifHealth";
      readonly atLeast: number;
      readonly then: readonly SimpleCardEffect[];
      /** What happens, in words, e.g. "draw 2 cards". */
      readonly text: string;
    }
  /** Rune of Vengeance: "If this Attack deals 9 or more damage, …": the card's damage so far. */
  | {
      readonly kind: "ifDamage";
      readonly atLeast: number;
      readonly then: readonly SimpleCardEffect[];
    }
  /** Effects that only happen if this card broke a boss shield (docs/PLAN.md §23). */
  | { readonly kind: "ifShieldBroken"; readonly then: readonly SimpleCardEffect[] };

/** The kinds of card effect a bonus can make stronger (boostNext, roundBonus). */
export const BOOSTED_ELEMENTS = ["attack", "support", "protection"] as const;
export type BoostedElement = (typeof BOOSTED_ELEMENTS)[number];

export type SimpleCardEffect =
  /** Damage to the boss, absorbed first by the shield of the same type (p. 6, 8). */
  | { readonly kind: "attack"; readonly damageType: DamageType; readonly amount: ValueDef }
  /** Like an attack, but only works if an Attack of the same type was played this round (p. 6). */
  | { readonly kind: "support"; readonly damageType: DamageType; readonly amount: ValueDef }
  /** Reduces the planned boss attack against one hero of choice, including yourself (p. 7). */
  | { readonly kind: "protection"; readonly amount: ValueDef }
  /** Lightning: take extra Actions immediately after the current one (p. 7). */
  | { readonly kind: "haste"; readonly actions: number }
  /** Heal / draw / lose health happen on the table; the app only tells the players (p. 7, 10). */
  | {
      readonly kind: "heal";
      readonly amount: number;
      readonly target: HeroTarget;
      /** Set by the engine for Phoenix Owl's heal: the Attack's strength, already weakened. */
      readonly fromAttack?: true;
    }
  | { readonly kind: "draw"; readonly amount: number; readonly target: HeroTarget }
  | { readonly kind: "loseHealth"; readonly amount: number }
  /** Puts Poison on the boss: 1 damage per token in each Status phase (p. 11). */
  | { readonly kind: "poisonBoss"; readonly amount: number }
  /** Medical Bag: remove up to this many of your own status tokens (rulebook p. 13). */
  | {
      readonly kind: "cureStatus";
      readonly amount: number;
      /** Antidote: "from a Hero of your choice" (card front). Left out: your own tokens. */
      readonly target?: "self" | "chosen";
    }
  /**
   * Horn of the Chieftain: a hero of choice "may immediately perform 1 Action" (card front). It
   * is an extra action, taken right after this card; then play goes back to where it was.
   */
  | { readonly kind: "grantAction"; readonly actions: number }
  /**
   * Phoenix Owl: "If you play an Attack next, heal a Hero of your choice with the strength of
   * the Attack you play" (card front). Lost on any other hand card and at the end of the round.
   */
  | { readonly kind: "healByNextAttack" }
  /**
   * Chivalrous Assistance: the boss attack on you is cancelled, and you take the attack planned
   * against another hero instead (card front).
   */
  | { readonly kind: "takeAttack" }
  /**
   * Lucky Charm: play the top card of your draw pile as part of this Action. That card costs no
   * Action, and its Lightning is ignored (rulebook p. 9, 13).
   */
  | { readonly kind: "playTopCard" }
  /** Anti-Boss-3000: the boss's next reaction ability does not happen (rulebook p. 11). */
  | { readonly kind: "blockReaction" }
  /**
   * Diadem of Invisibility: if the next hand card this hero plays has an Attack, its first Attack
   * is this much stronger. Lost on any other hand card and at the end of the round (card front).
   */
  | { readonly kind: "boostNextAttack"; readonly amount: number }
  /** Curse of the Raven: the boss loses life at once, whatever its shields (rulebook p. 11). */
  | { readonly kind: "bossLosesLife"; readonly amount: number }
  /**
   * Lower a boss shield by this much (original app's `DestroyOneKindOfShield`, PLAN §23). Not
   * damage: what is left over does not reach the boss. `shield` left out: the players choose.
   */
  | { readonly kind: "lowerShield"; readonly amount: number; readonly shield?: DamageType }
  /**
   * If the next hand card this hero plays has an effect of this kind (and damage type), it is
   * this much stronger: its first one, or with `every` each one. Lost on any other hand card and
   * at the end of the round (original app's buffs, PLAN §23).
   */
  | {
      readonly kind: "boostNext";
      readonly element: BoostedElement;
      readonly amount: number;
      readonly damageType?: DamageType;
      readonly every?: true;
    }
  /**
   * Until the end of the round, every effect of this kind the hero (`self`) or a hero of choice
   * (`chosen`) plays is this much stronger. The same card played again moves it (PLAN §23).
   */
  | {
      readonly kind: "roundBonus";
      readonly element: BoostedElement;
      readonly amount: number;
      readonly target: "self" | "chosen";
    }
  /**
   * The last card with an Attack anyone played this fight resolves once more, for this hero.
   * Its Lightning is ignored (owner, 2026-12-13; PLAN §23).
   */
  | { readonly kind: "repeatCard" }
  /**
   * If this hero's next hand card has an Attack of this type, it resolves twice; the second
   * time its Lightning is ignored (original app's `RepeatCard` buff, PLAN §23).
   */
  | { readonly kind: "repeatNext"; readonly damageType: DamageType }
  /** Special rules text for the players to resolve themselves. */
  | { readonly kind: "note"; readonly text: string };

interface CardBase {
  /** The number stored in the card's QR code (see docs/ANALYSIS.md §3). */
  readonly id: number;
  readonly name: string;
}

/** Hero (race) and Class cards: health and hand values are added together (p. 4, 6). */
export interface HeroCardDefinition extends CardBase {
  readonly kind: "hero" | "class";
  readonly health: number;
  readonly handSize: number;
}

export interface ActionCardDefinition extends CardBase {
  readonly kind: "action";
  readonly effects: readonly CardEffect[];
}

/**
 * Items lie next to the device; using one is an Action (rulebook p. 9). Items are not hand
 * cards, so Panic does not apply to them (p. 13).
 */
export interface ItemCardDefinition extends CardBase {
  readonly kind: "item";
  readonly effects: readonly CardEffect[];
  /** How often each hero may use it per fight, e.g. 1 for the Healing Potion (p. 9). */
  readonly usesPerHero?: number;
}

export type CardDefinition = HeroCardDefinition | ActionCardDefinition | ItemCardDefinition;

/** All known cards, keyed by QR id. */
export type CardCatalog = Readonly<Record<number, CardDefinition>>;

/** A status the attack gives: to the hero it hits, or to every hero (`everyone`, our rule). */
export interface BossAttackEffect {
  readonly status: StatusKind;
  readonly amount: number;
  readonly everyone?: boolean;
}

export interface BossAttackDefinition {
  readonly name: string;
  /** Damage the targeted hero takes in the Attack phase unless reduced (p. 6). */
  readonly value: number;
  /** Additional effects, applied only if the attack was not reduced to 0 (p. 8). */
  readonly effects?: readonly BossAttackEffect[];
  /** Life the boss regains when this attack hits (our rule), never above its starting life. */
  readonly heal?: number;
  /** How many copies of this attack are in the boss's attack deck. Default 1. */
  readonly copies?: number;
  /**
   * This attack's own difficulty scaling, used instead of the boss's `difficulty`. Without it the
   * boss's scaling applies. `{ base: 1, perLevel: 0 }` keeps the value the same on every level.
   * Mirrors the original app, where every attack has its own `_scaleBase` /
   * `_scaleDifficultyFactor` (docs/ANALYSIS.md §5.6, `RuntimeBossAttack.ScaleDifficulty`).
   */
  readonly difficulty?: BossDifficultyDefinition;
  /**
   * Left out of the attack deck until an ability unlocks it (`unlockAttacks`). Mirrors the
   * original app's `_enabled` and its `EnDisableShieldOrAttack` trigger action (docs/ANALYSIS.md
   * §5.8): most of its bosses start with about 4 attacks and gain the rest during the fight.
   */
  readonly locked?: boolean;
  /**
   * The players see the attack's name but not its strength until it hits. Mirrors the original
   * app's `_secret`, which shows "?" instead of the value (docs/ANALYSIS.md §5.8).
   */
  readonly secret?: boolean;
}

/** A shield's strength: one number, or a pool of values to draw from (at least one). */
export type ShieldValue = number | readonly number[];

export interface BossShieldDefinition {
  /** First round with a Shield phase. The training fight starts shields in round 2 (p. 6, 8). */
  readonly fromRound: number;
  /**
   * Shield strength per damage type: one number, the same every round, or a pool of values.
   * A pool is drawn like the attack deck: each round takes one value from a shuffled deck of the
   * pool, no value repeats until the deck is used up, then it reshuffles. Mirrors the original
   * app's `DrawNextShield` (docs/ANALYSIS.md §5.6).
   */
  readonly values: Readonly<Record<DamageType, ShieldValue>>;
  /**
   * Added to every shield for each hero above two, before difficulty scaling (our rule): a bigger
   * group deals more damage per round, so the shields grow with it. Default 0.
   */
  readonly perExtraHero?: number;
  /**
   * What happens to damage beyond what breaks a shield. false (default): it carries on to the
   * boss. true: it is lost. Matches the original app's `BossShield._discardOverkill` flag; the
   * original default is not yet confirmed (docs/ANALYSIS.md §9).
   */
  readonly discardOverkill?: boolean;
  /**
   * Whether damage to a shield lasts into the next round. false (default): every shield is raised
   * fresh each round. true: a shield still standing keeps its remaining value as it is (no new
   * pool draw, no second perExtraHero, difficulty or Iron Shields bonus); only a broken shield (0)
   * is raised fresh. Mirrors the original app's `BossShield._persistent` flag (docs/ANALYSIS.md).
   */
  readonly persistent?: boolean;
}

/**
 * How attack and shield values scale with the difficulty level:
 * value × (base + steps × perLevel), rounded, at least 1, where steps is the level's
 * DIFFICULTY_STEPS entry. Mirrors the original app's
 * `_scaleBase` / `_scaleDifficultyFactor` fields (docs/ANALYSIS.md §5.6 confirms the formula).
 * Without it, values are used as written at every level.
 */
export interface BossDifficultyDefinition {
  readonly base: number;
  readonly perLevel: number;
}

/**
 * From a set round on, the boss is enraged and every attack gets stronger (rulebook p. 10, 13).
 * Works like the original's enrage (docs/ANALYSIS.md §5.6, `BossVariant.GetEnrageGain`): the
 * bonus is added to the attack's written value before the difficulty multiplier, and grows by
 * `growth` for every round the boss has already been enraged. The original's bonus starts at 1
 * and grows by `_enrageGain`; ours starts at `attackBonus`.
 */
export interface BossEnrageDefinition {
  readonly round: number;
  /** Added to every planned attack while enraged, before difficulty scaling. */
  readonly attackBonus: number;
  /** Added to the bonus for each round the boss has already been enraged. Default 0. */
  readonly growth?: number;
}

/**
 * Which heroes a boss ability hits. "active": the hero whose action set it off (a random hero
 * when no hero is acting). Abilities aimed at e.g. "the hero with the most health" (p. 9) need
 * health the app doesn't track; describe those with a message instead.
 */
export type AbilityTarget = "active" | "all" | "random" | "hunted";

/** When a boss ability goes off (rulebook p. 9: the kinds of boss abilities). */
export type AbilityTrigger =
  /**
   * Each round, after the boss planned its attacks and raised its shields. Optional filters:
   * only in round `round`, or from round `from` (default 1) every `every` rounds (default 1).
   */
  | {
      readonly on: "roundStart";
      readonly round?: number;
      readonly from?: number;
      readonly every?: number;
    }
  /** Once, when boss life drops to or below this percentage of its starting life. */
  | { readonly on: "lifeAtMost"; readonly percent: number }
  /**
   * A reaction: a hero plays a card (or uses an item) with an effect of this kind and/or damage
   * type. Fires when the card is scanned, before its effects. Anti-Boss-3000 cancels it (p. 11).
   */
  | {
      readonly on: "cardPlayed";
      readonly effect?: CardEffect["kind"];
      readonly damageType?: DamageType;
      /** Only this kind of card: a hand card ("action") or an item. */
      readonly cardKind?: "action" | "item";
    }
  /** A boss shield (of this type, or any) is broken. */
  | { readonly on: "shieldBroken"; readonly damageType?: DamageType };

/** What a boss ability does. Mirrors a subset of the original's trigger actions (ANALYSIS §5.2). */
export type AbilityAction =
  /** Text shown to the players, e.g. special rules they resolve on the table. */
  | { readonly do: "message"; readonly text: string }
  /**
   * Only in a `cardPlayed` reaction: every Attack, Support, Protection and heal on the card the
   * boss reacts to is this much weaker (never below 0). Our rule.
   */
  | { readonly do: "weakenCard"; readonly amount: number }
  /**
   * Only in a `cardPlayed` reaction: the card the boss reacts to does nothing. The card and the
   * Action are still spent. Mirrors the original app's `DenyCard` trigger action (ANALYSIS §5.2).
   */
  | { readonly do: "denyCard" }
  /** The boss regains life, never above its starting life. */
  | { readonly do: "healBoss"; readonly amount: number }
  /** Adds to a boss shield (or all three), even outside the Shield phase. */
  | {
      readonly do: "raiseShield";
      readonly damageType: DamageType | "all";
      readonly amount: number;
    }
  /** Adds damage to this round's planned attacks against the target heroes. */
  | { readonly do: "strengthenAttacks"; readonly amount: number; readonly target: AbilityTarget }
  /**
   * Before the Attack phase: the target heroes' planned attacks go back and each gets a new one,
   * drawn from the attack deck like in the Planning phase. Mirrors the original app's
   * `RedrawAttacks` (docs/ANALYSIS.md §5.2).
   */
  | { readonly do: "redrawAttack"; readonly target: AbilityTarget }
  /**
   * This round's shields are raised again from scratch, like in the Shield phase. Nothing happens
   * in a round without shields. Mirrors the original app's `RedrawShields`.
   */
  | { readonly do: "redrawShields" }
  /**
   * Named attacks join the attack deck (every copy, shuffled in). Attacks already open are left
   * alone. Mirrors the original app's `EnDisableShieldOrAttack` (docs/ANALYSIS.md §5.8).
   */
  | { readonly do: "unlockAttacks"; readonly attacks: readonly string[] }
  /**
   * Named attacks leave the attack deck and its discard. An attack already planned this round
   * still hits. The boss's last open attack is never locked.
   */
  | { readonly do: "lockAttacks"; readonly attacks: readonly string[] }
  /** Gives the target heroes status tokens. */
  | {
      readonly do: "giveStatus";
      readonly status: StatusKind;
      readonly amount: number;
      readonly target: AbilityTarget;
    }
  /** The target heroes lose health right away (on the table). */
  | { readonly do: "damageHeroes"; readonly amount: number; readonly target: AbilityTarget }
  /** The boss becomes enraged now, even before its enrage round. */
  | { readonly do: "enrage" }
  /** The boss takes to the air: melee cards can't reach it until it lands (our rule). */
  | { readonly do: "takeOff" }
  /** The boss lands. With `forGood`, it can't leave the ground again for the rest of the fight. */
  | { readonly do: "land"; readonly forGood?: boolean }
  /**
   * The boss dives under water: only magic reaches it until it surfaces (our rule). Its guards
   * (e.g. tentacles) rise and take the melee and ranged damage meanwhile.
   */
  | { readonly do: "dive"; readonly guards?: GuardsDefinition }
  /** The boss surfaces; its guards sink. With `forGood`, it can't leave the ground again. */
  | { readonly do: "surface"; readonly forGood?: boolean }
  /** The boss burrows: ranged can't reach it until it emerges; its guards take the ranged hits. */
  | { readonly do: "burrow"; readonly guards?: GuardsDefinition }
  /** The boss breaks out of the ground; its guards go with it. `forGood`: it can't burrow again. */
  | { readonly do: "emerge"; readonly forGood?: boolean }
  /**
   * A new weak spot: one damage type, chosen at random and never the one it had, deals `bonus`
   * more per Attack or Support until the next weak spot.
   */
  | { readonly do: "weakSpot"; readonly bonus: number }
  /**
   * The boss charges a big attack: after `rounds` Attack phases (this round's counts) every hero
   * takes `damage`, unless the heroes deal `breakAt` damage to the boss first (shields count,
   * guards don't). Ignored while a charge is under way. Both numbers scale with difficulty.
   */
  | {
      readonly do: "charge";
      readonly name: string;
      readonly rounds: number;
      readonly damage: number;
      readonly breakAt: number;
    }
  /**
   * The hero who dealt the most damage last round is hunted this round: the boss's attack on them
   * gets `amount` stronger. Ties: one at random. Nobody dealt damage: nobody is hunted.
   */
  | { readonly do: "huntPrey"; readonly amount: number }
  /**
   * The hero who dealt the most damage last round (chosen as for huntPrey) is charmed this round:
   * the first Attack or Support damage they deal heals the boss instead (our rule).
   */
  | { readonly do: "charm" }
  /**
   * The boss offers its dice for this round (our rule): the heroes may push their luck for
   * damage past its shields, at the risk of stronger attacks. See dice.ts.
   */
  | { readonly do: "offerDice" }
  /**
   * From now on the players can't read the boss's numbers (our rule): the app hides its life,
   * its shields and the damage dealt to it until the fight ends. The rules don't change.
   */
  | { readonly do: "veil" }
  /**
   * The ground gives way and the fight moves underground for good (our rule): from now on a
   * hero's ranged damage is halved, rounded up. The app changes the scene.
   */
  | { readonly do: "caveIn" }
  /**
   * The boss shows its true form (our rule): charmed heroes are freed and its attack deck is
   * rebuilt from the boss's `trueForm` attacks. Attacks already planned stay.
   */
  | { readonly do: "unmask" }
  /**
   * The boss calls its young (our rule): guards that stand in front of it wherever it is.
   * While one lives, all damage of every type goes into them and none reaches the boss, and
   * each one adds `bite` to a random hero's attack at the start of every round.
   */
  | { readonly do: "callBrood"; readonly guards: GuardsDefinition; readonly bite: number }
  /**
   * The boss swallows a hero, chosen at random (our rule): they take `damage` every Attack
   * phase until the heroes have dealt `freeAt` damage to the boss. Both scale with difficulty.
   * Ignored while a hero is already inside. See cube.ts.
   */
  | { readonly do: "engulf"; readonly damage: number; readonly freeAt: number };

/** Guards a diving boss leaves above the water, e.g. tentacles (our rule). */
export interface GuardsDefinition {
  readonly name: string;
  /** How many per hero in the fight. */
  readonly perHero: number;
  /** Life of each, scaled by difficulty like the boss's attacks and shields. */
  readonly life: number;
}

/** An ability only fires while all of these hold. */
export interface AbilityCondition {
  readonly position?: BossPosition;
  /** true: only once it can't leave the ground again; false: only while it still can. */
  readonly grounded?: boolean;
  /** Only while boss life is at or below this % of its starting life. */
  readonly lifeAtMost?: number;
  /** true: only while enraged; false: only before. */
  readonly enraged?: boolean;
  /** Only while the boss's shield of this type is still up (above 0). */
  readonly shieldUp?: DamageType;
}

export interface BossAbilityDefinition {
  readonly name: string;
  readonly when: AbilityTrigger;
  /** Fires only when this holds, e.g. "take off" only while the boss is on the ground. */
  readonly if?: AbilityCondition;
  readonly then: readonly AbilityAction[];
  /** Fires at most once per fight. `lifeAtMost` abilities always fire only once. */
  readonly once?: boolean;
  /**
   * A reaction fires at most once per hero per round (our rule), so a hero who plays several
   * cards of a kind does not set it off again and again.
   */
  readonly limit?: "perHeroPerRound";
}

/**
 * A sticky boss swallows melee cards (our rule, see cube.ts): after a card with melee damage a
 * die is rolled, and on `faces` of its six faces (`enragedFaces` once enraged) the card stays in
 * the boss. `shakeAt` damage in one round (plus `shakeAtPerExtraHero` per hero above two) gets
 * every card back. A card is lost for the fight after `holdRounds` full rounds inside.
 */
export interface BossStickyDefinition {
  readonly faces: number;
  readonly enragedFaces: number;
  readonly shakeAt: number;
  readonly shakeAtPerExtraHero?: number;
  readonly holdRounds: number;
}

/**
 * What a boss does the first time it reaches 0 life instead of falling (our rule, see
 * laststand.ts).
 */
export type BossLastStandDefinition =
  | {
      readonly kind: "meltdown";
      /** Life of the exposed core per hero, scaled like boss life. */
      readonly coreLifePerHero: number;
      /** Attack phases until it explodes, this round's included. */
      readonly rounds: number;
      /** What the explosion deals to every hero, scaled by difficulty. */
      readonly damage: number;
    }
  | {
      readonly kind: "lastRoll";
      /** On a face this low the boss comes back; on a higher one it is defeated. */
      readonly returnFaces: number;
      /** The life it comes back with per hero, scaled like boss life. */
      readonly returnLifePerHero: number;
    }
  | {
      readonly kind: "split";
      /** Life of each of the two halves per hero, scaled like boss life. */
      readonly lifePerHero: number;
    };

export interface BossDefinition {
  readonly id: string;
  readonly name: string;
  /**
   * Boss life = (base + perHero × number of heroes) × the difficulty factor, rounded. Without
   * `difficulty` the boss has the same life at every level.
   */
  readonly life: {
    readonly base: number;
    readonly perHero?: number;
    /**
     * How life scales with the difficulty level: × (base + steps × perLevel), steps as in
     * DIFFICULTY_STEPS. The original app
     * scales boss life by difficulty the same way (docs/ANALYSIS.md §5.6, `BossVariant.GetFullLp`).
     */
    readonly difficulty?: BossDifficultyDefinition;
  };
  /**
   * Each round, every hero gets one attack drawn from a shuffled deck built from this list.
   * The deck reshuffles when empty. (How the original assigns attacks is an open question,
   * docs/ANALYSIS.md §9.)
   */
  readonly attacks: readonly BossAttackDefinition[];
  readonly shields?: BossShieldDefinition;
  readonly difficulty?: BossDifficultyDefinition;
  readonly enrage?: BossEnrageDefinition;
  readonly abilities?: readonly BossAbilityDefinition[];
  readonly sticky?: BossStickyDefinition;
  readonly lastStand?: BossLastStandDefinition;
  /** The boss's second self (our rule), used once an ability unmasks it. */
  readonly trueForm?: {
    readonly name: string;
    readonly attacks: readonly BossAttackDefinition[];
  };
}
