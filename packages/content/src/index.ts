/**
 * Built-in content: our own bosses and the practice card set, validated when this module loads.
 * Definitions of your physical cards live in gitignored `work/cards/` (see the app's card library).
 */
import type { BossDefinition, CardCatalog } from "@bfc/engine";
import ashWyvern from "../bosses/ash-wyvern.boss.json";
import cthulhu from "../bosses/cthulhu.boss.json";
import oldStarnose from "../bosses/old-starnose.boss.json";
import succubus from "../bosses/succubus.boss.json";
import trainingGolem from "../bosses/training-golem.boss.json";
import practiceCards from "../cards/practice.cards.json";
import { loadBoss, loadCards } from "./load";

export { ContentError, loadBoss, loadCard, loadCards, mergeCards } from "./load";
export * from "./schemas";

export const BUILT_IN_BOSSES: readonly BossDefinition[] = [
  loadBoss(trainingGolem, "bosses/training-golem.boss.json"),
  loadBoss(cthulhu, "bosses/cthulhu.boss.json"),
  loadBoss(ashWyvern, "bosses/ash-wyvern.boss.json"),
  loadBoss(oldStarnose, "bosses/old-starnose.boss.json"),
  loadBoss(succubus, "bosses/succubus.boss.json"),
];

export const PRACTICE_CARDS: CardCatalog = loadCards(practiceCards, "cards/practice.cards.json");
