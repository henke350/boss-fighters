/**
 * Schemas for the data files. They mirror the engine's definition types
 * (packages/engine/src/definitions.ts); `types.check.ts` fails to compile if the two drift apart.
 *
 * Every field has a description: it shows up as a tooltip in editors that use the generated JSON
 * Schema (packages/content/schema/*.schema.json).
 */
import { BOOSTED_ELEMENTS, BOSS_POSITIONS, DAMAGE_TYPES, STATUS_KINDS } from "@bfc/engine";
import { z } from "zod";

const wholeNumber = z.number().int();
const positive = wholeNumber.min(1);
const nonNegative = wholeNumber.min(0);

export const damageTypeSchema = z
  .enum(DAMAGE_TYPES)
  .describe("Damage type: melee, ranged or magic.");

export const statusKindSchema = z.enum(STATUS_KINDS).describe("Status token a hero receives.");

export const valueSchema = z
  .union([
    nonNegative,
    z
      .object({
        random: z
          .tuple([nonNegative, nonNegative])
          .describe("[min, max]: a random whole number in this range, both included."),
      })
      .strict(),
    z
      .object({
        round: positive.describe(
          "The round number times this: { round: 1 } is 1 in round 1, 2 in round 2.",
        ),
      })
      .strict(),
    z
      .object({
        bossAttack: positive.describe(
          "This many times the boss attack planned against the hero who plays the card.",
        ),
      })
      .strict(),
  ])
  .refine((v) => typeof v === "number" || !("random" in v) || v.random[0] <= v.random[1], {
    message: "random range: min must not be greater than max",
  })
  .describe(
    "A fixed number, { random: [min, max] }, { round: n } (n times the round number) or { bossAttack: n } (n times the boss attack on you).",
  );

const heroTargetSchema = z
  .enum(["self", "chosen", "all"])
  .describe("self: the hero who played the card; chosen: a hero of choice; all: every hero.");

const boostedElementSchema = z
  .enum(BOOSTED_ELEMENTS)
  .describe("Which effects get stronger: attack, support or protection.");

const simpleCardEffectSchema = z
  .discriminatedUnion("kind", [
    z
      .object({ kind: z.literal("attack"), damageType: damageTypeSchema, amount: valueSchema })
      .strict()
      .describe("Damage to the boss; the shield of the same type absorbs it first."),
    z
      .object({ kind: z.literal("support"), damageType: damageTypeSchema, amount: valueSchema })
      .strict()
      .describe("Damage that only works after an Attack of the same type this round."),
    z
      .object({ kind: z.literal("protection"), amount: valueSchema })
      .strict()
      .describe("Reduces the boss attack against one hero of choice."),
    z
      .object({ kind: z.literal("haste"), actions: positive })
      .strict()
      .describe("Lightning: extra actions, taken immediately."),
    z
      .object({ kind: z.literal("heal"), amount: positive, target: heroTargetSchema })
      .strict()
      .describe("Tells the table to heal; health is tracked on the counters."),
    z
      .object({ kind: z.literal("draw"), amount: positive, target: heroTargetSchema })
      .strict()
      .describe("Tells the table to draw cards."),
    z
      .object({ kind: z.literal("loseHealth"), amount: positive })
      .strict()
      .describe("The hero who played the card loses health."),
    z
      .object({ kind: z.literal("poisonBoss"), amount: positive })
      .strict()
      .describe("Poison tokens on the boss: 1 damage each per Status phase."),
    z
      .object({
        kind: z.literal("cureStatus"),
        amount: positive,
        target: z
          .enum(["self", "chosen"])
          .optional()
          .describe("self (or left out): your own tokens; chosen: a hero of choice."),
      })
      .strict()
      .describe("Remove up to this many status tokens (e.g. a medical bag)."),
    z
      .object({ kind: z.literal("grantAction"), actions: positive })
      .strict()
      .describe(
        "A hero of choice gets extra actions and takes them right after this card. After a heal or cure for a hero of choice on the same card, it is that hero.",
      ),
    z
      .object({ kind: z.literal("healByNextAttack") })
      .strict()
      .describe(
        "If the next hand card this hero plays has an Attack, a hero of choice heals by the strength of its first Attack.",
      ),
    z
      .object({ kind: z.literal("takeAttack") })
      .strict()
      .describe(
        "The boss attack on you is cancelled; you take the attack planned against another hero instead.",
      ),
    z
      .object({ kind: z.literal("playTopCard") })
      .strict()
      .describe("Play the top card of your draw pile for free; its Lightning is ignored."),
    z
      .object({ kind: z.literal("blockReaction") })
      .strict()
      .describe("The boss's next reaction ability doesn't happen."),
    z
      .object({ kind: z.literal("boostNextAttack"), amount: positive })
      .strict()
      .describe(
        "If the next hand card this hero plays has an Attack, its first Attack is this much stronger.",
      ),
    z
      .object({ kind: z.literal("bossLosesLife"), amount: positive })
      .strict()
      .describe("The boss loses this much life at once, whatever its shields."),
    z
      .object({
        kind: z.literal("lowerShield"),
        amount: positive,
        shield: damageTypeSchema
          .optional()
          .describe("Which shield. Left out: the players choose one that is still standing."),
      })
      .strict()
      .describe(
        "Lower a boss shield by this much. Not damage: what is left over does not reach the boss.",
      ),
    z
      .object({
        kind: z.literal("boostNext"),
        element: boostedElementSchema,
        amount: positive,
        damageType: damageTypeSchema.optional().describe("Only effects of this damage type."),
        every: z
          .literal(true)
          .optional()
          .describe("Every matching effect on that card; left out: only the first."),
      })
      .strict()
      .describe(
        "If the next hand card this hero plays has a matching effect, it is this much stronger. Lost on any other hand card and at the end of the round.",
      ),
    z
      .object({
        kind: z.literal("roundBonus"),
        element: boostedElementSchema,
        amount: positive,
        target: z
          .enum(["self", "chosen"])
          .describe("self: the hero who played the card; chosen: a hero of choice."),
      })
      .strict()
      .describe(
        "Until the end of the round, every matching effect the hero plays is this much stronger. The same card played again moves the bonus.",
      ),
    z
      .object({ kind: z.literal("repeatCard") })
      .strict()
      .describe(
        "The last card with an Attack played this fight (by anyone) resolves once more, for this hero. Its Lightning is ignored.",
      ),
    z
      .object({ kind: z.literal("repeatNext"), damageType: damageTypeSchema })
      .strict()
      .describe(
        "If the next hand card this hero plays has an Attack of this type, it resolves twice. The second time its Lightning is ignored.",
      ),
    z
      .object({ kind: z.literal("note"), text: z.string().min(1) })
      .strict()
      .describe("Special rules text for the players."),
  ])
  .describe("One effect of an action card or item.");

export const cardEffectSchema = z
  .discriminatedUnion("kind", [
    ...simpleCardEffectSchema.options,
    z
      .object({
        kind: z.literal("ifHealth"),
        atLeast: positive.describe("The health the hero must have at this point."),
        then: z.array(simpleCardEffectSchema).min(1).describe("What then happens."),
        text: z
          .string()
          .min(1)
          .describe(
            'The same in words, e.g. "draw 2 cards". Shown when the app does not keep health.',
          ),
      })
      .strict()
      .describe(
        "Effects that only happen if the hero now has this much health. Checked by the app with the 'health in the app' rule; otherwise the players are told.",
      ),
    z
      .object({
        kind: z.literal("ifDamage"),
        atLeast: positive.describe("The damage this card must have dealt so far."),
        then: z.array(simpleCardEffectSchema).min(1).describe("What then happens."),
      })
      .strict()
      .describe("Effects that only happen if this card has dealt this much damage."),
    z
      .object({
        kind: z.literal("ifShieldBroken"),
        then: z.array(simpleCardEffectSchema).min(1).describe("What then happens."),
      })
      .strict()
      .describe("Effects that only happen if this card broke a boss shield."),
  ])
  .describe("One effect of an action card or item. Effects resolve in order.");

const cardId = positive.describe("The number in the card's QR code.");
const cardName = z.string().min(1);

export const cardSchema = z
  .union([
    z
      .object({
        id: cardId,
        name: cardName,
        kind: z.enum(["hero", "class"]),
        health: positive,
        handSize: nonNegative,
      })
      .strict(),
    z
      .object({
        id: cardId,
        name: cardName,
        kind: z.literal("action"),
        effects: z.array(cardEffectSchema).min(1),
      })
      .strict(),
    z
      .object({
        id: cardId,
        name: cardName,
        kind: z.literal("item"),
        effects: z.array(cardEffectSchema).min(1),
        usesPerHero: positive
          .optional()
          .describe("How often each hero may use it per fight. Leave out for no limit."),
      })
      .strict(),
  ])
  .describe("A hero card, class card, action card or item.");

export const cardFileSchema = z
  .object({
    $schema: z.string().optional(),
    name: z.string().min(1).describe("Name of this card set."),
    cards: z
      .array(cardSchema)
      .min(1)
      .superRefine((cards, ctx) => {
        const seen = new Set<number>();
        cards.forEach((card, index) => {
          if (seen.has(card.id)) {
            ctx.addIssue({
              code: "custom",
              path: [index, "id"],
              message: `duplicate card id ${card.id}`,
            });
          }
          seen.add(card.id);
        });
      }),
  })
  .strict();

export const bossAttackSchema = z
  .object({
    name: z.string().min(1),
    value: nonNegative.describe("Damage the targeted hero takes unless reduced."),
    effects: z
      .array(
        z
          .object({
            status: statusKindSchema,
            amount: positive,
            everyone: z.boolean().optional().describe("Every hero gets it, not only the one hit."),
          })
          .strict(),
      )
      .optional()
      .describe("Additional effects, applied only if the attack isn't reduced to 0."),
    heal: positive
      .optional()
      .describe("Life the boss regains when this attack hits, never above its starting life."),
    copies: positive.optional().describe("Copies of this attack in the attack deck. Default 1."),
    difficulty: z
      .object({
        base: z.number().positive().describe("Factor at Beginners (level 0)."),
        perLevel: z
          .number()
          .min(0)
          .describe(
            "Added to the factor per step: Beginners 0, Advanced 1, Professionals 2, Insane 2.6.",
          ),
      })
      .strict()
      .optional()
      .describe(
        "This attack's own scaling, used instead of the boss's difficulty: value × (base + steps × perLevel), rounded. { base: 1, perLevel: 0 } keeps it the same on every level. Leave out to use the boss's scaling.",
      ),
    locked: z
      .boolean()
      .optional()
      .describe("Left out of the attack deck until an ability unlocks it (unlockAttacks)."),
    secret: z
      .boolean()
      .optional()
      .describe("The players see the name but not the strength until the attack hits."),
  })
  .strict();

const shieldValueSchema = z
  .union([
    nonNegative,
    z
      .array(nonNegative)
      .min(1)
      .describe(
        "A pool: each round draws one value from a shuffled deck of these, no repeats until it is used up, then it reshuffles.",
      ),
  ])
  .describe("One strength, the same every round, or a pool of strengths to draw from.");

export const bossShieldSchema = z
  .object({
    fromRound: positive.describe("First round with a Shield phase."),
    values: z
      .object({ melee: shieldValueSchema, ranged: shieldValueSchema, magic: shieldValueSchema })
      .strict()
      .describe("Shield strength per damage type, renewed every round."),
    perExtraHero: nonNegative
      .optional()
      .describe("Added to every shield for each hero above two. Default 0."),
    discardOverkill: z
      .boolean()
      .optional()
      .describe("true: damage beyond a breaking shield is lost. Default false: it hits the boss."),
    persistent: z
      .boolean()
      .optional()
      .describe(
        "true: a damaged shield keeps its remaining value into the next round; only a broken one is raised fresh. Default false: shields are renewed every round.",
      ),
  })
  .strict();

const abilityTargetSchema = z
  .enum(["active", "all", "random", "hunted"])
  .describe(
    "active: the hero whose action set it off (random if nobody is acting); all; random: one hero; hunted: the boss's prey this round.",
  );

const guardsSchema = z
  .object({
    name: z.string().min(1).describe("e.g. Tentacle"),
    perHero: positive.describe("How many per hero."),
    life: positive.describe("Life of each, scaled by difficulty."),
  })
  .strict();

const effectKinds = cardEffectSchema.options.map((option) => option.shape.kind.value);

export const abilityTriggerSchema = z
  .discriminatedUnion("on", [
    z
      .object({
        on: z.literal("roundStart"),
        round: positive.optional().describe("Only in this round."),
        from: positive.optional().describe("First round it fires. Default 1."),
        every: positive.optional().describe("Then every this many rounds. Default 1."),
      })
      .strict()
      .describe("At the start of a round, after attacks and shields are set."),
    z
      .object({ on: z.literal("lifeAtMost"), percent: positive.max(100) })
      .strict()
      .describe("Once, when boss life drops to or below this % of its starting life."),
    z
      .object({
        on: z.literal("cardPlayed"),
        effect: z.enum(effectKinds).optional().describe("Only cards with an effect of this kind."),
        damageType: damageTypeSchema.optional().describe("Only cards with this damage type."),
        cardKind: z
          .enum(["action", "item"])
          .optional()
          .describe("Only this kind of card: a hand card or an item."),
      })
      .strict()
      .describe("A reaction: when a card is scanned, before its effects."),
    z
      .object({ on: z.literal("shieldBroken"), damageType: damageTypeSchema.optional() })
      .strict()
      .describe("When a boss shield (of this type, or any) breaks."),
  ])
  .describe("When the ability goes off.");

export const abilityActionSchema = z
  .discriminatedUnion("do", [
    z.object({ do: z.literal("message"), text: z.string().min(1) }).strict(),
    z
      .object({ do: z.literal("weakenCard"), amount: positive })
      .strict()
      .describe(
        "Only in a cardPlayed reaction: the card's Attacks, Supports, Protection and heals are this much weaker (not below 0).",
      ),
    z
      .object({ do: z.literal("denyCard") })
      .strict()
      .describe(
        "Only in a cardPlayed reaction: the card does nothing. The card and the Action are still spent.",
      ),
    z.object({ do: z.literal("healBoss"), amount: positive }).strict(),
    z
      .object({
        do: z.literal("raiseShield"),
        damageType: z.union([damageTypeSchema, z.literal("all")]),
        amount: positive,
      })
      .strict(),
    z
      .object({
        do: z.literal("strengthenAttacks"),
        amount: wholeNumber,
        target: abilityTargetSchema,
      })
      .strict()
      .describe("Adds damage to this round's attacks against the target heroes."),
    z
      .object({ do: z.literal("redrawAttack"), target: abilityTargetSchema })
      .strict()
      .describe(
        "Before the Attack phase: the target heroes' attacks this round go back and each gets a new one from the attack deck.",
      ),
    z
      .object({
        do: z.literal("unlockAttacks"),
        attacks: z.array(z.string().min(1)).min(1).describe("Names of the attacks to unlock."),
      })
      .strict()
      .describe("Named locked attacks join the attack deck, every copy, shuffled in."),
    z
      .object({
        do: z.literal("lockAttacks"),
        attacks: z.array(z.string().min(1)).min(1).describe("Names of the attacks to lock."),
      })
      .strict()
      .describe(
        "Named attacks leave the attack deck; one already planned this round still hits. The last open attack is never locked.",
      ),
    z
      .object({ do: z.literal("redrawShields") })
      .strict()
      .describe(
        "The boss raises this round's shields again from scratch. Nothing without shields.",
      ),
    z
      .object({
        do: z.literal("giveStatus"),
        status: statusKindSchema,
        amount: positive,
        target: abilityTargetSchema,
      })
      .strict(),
    z
      .object({ do: z.literal("damageHeroes"), amount: positive, target: abilityTargetSchema })
      .strict(),
    z.object({ do: z.literal("enrage") }).strict(),
    z
      .object({ do: z.literal("takeOff") })
      .strict()
      .describe("The boss flies: melee cards can't reach it until it lands."),
    z
      .object({ do: z.literal("land"), forGood: z.boolean().optional() })
      .strict()
      .describe("The boss lands. forGood: it can't leave the ground again this fight."),
    z
      .object({
        do: z.literal("dive"),
        guards: guardsSchema
          .optional()
          .describe("Left above the water; they take the melee and ranged damage."),
      })
      .strict()
      .describe("The boss dives: only magic reaches it until it surfaces."),
    z
      .object({ do: z.literal("surface"), forGood: z.boolean().optional() })
      .strict()
      .describe("The boss surfaces and its guards sink. forGood: it can't dive again."),
    z
      .object({
        do: z.literal("burrow"),
        guards: guardsSchema
          .optional()
          .describe("Left on the surface; they take the ranged damage."),
      })
      .strict()
      .describe("The boss burrows: ranged can't reach it until it emerges."),
    z
      .object({ do: z.literal("emerge"), forGood: z.boolean().optional() })
      .strict()
      .describe("The boss breaks out of the ground. forGood: it can't burrow again."),
    z
      .object({ do: z.literal("weakSpot"), bonus: positive })
      .strict()
      .describe(
        "A new weak spot: a random damage type (never the last one) deals bonus more per Attack or Support.",
      ),
    z
      .object({
        do: z.literal("charge"),
        name: z.string().min(1).describe("e.g. Inferno"),
        rounds: positive.describe("Attack phases until it goes off; this round's counts."),
        damage: positive.describe("Damage to every hero when it goes off, scaled by difficulty."),
        breakAt: positive.describe("Damage the heroes must deal to stop it, scaled by difficulty."),
      })
      .strict()
      .describe("The boss charges a big attack the heroes can stop by hitting it hard enough."),
    z
      .object({ do: z.literal("huntPrey"), amount: positive })
      .strict()
      .describe(
        "The boss hunts the hero who dealt the most damage last round: that hero's attack gets amount stronger.",
      ),
    z
      .object({ do: z.literal("charm") })
      .strict()
      .describe(
        "The boss charms the hero who dealt the most damage last round: their first hit this round heals it instead.",
      ),
    z
      .object({ do: z.literal("offerDice") })
      .strict()
      .describe(
        "The boss offers its dice for this round: the heroes may roll for damage past its shields, as often as they dare; a bust makes its attacks stronger. Enraged, the stakes double.",
      ),
    z
      .object({
        do: z.literal("callBrood"),
        guards: guardsSchema,
        bite: positive.describe("Added to a random hero's attack per living one, every round."),
      })
      .strict()
      .describe(
        "The boss calls its young: while one lives, every hit of every type goes into them and none reaches the boss, and each one bites a random hero at the start of every round.",
      ),
    z
      .object({ do: z.literal("caveIn") })
      .strict()
      .describe(
        "The fight moves underground for good: a hero's ranged damage is halved, rounded up, and the app changes the scene.",
      ),
    z
      .object({ do: z.literal("unmask") })
      .strict()
      .describe(
        "The boss shows its true form: charmed heroes are freed and its attack deck is rebuilt from `trueForm`.",
      ),
    z
      .object({ do: z.literal("veil") })
      .strict()
      .describe(
        "From now on the app hides the boss's life, shields and the damage dealt to it from the players. The rules don't change.",
      ),
    z
      .object({ do: z.literal("engulf"), damage: positive, freeAt: positive })
      .strict()
      .describe(
        "The boss swallows a random hero: they take `damage` every Attack phase until the heroes have dealt `freeAt` damage to the boss. Both scale with difficulty.",
      ),
  ])
  .describe("What the ability does.");

export const bossAbilitySchema = z
  .object({
    name: z.string().min(1),
    when: abilityTriggerSchema,
    if: z
      .object({
        position: z.enum(BOSS_POSITIONS).optional(),
        grounded: z.boolean().optional().describe("true: down for good; false: can still move."),
        lifeAtMost: positive
          .max(100)
          .optional()
          .describe("Only while boss life is at or below this % of its starting life."),
        enraged: z.boolean().optional().describe("true: only while enraged; false: only before."),
        shieldUp: damageTypeSchema
          .optional()
          .describe("Only while the boss's shield of this type is above 0."),
      })
      .strict()
      .optional()
      .describe("Fires only while this holds, e.g. take off only from the ground."),
    then: z.array(abilityActionSchema).min(1),
    once: z.boolean().optional().describe("Fires at most once per fight."),
    limit: z
      .literal("perHeroPerRound")
      .optional()
      .describe("A reaction fires at most once per hero per round."),
  })
  .strict()
  .refine(
    (ability) =>
      ability.when.on === "cardPlayed" ||
      ability.then.every((action) => action.do !== "weakenCard" && action.do !== "denyCard"),
    { message: "weakenCard and denyCard only work in a cardPlayed reaction.", path: ["then"] },
  );

export const bossFileSchema = z
  .object({
    $schema: z.string().optional(),
    id: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "use lowercase letters, digits and dashes")
      .describe("Unique id, e.g. training-golem."),
    name: z.string().min(1),
    life: z
      .object({
        base: positive,
        perHero: nonNegative.optional().describe("Extra life per hero in the fight."),
        difficulty: z
          .object({
            base: z.number().positive().describe("Life factor at Beginners (level 0)."),
            perLevel: z
              .number()
              .min(0)
              .describe(
                "Added to the life factor per step: Beginners 0, Advanced 1, Professionals 2, Insane 2.6.",
              ),
          })
          .strict()
          .optional()
          .describe(
            "How boss life scales with the difficulty level: × (base + steps × perLevel), rounded, where steps is 0, 1, 2 and 2.6 from Beginners to Insane. Leave out for the same life at every level.",
          ),
      })
      .strict(),
    attacks: z
      .array(bossAttackSchema)
      .min(1)
      .describe("The attack deck: each round every hero gets one attack drawn from it."),
    shields: bossShieldSchema.optional(),
    difficulty: z
      .object({
        base: z.number().positive().describe("Factor at Beginners (level 0)."),
        perLevel: z
          .number()
          .min(0)
          .describe(
            "Added to the factor per step: Beginners 0, Advanced 1, Professionals 2, Insane 2.6.",
          ),
      })
      .strict()
      .optional()
      .describe(
        "Attack and shield values × (base + steps × perLevel), rounded, where steps is 0, 1, 2 and 2.6 from Beginners to Insane. Leave out: no scaling.",
      ),
    enrage: z
      .object({
        round: positive.describe("First round the boss is enraged."),
        attackBonus: wholeNumber.describe(
          "Added to every attack while enraged, before difficulty scaling.",
        ),
        growth: z
          .number()
          .min(0)
          .optional()
          .describe(
            "Added to the bonus for each round the boss has already been enraged, like the original's enrage gain. Default 0.",
          ),
      })
      .strict()
      .optional(),
    abilities: z.array(bossAbilitySchema).optional().describe("Boss abilities, checked in order."),
    sticky: z
      .object({
        faces: wholeNumber
          .min(1)
          .max(5)
          .describe("Faces of the six-sided die on which a melee card sticks."),
        enragedFaces: wholeNumber.min(1).max(5).describe("The same, once the boss is enraged."),
        shakeAt: positive.describe("Damage in one round that makes the boss give every card back."),
        shakeAtPerExtraHero: nonNegative
          .optional()
          .describe("Added to shakeAt per hero above two."),
        holdRounds: positive.describe(
          "Full rounds a card may stay inside before it is lost for the fight.",
        ),
      })
      .strict()
      .optional()
      .describe("A sticky boss swallows melee cards: a die is rolled after each one."),
    trueForm: z
      .object({
        name: z.string().min(1),
        attacks: z.array(bossAttackSchema).min(1),
      })
      .strict()
      .optional()
      .describe(
        "The boss's second self, used once an ability unmasks it: a new name and attack list.",
      ),
    lastStand: z
      .discriminatedUnion("kind", [
        z
          .object({
            kind: z.literal("meltdown"),
            coreLifePerHero: positive.describe("Life of the exposed core per hero."),
            rounds: positive.describe("Attack phases until it explodes, this round's included."),
            damage: positive.describe(
              "What the explosion deals to every hero; scales with difficulty.",
            ),
          })
          .strict()
          .describe(
            "The core is exposed and counts down: destroy it in time, or it explodes over every hero before the boss falls.",
          ),
        z
          .object({
            kind: z.literal("lastRoll"),
            returnFaces: wholeNumber
              .min(1)
              .max(5)
              .describe("On a face this low the boss comes back; on a higher one it is defeated."),
            returnLifePerHero: positive.describe("The life it comes back with, per hero."),
          })
          .strict()
          .describe(
            "One hero rolls a die: the boss is defeated, or comes back enraged with a little life.",
          ),
        z
          .object({
            kind: z.literal("split"),
            lifePerHero: positive.describe("Life of each of the two halves, per hero."),
          })
          .strict()
          .describe(
            "The boss bursts into two halves; the players choose which one to hit, and both must be destroyed.",
          ),
      ])
      .optional()
      .describe("What the boss does the first time it reaches 0 life instead of falling."),
  })
  .strict()
  .superRefine((boss, ctx) => {
    // Locked attacks: the boss needs an open attack to draw, and abilities must name real ones.
    const lists = [boss.attacks, ...(boss.trueForm ? [boss.trueForm.attacks] : [])];
    for (const [i, list] of lists.entries()) {
      if (list.every((attack) => attack.locked)) {
        ctx.addIssue({
          code: "custom",
          message: "At least one attack must be open (not locked).",
          path: i === 0 ? ["attacks"] : ["trueForm", "attacks"],
        });
      }
    }
    const known = new Set(lists.flat().map((attack) => attack.name));
    for (const [a, ability] of (boss.abilities ?? []).entries()) {
      for (const [t, action] of ability.then.entries()) {
        if (action.do !== "unlockAttacks" && action.do !== "lockAttacks") continue;
        for (const name of action.attacks) {
          if (!known.has(name)) {
            ctx.addIssue({
              code: "custom",
              message: `No attack is called "${name}".`,
              path: ["abilities", a, "then", t, "attacks"],
            });
          }
        }
      }
    }
  });

/** What the players may add to their decks after winning a campaign stage (their own cards). */
export const campaignRewardSchema = z
  .object({
    title: z.string().min(1).describe('Short name of the reward step, e.g. "First loot".'),
    steps: z
      .array(z.string().min(1))
      .min(1)
      .describe("What to take from the box, one sentence each, in our own words."),
    starLevels: z
      .array(z.number().int().min(1).max(10))
      .min(1)
      .optional()
      .describe(
        "Star levels of the Loot cards this win unlocks. The app names the cards from the players' own local list, if there is one.",
      ),
    newHeroCards: z
      .boolean()
      .optional()
      .describe("The heroes level up: every player scans a new Hero card before the next fight."),
  })
  .strict();

export const campaignStageSchema = z
  .object({
    bossId: z.string().min(1).describe("Id of a built-in boss."),
    strength: z
      .number()
      .positive()
      .describe("Multiplies the boss's life and difficulty factor. 1 = as written."),
    reward: campaignRewardSchema.optional().describe("Leave out on the last stage."),
  })
  .strict();

/** A campaign (our rule): bosses fought in order, each win unlocking a reward step. */
export const campaignFileSchema = z
  .object({
    $schema: z.string().optional(),
    id: z.string().min(1),
    name: z.string().min(1),
    stages: z.array(campaignStageSchema).min(1),
  })
  .strict();

export type CampaignReward = z.infer<typeof campaignRewardSchema>;
export type CampaignStage = z.infer<typeof campaignStageSchema>;
export type CampaignDefinition = Omit<z.infer<typeof campaignFileSchema>, "$schema">;
export type BossFile = z.infer<typeof bossFileSchema>;
export type CardFile = z.infer<typeof cardFileSchema>;
