/**
 * Campaign progress (our rule): which stage is next, what the group has earned, and who is
 * playing. Plain data and pure functions; the app keeps one campaign in browser storage.
 * A campaign must never get stuck, so anything unreadable counts as "no campaign yet".
 */
import type { CampaignDefinition, CampaignReward } from "@bfc/content";
import {
  CHALLENGES,
  DEFAULT_RULES,
  type DifficultyLevel,
  type FightRules,
  type HeroState,
} from "@bfc/engine";
import type { KeyValueStore } from "../cards/library";

export const CAMPAIGN_KEY = "bfc.campaign.v1";

export interface SavedHero {
  /** The player's own name for the hero; "" when the app named it after its cards. */
  readonly name: string;
  /** null: the hero levelled up and the player has yet to scan the new Hero card. */
  readonly heroCardId: number | null;
  readonly classCardId: number;
}

export interface CampaignSave {
  readonly campaignId: string;
  /** Index of the next stage to fight. Equal to the number of stages: the campaign is won. */
  readonly next: number;
  /** The difficulty each beaten stage was won on, in stage order. */
  readonly wins: readonly DifficultyLevel[];
  /** The group of the last campaign fight, clockwise. */
  readonly group: readonly SavedHero[];
  /** The campaign's own difficulty and extra rules, apart from single fights. */
  readonly difficulty: DifficultyLevel;
  readonly rules: FightRules;
}

export type StageStatus = "beaten" | "next" | "locked";

/**
 * A campaign at its first stage. `keep` carries the group and settings over from an old one; if
 * its heroes had levelled up, the players scan their first Hero cards again.
 */
export function freshSave(campaign: CampaignDefinition, keep?: CampaignSave): CampaignSave {
  const levelled = campaign.stages
    .slice(0, keep?.next ?? 0)
    .some((stage) => stage.reward?.newHeroCards === true);
  return {
    campaignId: campaign.id,
    next: 0,
    wins: [],
    group: (keep?.group ?? []).map((hero) => (levelled ? { ...hero, heroCardId: null } : hero)),
    difficulty: keep?.difficulty ?? 0,
    rules: keep?.rules ?? DEFAULT_RULES,
  };
}

/** The group won stage `save.next`: unlock its reward and remember who played. */
export function recordWin(
  save: CampaignSave,
  campaign: CampaignDefinition,
  heroes: readonly Pick<HeroState, "name" | "heroCardId" | "classCardId">[],
  difficulty: DifficultyLevel,
): CampaignSave {
  const stage = campaign.stages[save.next];
  if (!stage) return save; // already won: nothing left to record
  const newHeroCards = stage.reward?.newHeroCards === true;
  return {
    ...save,
    next: save.next + 1,
    wins: [...save.wins, difficulty],
    group: heroes.map((hero) => ({
      name: hero.name,
      heroCardId: newHeroCards ? null : hero.heroCardId,
      classCardId: hero.classCardId,
    })),
  };
}

export function isWon(save: CampaignSave, campaign: CampaignDefinition): boolean {
  return save.next >= campaign.stages.length;
}

export function stageStatus(save: CampaignSave, index: number): StageStatus {
  return index < save.next ? "beaten" : index === save.next ? "next" : "locked";
}

/** Every reward step the group has earned, newest first. */
export function earnedRewards(save: CampaignSave, campaign: CampaignDefinition): CampaignReward[] {
  return campaign.stages
    .slice(0, save.next)
    .flatMap((stage) => (stage.reward ? [stage.reward] : []))
    .reverse();
}

function isDifficulty(value: unknown): value is DifficultyLevel {
  return value === 0 || value === 1 || value === 2 || value === 3;
}

function readHero(value: unknown): SavedHero | null {
  if (typeof value !== "object" || value === null) return null;
  const { name, heroCardId, classCardId } = value as Record<string, unknown>;
  if (typeof name !== "string" || typeof classCardId !== "number") return null;
  if (heroCardId !== null && typeof heroCardId !== "number") return null;
  return { name, heroCardId, classCardId };
}

function readRules(value: unknown): FightRules {
  const saved = (typeof value === "object" && value !== null ? value : {}) as Partial<FightRules>;
  return {
    teamCombos: saved.teamCombos === true,
    arenaEvents: saved.arenaEvents === true,
    trackHealth: saved.trackHealth === true,
    challenge:
      saved.challenge !== undefined && CHALLENGES.includes(saved.challenge)
        ? saved.challenge
        : DEFAULT_RULES.challenge,
  };
}

/** The saved campaign, or null when there is none or it cannot be used any more. */
export function readSave(
  store: KeyValueStore | null,
  campaigns: readonly CampaignDefinition[],
): CampaignSave | null {
  try {
    const raw = store?.getItem(CAMPAIGN_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Record<string, unknown> | null;
    if (typeof saved !== "object" || saved === null) return null;
    const campaign = campaigns.find((c) => c.id === saved.campaignId);
    if (!campaign) return null;
    const { next, wins, group, difficulty } = saved;
    if (typeof next !== "number" || !Number.isInteger(next)) return null;
    if (next < 0 || next > campaign.stages.length) return null;
    if (!Array.isArray(wins) || wins.length !== next || !wins.every(isDifficulty)) return null;
    if (!isDifficulty(difficulty) || !Array.isArray(group)) return null;
    return {
      campaignId: campaign.id,
      next,
      wins,
      // A hero that cannot be read is left out; the rest of the group stays.
      group: group.flatMap((hero) => readHero(hero) ?? []),
      difficulty,
      rules: readRules(saved.rules),
    };
  } catch {
    return null;
  }
}

export function writeSave(store: KeyValueStore | null, save: CampaignSave): void {
  try {
    store?.setItem(CAMPAIGN_KEY, JSON.stringify(save));
  } catch {
    // Storage full or blocked: the campaign still runs until the app closes.
  }
}
