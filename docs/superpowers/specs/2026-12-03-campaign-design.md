# Campaign mode (design)

Asked for on 2026-12-03: "I would like to also have a campaign option for this game, where you get
better and better cards. but also a single shot possibility." The owner chose physical cards as the
rewards and the "Milestones" approach (below). Our own bosses and our own words; nothing is copied
from the original app.

## Intent

In the original game the decks grow during the campaign, and our app ignores that: every fight
stands alone and stronger cards just make our bosses easier. The campaign gives the group a reason
to play our five bosses in a row, tells them when to take better cards from their own box, and
makes each later boss tougher to match.

## Goals

- Two ways to play, chosen on the first screen: **Single fight** (exactly as today) and
  **Campaign**.
- A campaign is a fixed ladder of our five bosses. Winning a fight unlocks a reward step: the app
  says which physical cards and items the players may now add.
- Later bosses are stronger, on top of the difficulty level the group picks.
- The campaign survives closing the app.

## Non-goals

- The app does not track or check anyone's deck (that was approach B).
- No new bosses, no new card effects, no new art or sound.
- No recreation of the original campaign: not its bosses, their order, their texts or pictures.

## Anti-goals

- A campaign that can get stuck: a lost fight, a missing player or a cleared storage must never
  leave the group unable to continue or start over.
- Any change to how a single fight plays.

## Constraints

- The engine stays pure: `dispatch(state, command) -> { state, events }`. Campaign progress is app
  state, not engine state.
- Campaigns are data, like bosses: a JSON file validated by a zod schema in `@bfc/content`, with a
  regenerated JSON schema.
- Every value taken from the rulebook is listed with its page in `docs/PLAN.md`. Reward texts are
  written in our own words.
- Plain English on screen, in the style of the existing screens.

## Approaches

| Approach                                                                                           | Trade-off                                                                      |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| **A. Milestones (chosen).** Fixed ladder; a reward step after each win; later bosses made tougher. | The app assumes the players took the rewards; it cannot see their decks.       |
| B. Tracked decks. Scan every new card; the boss scales to the real deck strength.                  | Fairest, but much scanning and bookkeeping at the table and far more to build. |
| C. Checklist only. The app remembers beaten bosses; players choose difficulty and cards.           | Quick, but nothing accounts for better cards, which was the question asked.    |

The owner picked A: it answers the question with the least work at the table.

## What the rulebook says (source for the reward steps)

| Rule                                                                                                                                                                                                                                        | Source |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| After the training fight: the remaining Action cards, and the Items Healing Potion (heals 8, one per hero per fight) and Backpack (draw 3, unlimited).                                                                                      | p. 9   |
| Between fights: health back to the start, Status tokens off, decks shuffled. Difficulty may be changed before every boss.                                                                                                                   | p. 10  |
| Loot cards: the first are handed out before boss 2 and more after every win. Each player picks one. One Loot card per star level in a deck. For every Loot card earned a player may remove one Action card; a deck keeps at least 20 cards. | p. 12  |
| Item Lucky Charm (play the top card of your draw pile) arrives with the first Loot.                                                                                                                                                         | p. 12  |
| Item Medical Bag (remove 2 of your own Status tokens).                                                                                                                                                                                      | p. 13  |
| Heroes level 2 (each hero's own ability), Items Waterskin (heals 3) and Grandpa's Glass Eye (Troll only).                                                                                                                                   | p. 14  |
| Heroes level 3 (more health).                                                                                                                                                                                                               | p. 14  |
| Class abilities.                                                                                                                                                                                                                            | p. 15  |

Not known: how many Loot cards the original hands out after each boss and at which star level (its
app decides). **Our call:** after every win each player takes one Loot card of the next star level,
starting at one star.

## The campaign file

`packages/content/campaigns/the-five.campaign.json`, loaded like the boss files.

| Stage | Boss           | Strength | Reward step after a win                                                                                |
| ----- | -------------- | -------- | ------------------------------------------------------------------------------------------------------ |
| 1     | Training Golem | 1.00     | "Full kit": the remaining Action cards; Healing Potion (one per hero) and Backpack.                    |
| 2     | Succubus       | 1.10     | "First loot": each player picks a one-star Loot card; Lucky Charm.                                     |
| 3     | Ash Wyvern     | 1.20     | "Veterans": a two-star Loot card each; heroes to level 2; Medical Bag, Waterskin, Grandpa's Glass Eye. |
| 4     | Old Starnose   | 1.30     | "Champions": a three-star Loot card each; heroes to level 3; class abilities.                          |
| 5     | Cthulhu        | 1.40     | The campaign is won.                                                                                   |

- The order is the measured difficulty order from the balance pass (PLAN §18).
- The group starts stage 1 with the starting decks only, no Items.
- Every reward step also repeats the standing rules: at most one Loot card per star level, you may
  remove one Action card per Loot card, keep at least 20 cards (p. 12).
- **Strength** multiplies the boss's life and its difficulty factor, so everything that factor
  scales grows with it: attacks, shields, guard life, charge damage and charge break values. The
  numbers are **our first guess**: the balance bots cannot play Loot cards, so they are not
  measured. They live in the campaign file so they are easy to change after real play.
- Schema, per stage: `bossId`, `strength` (positive number), `reward` (optional on the last stage)
  with `title` and `steps` (list of sentences). Top level: `id`, `name`, `stages` (at least one).
  A stage whose `bossId` is not a known boss fails the load like a bad boss file does (a
  `ContentError` from `packages/content/src/index.ts`; the zod schema cannot see boss ids).

## Engine change

`startFight` takes an optional `bossStrength` (default 1, must be above 0). It multiplies the
starting life (rounded; the Glass Boss challenge halves after that) and the difficulty factor
wherever it is used: `scaleByDifficulty` and the next-attack preview (`preview.ts`). It is kept in
the game state. A single fight never sets it. Nothing else in the engine changes.

## App behaviour

**First screen.** Above the boss list, a choice of two: "Single fight" and "Campaign". The last
choice is remembered. Single fight shows today's setup screen unchanged.

**Campaign screen.**

```
Campaign: The Five                         [Start over]
 1  Training Golem    beaten
 2  Succubus          next        [Fight the Succubus]
 3  Ash Wyvern        locked
 4  Old Starnose      locked
 5  Cthulhu           locked

Your decks now hold
 Full kit: the remaining Action cards; Healing Potion (one per hero) and Backpack.

Difficulty  ( ) Beginners (o) Advanced ( ) Professionals ( ) Insane
Extra rules ...
Heroes, clockwise around the table ...
```

- The ladder shows every stage as beaten, next or locked. Only the next boss can be fought.
- "Your decks now hold" lists every reward step earned so far, newest first.
- Difficulty, extra rules and the hero list are the same controls as in a single fight. The group
  of the last campaign fight is filled in already and can be changed (a player is missing, a new
  one joins); the difficulty can be changed before every boss (p. 10).
- The boss choice is replaced by the ladder; challenges stay available.

**After a win.** The existing end-of-fight recap stays; its button reads "See your reward" in a
campaign and leads to a reward screen: the boss beaten, the reward step's title and its sentences, the
standing Loot rules, and "Back to the campaign". Progress is saved the moment the fight is won, not
when the button is pressed.

**New hero cards.** Level 2 and level 3 heroes are separate physical cards with their own QR
codes (owner, 2026-12-03). The rewards of stages 3 and 4 carry `newHeroCards: true` in the
campaign file. Such a reward says so on the reward screen ("Swap your Hero card for the level 2
card and scan it"), and the filled-in group then keeps each player's name and Class card but
leaves the Hero card slot empty, so every player scans the new card before the next fight. A new
card the app does not know is taught the usual way.

**After a defeat or giving up.** "Try again" returns to the campaign screen with the same boss
next. Nothing is lost and nothing is unlocked.

**After stage 5.** A "campaign won" screen listing each boss with the difficulty it was beaten
on, and "Start over".

**Closing the app mid-fight.** Fights are not saved today and that stays so: the fight is gone
and the same boss is next.

**Single fights never touch the campaign.** Only a fight started from the campaign screen can
advance it. The campaign keeps its own difficulty and rules, apart from the single-fight ones.

**Start over.** Asks for confirmation, then clears progress. The remembered group stays.

**Saved state** (browser storage, one campaign): campaign id, index of the next stage, the group
(names and card ids), the difficulty and rules last used, and for each beaten stage the difficulty
it was won on. Unreadable or outdated saved state, or a campaign id that no longer exists, counts
as no campaign: the screen offers a fresh start rather than failing. A remembered hero whose
card the app no longer knows is left out of the filled-in group.

## Left to the builder

- Component and file split in `packages/app`, and the exact wording of screen texts.
- How the campaign screen reuses the setup screen's hero, difficulty and rules controls.
- Where the reward step is shown in the fight log, if at all.

## Our calls (not decided by the owner)

- One Loot card per player per win, one star level higher each time.
- The five reward steps and how the rulebook's ten-boss unlock order is folded into them.
- The strength numbers 1.00 to 1.40.
- One saved campaign at a time.
- The group may change between campaign fights.
