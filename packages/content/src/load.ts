/**
 * Turn parsed JSON into engine definitions, with readable error messages.
 * Works in the browser and in Node: callers read the file, this only validates.
 */
import type { BossDefinition, CardCatalog, CardDefinition } from "@bfc/engine";
import { z } from "zod";
import {
  bossFileSchema,
  campaignFileSchema,
  cardFileSchema,
  cardSchema,
  type CampaignDefinition,
} from "./schemas";

export class ContentError extends Error {
  constructor(source: string, details: string) {
    super(`${source} is not valid:\n${details}`);
    this.name = "ContentError";
  }
}

/** Validate a boss file. `source` names the file in error messages. */
export function loadBoss(json: unknown, source = "boss file"): BossDefinition {
  const result = bossFileSchema.safeParse(json);
  if (!result.success) {
    throw new ContentError(source, z.prettifyError(result.error));
  }
  const { $schema, ...boss } = result.data; // $schema is only for editors
  return boss;
}

/** Validate a campaign file. Every stage must name one of `bossIds`. */
export function loadCampaign(
  json: unknown,
  source: string,
  bossIds: readonly string[],
): CampaignDefinition {
  const result = campaignFileSchema.safeParse(json);
  if (!result.success) {
    throw new ContentError(source, z.prettifyError(result.error));
  }
  const { $schema, ...campaign } = result.data; // $schema is only for editors
  const unknown = campaign.stages.filter((stage) => !bossIds.includes(stage.bossId));
  if (unknown.length > 0) {
    throw new ContentError(
      source,
      unknown.map((stage) => `There is no boss with id "${stage.bossId}".`).join("\n"),
    );
  }
  return campaign;
}

/** Validate a card file and index its cards by QR id. */
export function loadCards(json: unknown, source = "card file"): CardCatalog {
  const result = cardFileSchema.safeParse(json);
  if (!result.success) {
    throw new ContentError(source, z.prettifyError(result.error));
  }
  return Object.fromEntries(result.data.cards.map((card) => [card.id, card]));
}

/** Validate a single card, e.g. one described by the players at the table. */
export function loadCard(json: unknown, source = "card"): CardDefinition {
  const result = cardSchema.safeParse(json);
  if (!result.success) {
    throw new ContentError(source, z.prettifyError(result.error));
  }
  return result.data;
}

/** Combine card sets. Later sets win on duplicate ids (e.g. a personal set over a test set). */
export function mergeCards(...catalogs: CardCatalog[]): CardCatalog {
  return Object.assign({}, ...catalogs) as CardCatalog;
}
