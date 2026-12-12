# Gambler Djinn, the sixth boss (design)

Approved in conversation on 2026-12-04 ("build The Gambler Djinn" → design proposed → "Yes, build
it"). Our own design, art (Codex) and sound (ElevenLabs); nothing from the original game.

**Revised the same day.** The first version gave him a wheel of fortune with seven random results.
After playing it the owner said "the wheel spin does not work well. Find another feature for him",
asked for "some kind of push your luck mechanic", approved the dice rule below with "Yes, build
it. also make an animation of the dice". The wheel is removed completely.

## Intent

A boss for a loud table: a smug genie who treats the fight as a game of chance. The luck is in the
players' hands: they decide how far to push it, and the whole table sees the risk grow.

## Approaches

1. **A wheel of fortune that changes the round at random.** Built first, then rejected by the
   owner: things just happen to the players, with one weak lever (a re-spin).
2. **A bet per round** ("deal 12 damage this round or he heals"). Rejected: a choice, but no
   mounting tension, and the owner asked for push-your-luck.
3. **Dice the heroes roll as often as they dare, with a growing chance to bust.** Chosen: one
   decision repeated under rising risk, nothing to undo, no cards or health touched.

## The boss file

| Field       | Value                                                                                                          |
| ----------- | -------------------------------------------------------------------------------------------------------------- |
| Life        | 2 + 22 per hero (46 with two heroes, 90 with four)                                                             |
| Shields     | From round 2: melee 3, ranged 3, magic 4, +1 per hero above two                                                |
| Difficulty  | Same as the others: factor 0.8 + 0.175 per level                                                               |
| Enraged     | From round 6, attacks +2                                                                                       |
| Attack deck | Coin Toss 4 ×2, Scimitar Sweep 5 ×2, Sandstorm 4 ×2, Snake Eyes 2 + 1 Panic, Cursed Coin 4 + 1 Curse, All In 6 |

One ability: **The Djinn's Dice**, every round from round 2: `{ "do": "offerDice" }`.

The numbers follow the other bosses' current, play-tuned files (my call).

## New rule: the boss's dice

`packages/engine/src/dice.ts`. All numbers are my calls and untested at the table.

- **Offer.** At the start of the round the dice are on the table with an empty pot.
- **Roll** (command `rollDice`): the hero whose turn it is, before the first card of the round, as
  often as they dare. It costs no Action. One six-sided die, from the fight's seeded random
  numbers, so a saved fight replays the same.
- **Risk.** The first roll busts on a 1, the second on 1–2, the third on 1–3, and so on. After
  five good rolls there are no more: the sixth would bust on every face.
- **Good roll:** the pot grows, and by more each time: 2, then 3, 4, 5 and 6 (a pot of 2, 5, 9,
  14, 20). The approved proposal said 2 per roll; that made stopping after one roll the only
  sensible play, so the gains now climb (my call).
- **Cash in** (command `cashInDice`): the pot is dealt to the boss as damage straight past its
  shields, and the dice are closed for the round. An empty pot can't be cashed in.
- **Bust:** the pot is lost, the dice are closed, and every planned boss attack this round is 2
  stronger.
- **First card.** Playing or passing the first card of the round closes the dice; a pot still on
  the table is cashed in by itself, so it is never forgotten. Not rolling at all costs nothing.
- **Enraged:** the stakes double: good rolls add 4, 6, 8, 10 and 12, and a bust adds 4.
- Events: `diceOffered`, `diceRolled` (face, bust, pot, lost), `diceCashed`; a bust reuses
  `attackStrengthened` and a cash-in reuses `bossDamaged` (source `direct`).

Average pot by plan, not enraged: stop after one roll 1.7, after two 2.8, after three 2.5, after
four 1.3. So two rolls is the steady play and the third is a coin flip: 9 damage or nothing, and
a bust also costs every hero 2.

## App

- A dice strip under the arena strip (`packages/app/src/ui/DiceStrip.tsx`): a die, the pot, the
  risk of the next roll in words and as six small bars, and two buttons, "Roll the die" / "Roll
  again" and "Cash in".
- **The animation.** The die is a real cube built from six faces. On a roll it drops in spinning,
  bounces twice and settles on the rolled face in 0.9 seconds; the buttons and the result wait for
  it. Before the first roll it turns slowly. After a bust it greys out and shudders. With "reduce
  motion" switched on in Windows it just shows the face. It is drawn in code; painted faces from
  the asset pack replace the drawn ones when they exist (`dice` in the manifest).
- Log lines for every event and a banner when a pot is cashed in. No banner for a roll, so the
  result is not given away before the die lands.
- Cues `diceRoll` (at once), `diceGood` or `diceBust` (when the die lands), `diceCashIn`. Voice
  keys `dice:bust`, `dice:bigPot` (pot of 5 or more) and `dice:cashIn`, which outrank the
  ability's own line.

## Sound, voice, music, art

Prompts in `docs/SOUND-PROMPTS.md` (his sounds, attack cards, two music tracks),
`docs/VOICE-LINES.md` (13 lines, voice Callum) and `docs/ART-PROMPTS.md` §9 (four poses and the
gambling den background).

## Not included

- The campaign: he is a single-fight boss. He joined the campaign ("The Seven") on 2026-12-12.
- A line for turning the dice down: the app can't tell "declined" from "not yet rolled" until the
  first card, and a line then would talk over the card.
- Balance from real play: the numbers are untested at the table.
