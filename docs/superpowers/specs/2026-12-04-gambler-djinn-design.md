# Gambler Djinn, the sixth boss (design)

Approved in conversation on 2026-12-04 ("build The Gambler Djinn" → design proposed → "Yes, build
it"; the owner then added "what about it steals your card?"). Our own design, art (Codex) and sound
(ElevenLabs); nothing from the original game.

## Intent

A boss for a loud table: a smug genie who treats the fight as a game of chance, so no two fights
go the same way. The heroes get one lever against the luck, a re-spin that costs an action.

## Approaches

1. **A wheel that pays out at once, with a re-spin that undoes it.** Rejected: undoing a heal, a
   stolen card or healed heroes at the table is fiddly and error-prone.
2. **A wheel that only flags the round, read when damage is dealt.** Rejected: it rules out the
   results that change shields or swap attacks before the heroes act.
3. **A wheel that shows its result first and pays out with the first card of the round.** Chosen:
   the heroes see what is coming, decide whether to re-spin, and nothing ever has to be undone.

## The boss file

| Field       | Value                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| Life        | 2 + 22 per hero (46 with two heroes, 90 with four)                                                             |
| Shields     | From round 2: melee 3, ranged 3, magic 4, +1 per hero above two                                                |
| Difficulty  | Same as the others: factor 0.8 + 0.175 per level                                                               |
| Enraged     | From round 6, attacks +2                                                                                       |
| Attack deck | Coin Toss 4 ×2, Scimitar Sweep 5 ×2, Sandstorm 4 ×2, Snake Eyes 2 + 1 Panic, Cursed Coin 4 + 1 Curse, All In 6 |

One ability: **Wheel of Fortune**, every round from round 2: `{ "do": "spinWheel" }`.

The proposal said life 30 + 8 per hero, shields 4/4/5 and All In 7. The numbers above follow the
other bosses' current, play-tuned files instead (my call; All In is 6 because Jackpot doubles it).

## New rule: the wheel of fortune

`packages/engine/src/wheel.ts`. Seven results, each equally likely, from worst to best for the
heroes:

| Result         | This round                                                                 |
| -------------- | -------------------------------------------------------------------------- |
| Jackpot        | Every planned boss attack is doubled                                       |
| House Wins     | The boss heals 4 (never above its starting life)                           |
| Loaded Dice    | Every shield is 2 higher                                                   |
| Sticky Fingers | One hero, chosen at random, loses a hand card (taken blindly at the table) |
| Shuffle        | Two heroes, chosen at random, swap their incoming attacks                  |
| Your Lucky Day | Every hero heals 2                                                         |
| Bust           | The boss has no shields                                                    |

- The spin uses the fight's seeded random numbers, so a saved fight replays the same.
- **Enraged:** two spins, and the boss keeps the one higher in the table.
- **Pays out with the first card.** The result is shown when the round starts and takes effect
  when the first card of the round is played or passed (at the latest when the boss attacks).
- **Spin again:** before that first card, the hero whose turn it is may spend one Action to spin
  once more (command `respinWheel`). One spin, also when enraged; the new result stands and pays
  out at once. Once per round.
- Events: `wheelSpun`, `wheelSettled`, `cardStolen`, `attacksSwapped`, `shieldsDropped`; the
  results reuse `bossHealed`, `shieldRaised`, `attackStrengthened` and `healthChanged`.

Changes from the proposal, all my calls: the re-spin is limited to before the first card (so
nothing is undone); Your Lucky Day heals every hero 2 instead of the most wounded hero 3 (the app
only knows who is most wounded when it counts health); Sticky Fingers was added at the owner's
suggestion.

## App

- A wheel strip under the arena strip: the result, what it does in one sentence, and a
  "Spin again (1 action)" button while a re-spin is possible.
- Log lines for every event; a banner with the result; a code-drawn placeholder figure.
- Cues `wheelSpin`, `wheelJackpot`, `wheelBust`, `cardStolen`. Voice key `wheel:<result>`, which
  outranks the ability's own line.

## Sound, voice, music, art

Prompts in `docs/SOUND-PROMPTS.md` (his sounds, attack cards, two music tracks),
`docs/VOICE-LINES.md` (14 lines, voice Callum) and `docs/ART-PROMPTS.md` §9 (four poses and the
gambling den background).

## Not included

- The campaign: he is a single-fight boss. Adding him to "The Five" is a separate decision.
- A fifth "spinning the wheel" pose: the stage only shows the four standard poses today.
- Balance from real play: the numbers are untested at the table.
