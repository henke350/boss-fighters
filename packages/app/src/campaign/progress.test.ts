import { BUILT_IN_CAMPAIGNS } from "@bfc/content";
import { DEFAULT_RULES } from "@bfc/engine";
import { describe, expect, it } from "vitest";
import type { KeyValueStore } from "../cards/library";
import {
  CAMPAIGN_KEY,
  earnedRewards,
  freshSave,
  isWon,
  readSave,
  recordWin,
  stageStatus,
  writeSave,
  type CampaignSave,
} from "./progress";

const campaign = BUILT_IN_CAMPAIGNS[0]!;
const GROUP = [
  { name: "Ada", heroCardId: 11, classCardId: 21 },
  { name: "Bo", heroCardId: 12, classCardId: 22 },
];

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const items = new Map(Object.entries(initial));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
  };
}

/** A campaign with the first `wins` stages beaten on Advanced. */
function after(wins: number): CampaignSave {
  let save = freshSave(campaign);
  for (let i = 0; i < wins; i++) save = recordWin(save, campaign, GROUP, 1);
  return save;
}

describe("campaign progress", () => {
  it("starts at the first boss with nothing earned", () => {
    const save = freshSave(campaign);
    expect(save).toEqual({
      campaignId: "the-five",
      next: 0,
      wins: [],
      group: [],
      difficulty: 0,
      rules: DEFAULT_RULES,
    });
    expect([0, 1, 2].map((i) => stageStatus(save, i))).toEqual(["next", "locked", "locked"]);
    expect(earnedRewards(save, campaign)).toEqual([]);
  });

  it("a win unlocks the next boss, remembers the group and the difficulty", () => {
    const save = recordWin(freshSave(campaign), campaign, GROUP, 2);
    expect(save.next).toBe(1);
    expect(save.wins).toEqual([2]);
    expect(save.group).toEqual(GROUP);
    expect([0, 1, 2].map((i) => stageStatus(save, i))).toEqual(["beaten", "next", "locked"]);
  });

  it("lists what the group has earned, newest first", () => {
    expect(earnedRewards(after(2), campaign).map((reward) => reward.title)).toEqual([
      "First loot",
      "Full kit",
    ]);
  });

  it("after a level-up reward every player has a new Hero card to scan", () => {
    // Stage 3 (Ash Wyvern) rewards level 2.
    expect(after(2).group).toEqual(GROUP);
    expect(after(3).group).toEqual([
      { name: "Ada", heroCardId: null, classCardId: 21 },
      { name: "Bo", heroCardId: null, classCardId: 22 },
    ]);
  });

  it("is won after the last boss, and a further win changes nothing", () => {
    const won = after(5);
    expect(isWon(after(4), campaign)).toBe(false);
    expect(isWon(won, campaign)).toBe(true);
    expect(won.wins).toHaveLength(5);
    expect(recordWin(won, campaign, GROUP, 3)).toBe(won);
  });

  it("starting over keeps the group and the settings", () => {
    const old = { ...after(2), difficulty: 2 as const };
    expect(freshSave(campaign, old)).toMatchObject({
      next: 0,
      wins: [],
      group: GROUP,
      difficulty: 2,
    });
  });

  it("starting over after a level-up asks for the first Hero cards again", () => {
    // After four wins the group holds level 3 Hero cards (scanned again after each level-up).
    const levelled = { ...after(4), group: GROUP };
    expect(freshSave(campaign, levelled).group).toEqual([
      { name: "Ada", heroCardId: null, classCardId: 21 },
      { name: "Bo", heroCardId: null, classCardId: 22 },
    ]);
  });
});

describe("the saved campaign", () => {
  it("comes back as it was written", () => {
    const store = memoryStore();
    const save = after(2);
    writeSave(store, save);
    expect(readSave(store, BUILT_IN_CAMPAIGNS)).toEqual(save);
  });

  it("is no campaign when nothing usable is stored", () => {
    const stored = (value: unknown) =>
      readSave(memoryStore({ [CAMPAIGN_KEY]: JSON.stringify(value) }), BUILT_IN_CAMPAIGNS);
    const good = after(2);
    expect(readSave(null, BUILT_IN_CAMPAIGNS)).toBeNull();
    expect(readSave(memoryStore(), BUILT_IN_CAMPAIGNS)).toBeNull();
    expect(readSave(memoryStore({ [CAMPAIGN_KEY]: "{not json" }), BUILT_IN_CAMPAIGNS)).toBeNull();
    expect(stored(null)).toBeNull();
    expect(stored({ ...good, campaignId: "gone" })).toBeNull();
    expect(stored({ ...good, next: 9 })).toBeNull();
    expect(stored({ ...good, next: 1.5 })).toBeNull();
    expect(stored({ ...good, wins: [1] })).toBeNull();
    expect(stored({ ...good, difficulty: 7 })).toBeNull();
    expect(stored(good)).toEqual(good);
  });

  it("leaves out a hero it cannot read and keeps the others; bad rules fall back to none", () => {
    const save = {
      ...after(1),
      group: [GROUP[0], { name: "Broken" }, "nonsense"],
      rules: { challenge: "made-up", teamCombos: true },
    };
    const read = readSave(
      memoryStore({ [CAMPAIGN_KEY]: JSON.stringify(save) }),
      BUILT_IN_CAMPAIGNS,
    );
    expect(read?.group).toEqual([GROUP[0]]);
    expect(read?.rules).toEqual({ ...DEFAULT_RULES, teamCombos: true });
  });

  it("a store that refuses to write does not stop the campaign", () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(() => writeSave(store, after(1))).not.toThrow();
  });
});
