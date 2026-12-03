# More mechanics, extra rules and the Old Starnose Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Weak spot (Golem), charged Inferno (Wyvern), burrowing and scent of prey (new Grand
Excavator); next-move preview, fight recap and spoken lines; optional team combos, arena events
and challenges. All playable with the existing cards.

**Architecture:** Boss tricks are ability actions with small boss state, like flying and diving.
Table rules are fight options in `state.rules`. Damage bonuses (weak spot, arena, combo) are
added in one place, per card effect, before shields.

**Tech Stack:** TypeScript, Immer, Vitest, zod 4, Preact, PixiJS 8, ElevenLabs (sound effects and
text to speech, through `tools/sounds`).

**Spec:** `docs/superpowers/specs/2026-12-03-more-mechanics-design.md`

## Global Constraints

- Our own rules and designs; nothing from the original game or any other work. The new boss is
  non-traditional.
- Engine stays pure: randomness only through `ctx.s.rng`.
- Values from the spec: weak spot +2 from round 2, no repeat; Inferno rounds 4 and 8, 2 rounds,
  6 to all, broken by 10; Starnose 34 + 8/hero, ticks 1/hero 3 life, burrows rounds 2, 5, 8;
  target +2; combo +1; arena events from round 2, no repeat; challenges as listed.
- No campaign mode.

## Review Focus

- A failed Support gets no weak-spot, arena or combo bonus; a negative arena modifier never makes
  damage below 0.
- Charge counts shield and life damage but not guard damage; a broken charge and a later one.
- Scent of prey with nobody dealing damage: no lock; ties random.
- Next-move preview when the deck has fewer cards than heroes: "?".
- Glass Boss life rounding with odd life; Iron Shields with a boss without shields.

---

### Task 1: Engine, boss tricks

**Files:** `packages/engine/src/{definitions,state,messages,abilities,actions,damage,round,game,setup}.ts`;
test `tricks.test.ts`.

**Produces:** position `underground` (`OUT_OF_REACH.underground = ["ranged"]`); actions
`burrow{guards?}`, `emerge{forGood?}`, `weakSpot{bonus}`, `charge{name, rounds, damage, breakAt}`,
`huntPrey{amount}`; `AbilityTarget` `"marked"`; state `boss.weakSpot {type, bonus} | null`,
`boss.charge {name, roundsLeft, damage, needed, dealt} | null`, `hero.hunted`,
`hero.stats {damage, cards, shieldsBroken, bestHit: {cardId, damage} | null}`,
`hero.damageThisRound`; events `bossBurrowed`, `bossEmerged{forGood}`,
`weakSpotChosen{damageType, bonus}`, `chargeStarted{name, rounds, damage, needed}`,
`chargeProgress{dealt, needed}`, `chargeBroken{name}`, `chargeUnleashed{name, damage}`,
`preyHunted{heroId, amount}`.

- [ ] Tests red → implement → green, tsc, eslint, commit.

### Task 2: Engine, table rules and preview

**Produces:** `FightRules {teamCombos: boolean; arenaEvents: boolean; challenge: "none" |
"glassBoss" | "ironShields" | "shortFuse"}`; command `startFight{difficulty?, rules?}`;
`state.rules`, `state.arena {name, modifiers} | null`; events `arenaEvent{name}`,
`combo{heroId, damageType, bonus}`; `previewAttacks(state): Record<heroId, {name, value} | null>`.

- [ ] Tests red → implement → green, commit.

### Task 3: Content

- Golem "Glowing Rune"; Wyvern "Inferno"; `bosses/old-starnose.boss.json`; registered.
- [ ] Scripted tests; schema regenerated; commit.

### Task 4: App

- Stage: weak-spot glow, charge bar, "Burrowed" badge, earth mound, Tunnel Ticks, Starnose
  placeholder figure, arena line. Seats: "Hunted", "Next: …". Setup: "Extra rules". End screen:
  recap and MVP. Texts for every event. Cues and voice playback by ability name.
- [ ] `npm run check`; browser check; commit.

### Task 5: Assets and docs

- [ ] ElevenLabs sound effects and narrator lines; manifest; ART-PROMPTS (Old Starnose, meadow);
      PLAN §15; README; commit.
