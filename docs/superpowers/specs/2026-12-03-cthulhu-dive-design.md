# Cthulhu dives: design

Our own rule, not in the original game. Built on top of the flying rule (PLAN §13).

## Why

New mechanics that work with the cards the players already own: no card changes meaning, only
the boss behaves differently. Cthulhu should feel like a sea god, and the round he spends under
water must stay playable for every hero, unlike a flying round where melee heroes may sit idle.

## What the players see and do

- **He dives** at the start of round 3, and again every 3 rounds (rounds 3, 6, 9…). He heals 3.
  The figure sinks below a water line on screen; a badge says "Under water".
- **Tentacles rise**: one per hero, 4 life each (scaled by difficulty like his shields). They
  show as badges on the stage with their life, and as code-drawn tentacles around the water.
- **While he's under:**
  - **Magic** reaches him as usual, through his magic shield.
  - **Melee and ranged** hit the tentacles instead. Damage goes into the first tentacle still
    standing; anything left over goes into the next one. Support cards work as usual (an Attack
    of the same type on a tentacle counts).
  - Once every tentacle is cut, melee and ranged cards are refused as "Out of reach", exactly
    like the flying rule: the card stays in the hand and no action is spent.
- **Grabbed:** in the Attack phase, every tentacle still standing grabs a different hero
  (chosen at random). A grabbed hero has **2 actions instead of 3** next round.
  - **Home-made token:** a tentacle token. Put it next to the grabbed hero as a reminder; it
    goes back when their next round is over. The app tracks it too (seat badge "Grabbed").
- **He surfaces** at the start of the next round. Tentacles still standing sink with him.
  **Tidal Surge:** this round's attacks against every hero are 1 stronger.
- **The Stars Are Right** (50% life, already in his file) now also brings him up if he's under,
  and he never dives again.

## Approaches considered

1. **A second boolean next to `flying`** (`submerged`). Quickest, but each new place (burrowing
   next) adds another flag and another set of "can this reach?" checks.
2. **One position for the boss: ground, air or water (picked).** A small table says which
   damage types reach it in each position. Flying and diving share one check, and a burrowing
   boss later is one more row. The flying rule from the last branch is reworked onto it; that
   branch isn't merged yet, so nothing published changes.
3. **Tentacles as full mini-bosses** with their own shields and attacks. More to play with, but
   far more rules for the table and the screen. Not now.

## How it's built (decided)

- Engine:
  - `BossState.position: "ground" | "air" | "water"` replaces `flying`; `grounded` stays
    (can't leave the ground again).
  - Ability actions: `takeOff`, `land` (existing), plus `dive` and `surface`, each with an
    optional `forGood`. `dive` takes `guards: { name, perHero, life }`.
  - `BossState.guards: { name, life }[]`. While the boss is in a position a damage type can't
    reach, damage of that type goes to the guards; with no guards left, those cards are refused.
  - Attack phase: each standing guard grabs a random different hero → `HeroState.grabbed`.
    Next round starts that hero with one action fewer; then it clears.
  - New events: `bossDived`, `bossSurfaced`, `guardsRose`, `guardDamaged`, `guardCut`,
    `guardsSank`, `heroGrabbed`.
- Content: Cthulhu gets "Into the Deep" (dive, heal 3) and "Tidal Surge" (surface,
  strengthen attacks 1, all). The Wyvern's file is unchanged in meaning.
- App: "Under water" badge; melee and ranged shields say "Hits the tentacles" (or "Out of
  reach" once all are cut); a tentacle row with life; the card picker says "Hits a tentacle"
  or greys the card out; seats show "Grabbed". Pixi: the figure sinks behind a water line with
  ripples, and code-drawn tentacles rise and drop when cut. An optional `submerged` pose for art
  packs.
- Sound (ElevenLabs, run automatically): dive splash, surfacing, tentacle cut, grab.
- Art: an ART-PROMPTS entry for Cthulhu's `submerged` pose; the code-drawn version until then.
- Tests: engine tests for the position table, guards, overflow, refusal and grabs; a scripted
  Cthulhu fight like the Wyvern's.

## Not in scope

- Tentacles attacking on their own, shields on tentacles, choosing which tentacle to hit.
- A burrowing boss (easy afterwards, a separate change).

## Left to the builder

Exact animation timings, colours of the water line, and text wording within the style of the
existing log messages.
