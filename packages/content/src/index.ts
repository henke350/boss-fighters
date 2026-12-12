/**
 * Built-in content: our own bosses and the practice card set, validated when this module loads.
 * Definitions of your physical cards live in gitignored `work/cards/` (see the app's card library).
 */
import type { BossDefinition, CardCatalog } from "@bfc/engine";
import ashWyvern from "../bosses/ash-wyvern.boss.json";
import cthulhu from "../bosses/cthulhu.boss.json";
import gamblerDjinn from "../bosses/gambler-djinn.boss.json";
import gluttonCube from "../bosses/glutton-cube.boss.json";
import oldStarnose from "../bosses/old-starnose.boss.json";
import succubus from "../bosses/succubus.boss.json";
import trainingGolem from "../bosses/training-golem.boss.json";
import theSeven from "../campaigns/the-seven.campaign.json";
import practiceCards from "../cards/practice.cards.json";
import { loadBoss, loadCampaign, loadCards } from "./load";
import type { CampaignDefinition } from "./schemas";

export { ContentError, loadBoss, loadCampaign, loadCard, loadCards, mergeCards } from "./load";
export * from "./schemas";

export const BUILT_IN_BOSSES: readonly BossDefinition[] = [
  loadBoss(trainingGolem, "bosses/training-golem.boss.json"),
  loadBoss(cthulhu, "bosses/cthulhu.boss.json"),
  loadBoss(ashWyvern, "bosses/ash-wyvern.boss.json"),
  loadBoss(oldStarnose, "bosses/old-starnose.boss.json"),
  loadBoss(succubus, "bosses/succubus.boss.json"),
  loadBoss(gamblerDjinn, "bosses/gambler-djinn.boss.json"),
  loadBoss(gluttonCube, "bosses/glutton-cube.boss.json"),
];

/** Campaigns (our rule): the built-in bosses in a fixed order, each with a reward step. */
export const BUILT_IN_CAMPAIGNS: readonly CampaignDefinition[] = [
  loadCampaign(
    theSeven,
    "campaigns/the-seven.campaign.json",
    BUILT_IN_BOSSES.map((boss) => boss.id),
  ),
];

export const PRACTICE_CARDS: CardCatalog = loadCards(practiceCards, "cards/practice.cards.json");
