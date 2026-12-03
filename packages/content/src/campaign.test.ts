import { describe, expect, it } from "vitest";
import { BUILT_IN_BOSSES, BUILT_IN_CAMPAIGNS, ContentError, loadCampaign } from "./index";

const BOSS_IDS = BUILT_IN_BOSSES.map((boss) => boss.id);
const stage = (bossId: string, strength = 1) => ({ bossId, strength });

describe("The Five, the built-in campaign", () => {
  const campaign = BUILT_IN_CAMPAIGNS[0]!;

  it("climbs our five bosses from the easiest to the hardest, each one tougher", () => {
    expect(campaign.id).toBe("the-five");
    expect(campaign.stages.map((s) => [s.bossId, s.strength])).toEqual([
      ["training-golem", 1],
      ["succubus", 1.1],
      ["ash-wyvern", 1.2],
      ["old-starnose", 1.3],
      ["cthulhu", 1.4],
    ]);
  });

  it("rewards every win but the last, and asks for new Hero cards at level 2 and level 3", () => {
    expect(campaign.stages.map((s) => s.reward?.title)).toEqual([
      "Full kit",
      "First loot",
      "Veterans",
      "Champions",
      undefined,
    ]);
    expect(campaign.stages.map((s) => s.reward?.newHeroCards === true)).toEqual([
      false,
      false,
      true,
      true,
      false,
    ]);
  });
});

describe("loadCampaign", () => {
  const file = (stages: unknown[]) => ({ id: "test", name: "Test", stages });

  it("accepts a campaign of known bosses", () => {
    const loaded = loadCampaign(file([stage("training-golem")]), "test file", BOSS_IDS);
    expect(loaded.stages).toHaveLength(1);
  });

  it("refuses a boss that does not exist, naming it", () => {
    expect(() => loadCampaign(file([stage("the-prince")]), "test file", BOSS_IDS)).toThrow(
      /no boss with id "the-prince"/,
    );
  });

  it("refuses a campaign without stages and a strength of 0", () => {
    expect(() => loadCampaign(file([]), "test file", BOSS_IDS)).toThrow(ContentError);
    expect(() => loadCampaign(file([stage("cthulhu", 0)]), "test file", BOSS_IDS)).toThrow(
      ContentError,
    );
  });
});
