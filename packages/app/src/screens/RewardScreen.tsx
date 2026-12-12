import type { CampaignReward } from "@bfc/content";
import { lootLines, type LootList } from "../campaign/lootlist";

interface Props {
  readonly bossName: string;
  /** What this win unlocked; undefined after the last boss. */
  readonly reward: CampaignReward | undefined;
  /** The players' own list of Loot cards per star level; may be empty. */
  readonly loot: LootList;
  /** The boss that is next on the ladder, if any. */
  readonly nextBossName: string | undefined;
  readonly onBack: () => void;
}

/**
 * The standing rules for Loot cards, in our words (rulebook p. 12): one Loot card per star level
 * in a deck, one Action card may leave per Loot card, and a deck keeps at least 20 cards.
 */
const LOOT_RULES =
  "A deck holds at most one Loot card of each star level. For every Loot card you have earned you may take one Action card out, as long as your deck keeps at least 20 cards. You may swap Loot cards before any fight.";

/** After a campaign win: what the players may now take from their box. */
export function RewardScreen({ bossName, reward, loot, nextBossName, onBack }: Props) {
  return (
    <main class="reward">
      <section class="reward-card" aria-labelledby="reward-title">
        <p class="reward-beaten">{bossName} is defeated</p>
        {reward ? (
          <>
            <h1 id="reward-title">{reward.title}</h1>
            <p>Take these from your box before the next fight:</p>
            <ul class="reward-steps">
              {reward.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
              {reward.newHeroCards && (
                <li>
                  Swap each Hero card for its next level. The app will ask every player to scan the
                  new Hero card.
                </li>
              )}
            </ul>
            {reward.starLevels && (
              <>
                <h2 class="reward-loot-title">The new Loot cards</h2>
                <ul class="reward-loot">
                  {lootLines(reward.starLevels, loot).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </>
            )}
            <p class="hint">{LOOT_RULES}</p>
            <p class="hint">
              Between fights: health back to full, Status tokens off, decks shuffled.
              {nextBossName && ` Next: ${nextBossName}.`}
            </p>
          </>
        ) : (
          <>
            <h1 id="reward-title">The campaign is won</h1>
            <p>Every boss has fallen. There is nothing left to unlock, only bragging rights.</p>
          </>
        )}
        <button type="button" class="primary big" onClick={onBack}>
          Back to the campaign
        </button>
      </section>
    </main>
  );
}
