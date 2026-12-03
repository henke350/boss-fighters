# Cthulhu dive Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cthulhu dives every 3 rounds; melee and ranged hit his tentacles instead, standing
tentacles grab heroes (one action fewer next round), and he surfaces with a Tidal Surge.

**Architecture:** The boss gets one `position` (ground, air, water) and a reach table; flying is
reworked onto it. Damage of a type that can't reach the boss goes to `guards` (tentacles); with
none standing, such cards are refused. Abilities get an optional `if` condition so movement
abilities only fire when they make sense (fixes the Wyvern's "Takes Wing" message after it is
grounded for good).

**Tech Stack:** TypeScript, Immer, Vitest, zod 4, Preact, PixiJS 8.

**Spec:** `docs/superpowers/specs/2026-12-03-cthulhu-dive-design.md`

## Global Constraints

- Our own rule; never copy the original game's bosses, art or sound.
- Engine stays pure: randomness only through `ctx.s.rng`.
- Every effect has a reduced-motion form; text on screen in plain English.
- Values from the spec: dive rounds 3, 6, 9…; heal 3; 1 tentacle per hero, life 4 (scaled by
  difficulty); grabbed = 2 actions instead of 3; Tidal Surge +1 to all attacks; The Stars Are
  Right surfaces him for good.

## Review Focus

- A card with several damage types (Rockfall) under water: melee and ranged parts hit
  tentacles, magic hits him. Test in Task 1.
- Damage beyond the last standing tentacle is lost, not passed to Cthulhu. Test in Task 1.
- Fewer heroes than standing tentacles can't happen (1 per hero), but grabs must pick distinct
  heroes. Test in Task 1.
- The Stars Are Right firing while he is under water: tentacles sink, he surfaces, and he never
  dives again. Test in Task 2.
- Grounded Wyvern: no "Takes Wing" message after Broken Wings. Test in Task 2.

---

### Task 1: Engine: position, reach, guards, grabs

**Files:** modify `packages/engine/src/{definitions,state,messages,abilities,actions,damage,round,game,setup,index}.ts`;
replace `flying.test.ts` with `position.test.ts`.

**Interfaces (produces):**

- `type BossPosition = "ground" | "air" | "water"`; `BossState.position`, `BossState.grounded`
  (can't leave the ground again), `BossState.guards: { name: string; life: number; startingLife: number }[]`
  (cut guards stay with life 0 until the boss surfaces).
- `HeroState.grabbed: boolean`.
- Actions: `takeOff`, `land{forGood?}`, `dive{guards?: { name; perHero; life }}`,
  `surface{forGood?}`. `BossAbilityDefinition.if?: { position?: BossPosition; grounded?: boolean }`.
- `type Reach = "boss" | "guard" | "blocked"`; `reachOf(state: GameState, type: DamageType): Reach`;
  `cardReach(state: GameState, card: CardDefinition): Reach` (worst of its damage effects).
  Exported from the engine index; `strikesInMelee` is removed.
- Events: `bossDived`, `bossSurfaced{forGood}`, `guardsRose{name, count, life}`,
  `guardDamaged{index, amount, life}`, `guardCut{index}`, `guardsSank{count}`,
  `heroGrabbed{heroId}`, `heroHeld{heroId}`, `heroReleased{heroId}`.

- [ ] Tests in `position.test.ts`: the flying tests on `position`; dive raises 1 guard per hero
      with scaled life; melee/ranged go to guards with overflow to the next and loss after the
      last; magic hits the boss; Rockfall splits; refusal once all are cut (card kept, action
      kept); grabs pick distinct heroes; a held hero starts with 2 actions and is released at
      the next Attack phase; surface sinks guards; `if` stops an ability firing; `cardReach`.
- [ ] Run `npx vitest run packages/engine` → fail; implement; run → pass.

### Task 2: Content: schema, Cthulhu, Wyvern

**Files:** `packages/content/src/schemas.ts`, regenerate `schema/boss.schema.json`
(`npm run schema -w @bfc/content`), `bosses/cthulhu.boss.json`, `bosses/ash-wyvern.boss.json`,
`src/cthulhu.test.ts` (new), `src/ash-wyvern.test.ts`.

- Cthulhu: "Into the Deep" (roundStart from 3 every 3, `if {position: ground, grounded: false}`):
  message, dive with guards Tentacle 1 per hero life 4, healBoss 3. "Tidal Surge" (roundStart
  from 4 every 3, `if {position: water}`): message, surface, strengthenAttacks 1 all. The Stars
  Are Right gets `surface forGood`.
- Wyvern: `if` on Takes Wing (ground, not grounded), Lands on the Crag and Wing Torn (air).
- [ ] Scripted Cthulhu fight test: round 3 under water, tentacles take melee, grabs, round 4
      surfaced with +1 attacks; Stars Are Right under water. Wyvern test: no Takes Wing after
      Broken Wings. Run content tests → pass.

### Task 3: App

**Files:** `session/describe.ts`, `ui/CardPicker.tsx`, `App.tsx`, `screens/FightScreen.tsx`
(seat "Grabbed"/"Held"), `stage/BossStage.tsx` (badge "Under water", shield reach labels,
tentacle row), `stage/BossScene.ts` (`setPosition`, sink behind a water line, code-drawn
tentacles via `setGuards(lives: number[])`), `assets/packs.ts` (pose `submerged`),
`sound/cues.ts` (`bossDive`, `bossSurface`, `guardCut`, `heroGrabbed`), `styles.css`.

- CardPicker prop `note?: (card) => { text: string; blocked: boolean } | undefined`.
- [ ] `npm run check` passes; browser check of rounds 3 and 4 with Cthulhu.

### Task 4: Sounds, art prompts, docs, commit

- [ ] Generate 4 sounds with `tools/sounds/generate.ts` (rows in `docs/SOUND-PROMPTS.md`), map
      them in `asset-packs/default/manifest.json`; ART-PROMPTS gets Cthulhu `submerged`.
- [ ] PLAN.md §14, README status; commit on `feat/cthulhu-dive`.
