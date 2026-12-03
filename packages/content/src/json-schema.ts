/** JSON Schema versions of the data schemas (written to packages/content/schema/). */
import { z } from "zod";
import { bossFileSchema, campaignFileSchema, cardFileSchema } from "./schemas";

export function jsonSchemas(): Record<string, unknown> {
  return {
    "boss.schema.json": {
      title: "Boss",
      ...z.toJSONSchema(bossFileSchema, { target: "draft-7", io: "input" }),
    },
    "campaign.schema.json": {
      title: "Campaign",
      ...z.toJSONSchema(campaignFileSchema, { target: "draft-7", io: "input" }),
    },
    "cards.schema.json": {
      title: "Card set",
      ...z.toJSONSchema(cardFileSchema, { target: "draft-7", io: "input" }),
    },
  };
}
