# Succubus, the fifth boss (design)

Approved in conversation on 2026-12-03 ("propose the whole boss" → "Yes, build it"). Our own
design, art (Codex) and sound (ElevenLabs); nothing from the original game.

## Intent

A boss whose personality is the point: flirty and teasing. She is dangerous because she _enjoys_
being hit: her trick turns the strongest hero's damage into healing, and when she is hurt she
flutters out of melee reach. She speaks her own lines. Tone: cheeky and playful, not explicit
(teasing lines, nothing sexual), because her lines play aloud at the table. Her look is the
owner's: golden hair, red wings and a red outfit (ART-PROMPTS §8).

## The boss file

| Field       | Value                                                                                                                        |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Life        | 32 + 7 per hero (a little lower than the others: she heals herself)                                                          |
| Shields     | From round 2: melee 4, ranged 5, magic 5                                                                                     |
| Difficulty  | Same as the others: factor 0.8 + 0.225 per level                                                                             |
| Enraged     | From round 7, attacks +2                                                                                                     |
| Attack deck | Tail Flick 4 ×2, Thorned Whip 5 ×2, Velvet Slap 3 ×2, Sweet Nothings 2 + 1 Panic, Lingering Kiss 4 + 1 Curse, Heartbreaker 6 |

Abilities:

1. **Blown Kiss**, rounds 2, 4, 6… while not enraged: `charm`.
2. **Hard to Get**, even rounds from 2, at or below 50% life, on the ground: `takeOff`.
3. **Swoop Down**, odd rounds from 3, while in the air: `land`.
4. **Heartbroken**, at 25% life (once): she lands for good and enrages, so no more kisses.

## New rules

- **Charm** (`{ "do": "charm" }`): the hero who dealt the most damage last round (same choice as
  hunting: ties at random, nobody if nobody dealt damage) is charmed this round. The first Attack
  or Support effect that hero resolves this round with damage above 0 does not hit the boss: it
  heals her by that amount (never above her starting life) and the charm ends. The Attack still
  counts as played for Supports. A charm lasts until the next round starts.
  Events: `heroCharmed { heroId }`, `charmedHit { heroId, amount, healed, life }`.
- **Life condition** on abilities: `if.lifeAtMost` (percent). **Enraged condition**: `if.enraged`.

## App

- Seat badge "Charmed 💋" (like Hunted) with a tooltip: your first hit this round heals her.
- Log lines for both events; a banner for the kiss; a pink "+N ♥" floater for a charmed hit.
- Placeholder figure drawn in code until the pictures exist.
- Cues: kiss, giggle (charmed hit), wing flutter (take off/land use the existing cues), heal.

## Voice

She speaks her own lines with her own ElevenLabs voice. `docs/VOICE-LINES.md` gets a Voice column
(empty = the narrator); the generator uses that voice for the line. New voice key `charmedHit`
for her laugh when a charmed hero hits her. Her lines: Blown Kiss, charmedHit, Hard to Get,
Swoop Down, enraged, defeated, heroesFallen. Heartbroken has no line of its own: it also enrages
her, and the `enraged` line outranks ability lines. Hard to Get comes before Blown Kiss in the
boss file, so in a round with both, her takeoff warning is the line spoken.

## Art

Poses idle, hurt, enraged, defeated, flying, and the background Midnight Rose Garden
(`backgrounds/rose-garden.jpg`). Complete, paste-ready Codex prompts go in the chat and in
ART-PROMPTS §8.

## Left to the builder

Exact line texts, sound prompts, the placeholder drawing and the badge styling.
