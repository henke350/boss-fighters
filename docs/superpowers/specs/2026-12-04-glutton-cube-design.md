# Glutton Cube, the seventh boss (design)

Approved in conversation on 2026-12-04. The owner asked for a "new take on the dnd Gelatinous Cube"
with "a risk of the cube taking your melee weapon"; I proposed three stealing rules and a package;
the owner answered "the sticky die roll, build what you suggested". Our own name, design, art
(Codex) and sound (ElevenLabs): only the idea of a see-through cube of jelly is borrowed, nothing
from the original board game and no D&D name, text, art or numbers.

## Intent

A boss that makes melee a gamble. Melee is the best way to hurt it, because it has no melee
shield, but every melee card may stay inside it. The table has to decide between a strong hit
that might cost the card and safe chip damage, and has to work together to get cards (and
sometimes a hero) back out before the acid does its work.

## Approaches

1. **Sticky die roll.** Every melee card rolls a die; on a low face it still hits but stays in the
   cube. Chosen by the owner: a small risk on every melee card, and it reuses the tumbling die.
2. **First one's free.** The first melee card each round is always swallowed. Rejected:
   predictable, so the table just feeds it the weakest card.
3. **It grabs from the hand.** One of its attack cards pulls a melee card from a hand. Rejected:
   the app can't see hands, and the risk is not tied to the player's own choice.

## The boss file

`packages/content/bosses/glutton-cube.boss.json`. The numbers follow the other bosses' current,
play-tuned files and are untested at the table (my calls).

| Field       | Value                                                                                                                 |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| Life        | 2 + 24 per hero (50 with two heroes, 98 with four)                                                                    |
| Shields     | From round 2: melee 0, ranged 4, magic 4; ranged and magic +1 per hero above two                                      |
| Difficulty  | Same as the others: factor 0.8 + 0.175 per level                                                                      |
| Enraged     | From round 6, attacks +2, and melee cards stick on 1–3 instead of 1–2                                                 |
| Attack deck | Slow Squeeze 5 ×2, Acid Splash 4 ×2, Jelly Slam 5 ×2, Sticky Grip 3 + 1 Paralysis, Sour Burp 2 + 1 Panic, Acid Bath 7 |
| Sticky      | faces 2, enraged faces 3, shake at 8 (+3 per hero above two), hold 2 rounds                                           |
| Ability     | **Engulf**, round 3 and every third round after: `{ "do": "engulf", "damage": 3, "freeAt": 10 }`                      |

A shield written as 0 now stays 0 however big the group is (before, `perExtraHero` raised it too).
No other boss has a 0 shield, so nothing else changes.

## New rules

`packages/engine/src/cube.ts`. A boss is sticky when its file has a `sticky` block.

### Sticky hit

- After a card that deals melee damage (an Attack or a Support, action card or item) has fully
  resolved, one six-sided die is rolled from the fight's seeded random numbers.
- On 1–2 (1–3 once enraged) the card **sticks**: it did its damage, but the player puts it on a
  cube pile in the middle of the table instead of on their discard pile. Event `stickyRolled`.
- Ranged and magic cards are never rolled for.

### Shake it loose

- When the damage all heroes dealt to the boss this round (shields included) reaches 8, plus 3
  per hero above two, the cube is shaken: every swallowed card goes back to its owner's discard
  pile, and it can't grip anything for the rest of that round, so later melee cards are safe.
  Events `cubeShaken`, `cardsReleased`.
- The card that brings the total to the mark is itself safe.

### Dissolving

- A card swallowed in round _r_ can be shaken loose in rounds _r_, _r_ + 1 and _r_ + 2. When round
  _r_ + 3 starts it dissolves: the player puts it back in the box, out of this fight. Event
  `cardDissolved`.
- When the cube dies, everything still inside comes back (`cardsReleased`, reason `defeated`).

### Engulf

- At the start of the round the cube swallows one hero, chosen at random. One at a time.
- The hero inside still takes their turn and their normal boss attack, and on top takes 3 acid
  damage every Attack phase until the heroes have dealt 10 damage to the boss since they were
  swallowed (everyone's damage counts, shields included; both numbers scale with difficulty).
- Events `heroEngulfed`, `engulfProgress`, `heroFreed`, `engulfBurn`.

## App

- A cube panel under the arena strip (`packages/app/src/ui/CubePanel.tsx`):
  - the die, which tumbles for every melee card and greys out when the card sticks;
  - what happened to the last card in one sentence;
  - a bar "Shake it loose: 5 of 8 damage this round";
  - a wobbling see-through block with every swallowed card inside: its name, its owner and how
    long until it dissolves, with a warning mark in its last round; a swallowed hero is shown in
    the block too, with the damage still needed to free them.
- The die is the shared `Die` component, split out of the Djinn's dice strip; it uses the same
  painted faces.
- Log lines for every event, banners for "Shaken loose!" and "Swallowed whole!".
- Cues `cardStuck`, `cardSlipped` (when the die lands), `cubeShaken`, `cardDissolved`,
  `heroEngulfed`, `heroFreed`, `acidBurn`. Voice keys `cube:stuck`, `cube:shaken`,
  `cube:dissolved`, `cube:freed`.

## Sound, voice, music, art

Prompts in `docs/SOUND-PROMPTS.md` (its sounds, attack cards, two music tracks),
`docs/VOICE-LINES.md` (12 lines, voice Daniel) and `docs/ART-PROMPTS.md` §11 (four poses and the
dungeon corridor background). Until the pictures exist the app draws its usual placeholder figure.

## Changes from the proposal

- "It creeps toward the same hero until that hero is hit" is not built: the owner chose the
  recommended package, which did not include it.
- The see-inside display is in the panel, not painted into the boss picture: the stage shows
  fixed poses, and names in a list are easier to read across a table.

## Not included

- The campaign: it is a single-fight boss.
- Refusing a scan of a card that is inside the cube: the app trusts the pile on the table.
- A drawn placeholder of its own.
- Balance from real play.
