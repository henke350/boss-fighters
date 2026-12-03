/**
 * Schemas for the data files. They mirror the engine's definition types
 * (packages/engine/src/definitions.ts); `types.check.ts` fails to compile if the two drift apart.
 *
 * Every field has a description: it shows up as a tooltip in editors that use the generated JSON
 * Schema (packages/content/schema/*.schema.json).
 */
import { DAMAGE_TYPES } from "@bfc/engine";
import { z } from "zod";

const wholeNumber = z.number().int();
const positive = wholeNumber.min(1);
const nonNegative = wholeNumber.min(0);

export const damageTypeSchema = z
  .enum(DAMAGE_TYPES)
  .describe("Damage type: melee, ranged or magic.");

export const statusKindSchema = z
  .enum(["poison", "panic", "paralysis", "fire", "curse"])
  .describe("Status token a hero receives.");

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
  ])
  .refine((v) => typeof v === "number" || v.random[0] <= v.random[1], {
    message: "random range: min must not be greater than max",
  })
  .describe("A fixed number, or { random: [min, max] }.");

const heroTargetSchema = z
  .enum(["self", "chosen", "all"])
  .describe("self: the hero who played the card; chosen: a hero of choice; all: every hero.");

export const cardEffectSchema = z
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
      .object({ kind: z.literal("note"), text: z.string().min(1) })
      .strict()
      .describe("Special rules text for the players."),
  ])
  .describe("One effect of an action card. Effects resolve in order.");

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
  ])
  .describe("A hero card, class card or action card.");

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
      .array(z.object({ status: statusKindSchema, amount: positive }).strict())
      .optional()
      .describe("Additional effects, applied only if the attack isn't reduced to 0."),
    copies: positive.optional().describe("Copies of this attack in the attack deck. Default 1."),
  })
  .strict();

export const bossShieldSchema = z
  .object({
    fromRound: positive.describe("First round with a Shield phase."),
    values: z
      .object({ melee: nonNegative, ranged: nonNegative, magic: nonNegative })
      .strict()
      .describe("Shield strength per damage type, renewed every round."),
    discardOverkill: z
      .boolean()
      .optional()
      .describe("true: damage beyond a breaking shield is lost. Default false: it hits the boss."),
  })
  .strict();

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
      })
      .strict(),
    attacks: z
      .array(bossAttackSchema)
      .min(1)
      .describe("The attack deck: each round every hero gets one attack drawn from it."),
    shields: bossShieldSchema.optional(),
  })
  .strict();

export type BossFile = z.infer<typeof bossFileSchema>;
export type CardFile = z.infer<typeof cardFileSchema>;
