import type { CampaignDefinition } from "@bfc/content";
import { DIFFICULTY_LEVELS, type BossDefinition } from "@bfc/engine";
import { useState } from "preact/hooks";
import {
  earnedRewards,
  isWon,
  stageStatus,
  type CampaignSave,
  type StageStatus,
} from "../campaign/progress";

interface Props {
  readonly campaign: CampaignDefinition;
  readonly save: CampaignSave;
  readonly bosses: readonly BossDefinition[];
  readonly onStartOver: () => void;
}

const STATUS_TEXT: Record<StageStatus, string> = {
  beaten: "Beaten",
  next: "Next",
  locked: "Locked",
};

/** The campaign on the setup screen: the ladder of bosses and what the group has earned. */
export function CampaignPanel({ campaign, save, bosses, onStartOver }: Props) {
  const [confirming, setConfirming] = useState(false);
  const won = isWon(save, campaign);
  const rewards = earnedRewards(save, campaign);
  const bossName = (id: string) => bosses.find((boss) => boss.id === id)?.name ?? id;

  return (
    <section class="campaign" aria-labelledby="campaign-title">
      <header class="campaign-head">
        <h2 id="campaign-title">Campaign: {campaign.name}</h2>
        {save.next > 0 &&
          (confirming ? (
            <span class="campaign-confirm" role="alert">
              Start again at the first boss?
              <button
                type="button"
                class="danger"
                onClick={() => {
                  setConfirming(false);
                  onStartOver();
                }}
              >
                Yes, start over
              </button>
              <button type="button" class="quiet" onClick={() => setConfirming(false)}>
                Keep the campaign
              </button>
            </span>
          ) : (
            <button type="button" class="quiet" onClick={() => setConfirming(true)}>
              Start over
            </button>
          ))}
      </header>

      {won && (
        <p class="campaign-won" role="status">
          You have beaten all {campaign.stages.length} bosses. Start over to climb again, perhaps on
          a harder level.
        </p>
      )}

      <ol class="ladder">
        {campaign.stages.map((stage, index) => {
          const status = stageStatus(save, index);
          const wonOn = save.wins[index];
          return (
            <li
              key={stage.bossId}
              class={`ladder-stage ladder-${status}`}
              aria-current={status === "next" ? "step" : undefined}
            >
              <span class="ladder-boss">{bossName(stage.bossId)}</span>
              <span class="ladder-status">
                {STATUS_TEXT[status]}
                {wonOn !== undefined && ` on ${DIFFICULTY_LEVELS[wonOn]}`}
              </span>
            </li>
          );
        })}
      </ol>

      <div class="campaign-decks">
        <h3>Your decks now hold</h3>
        {rewards.length === 0 ? (
          <p class="hint">
            Your starting decks only, and no Items yet. Every boss you beat adds something.
          </p>
        ) : (
          <ul>
            {rewards.map((reward) => (
              <li key={reward.title}>
                <strong>{reward.title}.</strong> {reward.steps.join(" ")}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
