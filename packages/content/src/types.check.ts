/**
 * Compile-time check that schema output matches the engine's definition types.
 * If someone changes one side without the other, `npm run typecheck` fails here.
 */
import type {
  AbilityAction,
  AbilityTrigger,
  BossDefinition,
  CardDefinition,
  CardEffect,
} from "@bfc/engine";
import type { z } from "zod";
import type {
  abilityActionSchema,
  abilityTriggerSchema,
  bossFileSchema,
  cardEffectSchema,
  cardSchema,
} from "./schemas";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Assignable<From, To> = [From] extends [To] ? true : false;

// Every valid file must be usable by the engine...
export const bossFits: Assignable<
  Omit<z.infer<typeof bossFileSchema>, "$schema">,
  BossDefinition
> = true;
export const cardFits: Assignable<z.infer<typeof cardSchema>, CardDefinition> = true;
// ...and every effect the engine knows must be expressible in a file.
export const effectKindsMatch: Same<z.infer<typeof cardEffectSchema>["kind"], CardEffect["kind"]> =
  true;
// ...and so must every ability trigger and action.
export const abilityTriggersMatch: Same<
  z.infer<typeof abilityTriggerSchema>["on"],
  AbilityTrigger["on"]
> = true;
export const abilityActionsMatch: Same<
  z.infer<typeof abilityActionSchema>["do"],
  AbilityAction["do"]
> = true;
