# Plan: a Windows boss-fight companion app

Status: **proposal, waiting for approval.** Builds on [ANALYSIS.md](ANALYSIS.md).

## 0. Scope: one change from the brief

I recommend building **your own boss-fight app**: its own name, art, sounds and bosses. It works with
the **physical hero, class and action cards you own** by reading their QR codes.

I will **not** rebuild the original app's 10 bosses (their abilities, texts, names) or reuse its
extracted art, music and sounds. That would be a copy of Pegasus/Brave Squire's game, not a new app.
In practice this means:

- Milestone 1 uses an **original test boss** that we design together. I'd make it as simple as
  Mr. Puppet so the engine can be proven end to end.
- The engine is built to support **every mechanic** described in the rulebook (shields, enrage,
  poison/panic/paralysis/fire, reactions, recurring abilities), so your bosses can use all of them.
- The app loads graphics and sounds from an **asset-pack folder**. The default pack holds simple
  placeholder or self-made art, and you can swap in your own designs later without code changes.
- Card definitions (id → effects) for your physical cards are generated locally by a script from
  your own APK into the gitignored `work/` folder. That data never goes into git. This keeps your
  real cards scannable.

If you disagree with this scope, tell me before we start. It changes milestones 1–2.

---

## 1. Recommended tech stack

| Part                     | Choice                                                                 | Why                                                                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language                 | **TypeScript** (strict)                                                | One language for engine, UI and tests. The engine runs in Node for tests and in the browser for the app.                                                                                                  |
| Build/dev                | **Vite**                                                               | Fast dev server, simple static build.                                                                                                                                                                     |
| Rendering                | **PixiJS v8** + **GSAP** for tweens                                    | Pixi gives fast 2D sprites, particles and filters. GSAP gives easy, polished timing for hits, shakes and number pop-ups.                                                                                  |
| UI chrome (menus, setup) | Plain DOM/CSS over the Pixi canvas, no framework at first              | Menus are simple, and a UI framework would add weight with little benefit.                                                                                                                                |
| QR scanning              | **zxing-wasm** (the zxing-cpp WebAssembly build) reading webcam frames | **Must read inverted (light-on-dark) QR codes**, which these cards use. The browser's built-in `BarcodeDetector` isn't available on Windows. zxing-cpp is the library that decoded your photos reliably.  |
| Sound                    | **Howler.js**                                                          | Simple, reliable audio sprites and volume control.                                                                                                                                                        |
| Data validation          | **Zod** schemas, also exported as JSON Schema                          | Boss files get checked when they load, with readable errors. The JSON Schema gives the boss editor autocomplete.                                                                                          |
| Tests                    | **Vitest**                                                             | Native to Vite/TypeScript, fast.                                                                                                                                                                          |
| Windows packaging        | **Tauri 2**, shipped as a **portable `.exe`** (no installer)           | ~10 MB single exe that runs without admin rights. It uses the WebView2 runtime, which is already on your PC (v158 found) and on all Windows 11 machines. You already have Rust (cargo 1.100) and Node 22. |

**Why Tauri over Electron:** both work. Electron's portable build is ~90 MB and bundles its own
Chromium, which helps if a PC lacks WebView2. Tauri is 10× smaller and starts faster. Since WebView2
is present on your machines, I recommend Tauri. Switching later is cheap because the app is a plain
web build either way.

**Fallback if the work PC blocks unknown `.exe` files:** the same build runs as a web page from a
small local server (`npx vite preview`) in Edge/Chrome, with full webcam access on `localhost`.

---

## 2. Architecture

```
boss-fighters/
├─ packages/
│  ├─ engine/          pure TypeScript, no DOM, no randomness from Math.random
│  │   ├─ model/       GameState, Hero, Boss, Shield, BossAttack, StatusTokens
│  │   ├─ phases/      planning, shield, action, attack, status, discard, draw
│  │   ├─ cards/       card-element handlers (attack, support, protection, haste, heal, draw, …)
│  │   ├─ triggers/    trigger → condition → action interpreter (boss abilities)
│  │   └─ rng.ts       seeded RNG (same seed + same inputs = same game, so tests are repeatable)
│  ├─ content/         data + schemas
│  │   ├─ schema/      zod schemas → boss.schema.json, cards.schema.json
│  │   ├─ bosses/      *.boss.json   (ours)
│  │   └─ cards/       card definitions (generated locally from your APK, gitignored)
│  └─ app/             presentation (Vite + PixiJS)
│      ├─ screens/     title, group/seat setup, boss select, fight, win/lose
│      ├─ fx/          animations, particles, screen shake, damage numbers
│      ├─ scan/        webcam + zxing-wasm worker, manual card picker
│      └─ assets/      asset-pack loader (manifest.json → sprites/sounds)
├─ asset-packs/default/  placeholder art/sound (committed)
├─ src-tauri/          Windows wrapper
└─ docs/
```

**Rules that keep the code clean:**

1. **The engine is a pure function.** `dispatch(state, command) → { state, events[] }`. Commands are
   things like `ScanCard{id}`, `ChooseTarget{hero}`, `Confirm`, `GiveUp`. Events are things like
   `ShieldDamaged`, `BossAttackPlanned`, `HeroPoisoned`, `MessageShown`. The UI only sends commands
   and plays events as animations. This gives easy unit tests, replays, and later an undo for
   testing.
2. **Bosses are data.** A boss file describes life, shields, an attack deck, enrage, and triggers
   using the same building blocks as the original (trigger → conditions → actions, plus value
   expressions). Adding a boss means adding a JSON file, with no code changes.
3. **Cards are data too.** Each card id maps to a list of effects. Hero/class cards carry health and
   hand values.
4. **Assets are swappable.** A pack's `manifest.json` maps logical names (`boss.idle`, `sfx.hit.heavy`)
   to files. The app picks the active pack from a folder next to the exe.

Draft boss file (our format):

```json
{
  "$schema": "../schema/boss.schema.json",
  "id": "training-golem",
  "name": "Training Golem",
  "life": { "base": 24, "perHero": 0 },
  "enrage": { "round": 5, "attackBonus": 2 },
  "attackDeck": [
    { "name": "Slam", "value": 4, "copies": 2 },
    { "name": "Mud Spit", "value": 4, "effects": [{ "status": "poison", "amount": 2 }] }
  ],
  "shields": { "fromRound": 2, "values": { "melee": 3, "ranged": 5, "magic": 7 } },
  "difficulty": { "attackScale": [1, 1.1, 1.25, 1.5] },
  "triggers": [
    {
      "on": "bossLifeBelow",
      "value": 10,
      "once": true,
      "do": [{ "message": "The golem cracks!" }, { "modifyEnrage": -1 }]
    }
  ]
}
```

---

## 3. Milestones (smallest playable first)

| #      | Milestone                              | Done when                                                                                                                                                                                                                                                                                           |
| ------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **M0** | Project skeleton                       | Vite + TS + Vitest + lint run; engine package builds; CI-style `npm test` passes; empty Pixi screen opens.                                                                                                                                                                                          |
| **M1** | Engine core + rules tests              | Engine runs a full fight in tests: setup (hero + class → health and hand limit), 7 phases, boss attacks, shields by damage type, Attack/Support/Protection/Haste/Heal/Draw, Poison, win/lose. ~40 tests cite manual pages, e.g. _"Support needs a same-type Attack this round (p. 6)"_.             |
| **M2** | Boss JSON schema + first original boss | `training-golem.boss.json` validates and loads. Engine tests run a scripted fight against it.                                                                                                                                                                                                       |
| **M3** | **Playable on screen**                 | Setup screen (scan or pick hero/class, choose seat), fight screen (portraits with planned attacks, 3 shields, boss life, action dots, confirm button, messages). **Manual card picker** (type an id or choose from a list) and **webcam scanning** both work. One full fight playable at the table. |
| **M4** | Portable Windows exe                   | `npm run package` produces `BossFight.exe` (Tauri) that runs from a USB stick without admin rights.                                                                                                                                                                                                 |
| **M5** | Full mechanics                         | Trigger language (round/phase, card played, life threshold, shield attacked), Panic/Paralysis/Fire/Curse flags, items, difficulty levels, enrage. Each mechanic has tests.                                                                                                                          |
| **M6** | Juice                                  | Animations and effects: boss idle/hit/enrage, shield crack and shatter, damage numbers, screen shake, particles, sounds, transitions.                                                                                                                                                               |
| **M7** | Boss editor                            | A form-based editor in the app (or JSON + schema autocomplete in VS Code) with live preview and a "simulate 100 fights" balance check.                                                                                                                                                              |

I'll stop for your review after M1 and after M3.

---

## 4. Testing approach

- **Rules tests (M1):** every rule from the manual as a small test, citing its page in the test
  name.
- **Scenario tests:** scripted fights with a fixed RNG seed, checked turn by turn.
- **Original-app checks:** where our engine must match the original app's behaviour (e.g. how attacks
  are assigned to heroes, shield timing), we note the open question (ANALYSIS.md §9). You watch the
  original app for a round and tell me the result, and we encode it as a test.

## 5. Git workflow

- Work on feature branches (`analysis/stage-1` now, then `feat/m0-skeleton`, …). Never commit to
  `main`; merge by pull request (or a local merge, since there is no remote yet).
- `work/`, `assets-original/`, the APK and the PDF are gitignored. Generated card definitions stay in
  `work/` too.

## 6. Decisions needed from you

1. **Scope** (§0): own bosses and art, using your physical cards. OK?
2. **Packaging:** Tauri portable exe (recommended) or Electron?
3. **App name** for the new app (placeholder: "Boss Fight Companion").

---

## 7. M1 notes: engine decisions to review

Engine code: `packages/engine/src` (`game.ts` is the entry point). Tests: `*.test.ts` next to
each module, with page references to the rulebook.

| Topic              | Decision                                                                                                                              | Source / status            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Hero health        | Not tracked by the app. The engine reports damage (`heroHit`) and instructions (heal, draw, lose health); players use their counters. | Rulebook p. 10             |
| Losing             | Only by the `giveUp` command (the skull).                                                                                             | Rulebook p. 10             |
| Hero status tokens | Reported with `heroHit`, tracked on the table. Boss Poison is tracked by the engine.                                                  | Rulebook p. 8, 11          |
| Turn order         | The starting hero is chosen each round, then turns go clockwise in seating order, 1 action per turn.                                  | Rulebook p. 6              |
| Lightning          | The extra action is taken immediately by the same hero, then play moves on.                                                           | Rulebook p. 7              |
| Passing            | A `pass` command uses up an action without a card. Not in the rulebook; a convenience.                                                | Our choice                 |
| Protection target  | The engine pauses (`chooseHero` prompt) and continues the card's remaining effects after the choice.                                  | Rulebook p. 7              |
| Shield overflow    | Damage beyond a breaking shield carries on to the boss, unless the boss sets `discardOverkill`.                                       | Assumption, ANALYSIS.md §9 |
| Shields per round  | Renewed at full value each round from `fromRound`.                                                                                    | Rulebook p. 8 (inferred)   |
| Boss attacks       | Shuffled deck, one per hero per round, reshuffled when empty. Deck + discard always equals the full deck.                             | Assumption, ANALYSIS.md §9 |
| Not yet built      | Items, enrage, difficulty, Panic/Paralysis/Fire/Curse rules, boss triggers.                                                           | M5                         |

---

## 8. M2 notes: boss and card files

Content code: `packages/content`. A boss is one JSON file in `bosses/`, a card set one JSON file in
`cards/`. Both point to a JSON Schema in `schema/`, so VS Code offers autocomplete and tooltips while
you edit.

| Topic                | Decision                                                                                                                                            | Source / status |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Validation           | zod schemas in `src/schemas.ts`. Errors name the file and the field, e.g. `my.boss.json is not valid: ✖ ... → at life.base`.                        | Our choice      |
| Schema and engine    | `src/types.check.ts` fails the type-check if the file format and the engine types drift apart.                                                      | Our choice      |
| JSON Schema files    | Generated by `npm run schema` and committed. A test fails if they are out of date.                                                                  | Our choice      |
| First boss           | Training Golem: life 20 + 4 per hero (retuned in §18), 7 attacks (values 3–5, Mud Spit poisons), shields from round 2 (melee 4, ranged 3, magic 5). | Original design |
| Practice cards       | Invented heroes, classes and actions with ids 9001–9113, so tests and demos never need the publisher's card data.                                   | Original design |
| Your physical cards  | Their definitions will be generated into gitignored `work/` from the extracted card table and loaded on top with `mergeCards`.                      | M3              |
| Not yet in the files | Enrage, triggers, difficulty levels, items.                                                                                                         | M5              |

---

## 9. M3 notes: playable on screen

App code: `packages/app/src` (`App.tsx` wires everything together). Try it with `npm run dev`.

| Topic              | Decision                                                                                                                                                                                     | Source / status                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| UI technology      | Preact (small, JSX) for screens and controls; PixiJS only for the animated boss figure. Numbers stay HTML, so they are sharp and readable by screen readers.                                 | Our choice                           |
| QR scanning        | zxing-wasm in a Web Worker, about 100 ms per frame. Reads the inverted codes; all 8 codes on the card photos decode. The `.wasm` file is bundled, so scanning works offline.                 | ANALYSIS.md §3.1, tested             |
| Same card twice    | A card in view counts once; it counts again after 3 seconds out of view.                                                                                                                     | Our choice                           |
| Manual picker      | Search by name or type a card number. Works for every step a scan works for.                                                                                                                 | Brief                                |
| Unknown cards      | The first time a card is seen, the app asks what it shows (kind, health and hand, or effects) and remembers it in the browser. "Save taught cards to a file" exports them for `work/cards/`. | Our choice, instead of more APK work |
| Your card files    | `work/cards/*.cards.json` (gitignored) load on top of the practice deck. `work/cards/my.cards.json` holds the 12 photographed cards, values read from the card fronts.                       | Card photos 104523, 104613           |
| Name hints         | `npm run cards:names` writes `work/cards/card-names.json` (229 names) from the Stage 1 card table, so a new card's name is filled in.                                                        | `work/apk/cards.json`                |
| Déjà-Vu            | Rule text plus 1 extra action, so the replayed card can be scanned straight away.                                                                                                            | Card text, our modelling             |
| New engine command | `defineCard` adds or replaces a card definition during setup or a fight.                                                                                                                     | Our choice                           |
| Not yet built      | Sounds, richer animation (M6), boss art from asset packs (M6), saving a fight in progress, a camera-less "scan from photo" option.                                                           | Later                                |

---

## 10. M4 notes: portable Windows exe

`npm run package` builds `release/BossFight/` (gitignored). Wrapper code: `src-tauri/`.

| Topic             | Decision                                                                                                                                                                                      | Source / status |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Wrapper           | Tauri 2.13 (stable; Tauri 3 is still alpha). One exe, no installer (`tauri build --no-bundle`). Uses the WebView2 built into Windows 11.                                                      | PLAN §1         |
| Portable storage  | WebView2's data folder is `BossFight-data` next to the exe when that folder is writable, so taught cards and the chosen camera travel with a USB stick. Otherwise the normal per-user folder. | Our choice      |
| Card files        | The exe contains the cards from `work/cards/` at build time. `cards/*.cards.json` next to the exe is read at every start and wins. "Save taught cards" writes `cards/taught.cards.json`.      | Our choice      |
| Camera permission | Granted without a prompt, only to the app's own pages (Tauri's `on_permission_request`).                                                                                                      | Our choice      |
| Security          | Content Security Policy allows only the app's own files, plus WebAssembly for the QR reader. The two Rust commands read and write only inside `cards/`.                                       | Our choice      |
| Icon              | Placeholder drawn in code (`src-tauri/icons/source.png`); replace with the Codex icon (docs/ART-PROMPTS.md §4) and run `npx tauri icon`.                                                      | Placeholder     |

---

## 11. M5 notes: full mechanics

Engine: `packages/engine/src/abilities.ts` (new), plus `round.ts`, `actions.ts`, `damage.ts`.
Tests: `packages/engine/src/mechanics.test.ts`. Boss file fields: `difficulty`, `enrage`,
`abilities` (see `packages/content/schema/boss.schema.json`).

| Topic              | Decision                                                                                                                                                                                                                                                     | Source / status                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Difficulty         | 4 levels (Beginners, Advanced, Professionals, Insane), chosen on the setup screen and remembered. Attack and shield values × (`base` + level × `perLevel`), rounded, at least 1. Boss life is not scaled.                                                    | Rulebook p. 10; formula inferred, ANALYSIS §5.2, §7                       |
| Training Golem     | `base` 0.8, `perLevel` 0.225 (the shield scale factors seen in the original data), so Advanced ≈ the values as written.                                                                                                                                      | ANALYSIS §5.4; our boss                                                   |
| Enrage             | `enrage: { round, attackBonus }`: from that round every planned attack gets the bonus. An ability can enrage early; attacks already planned that round get the bonus too.                                                                                    | Rulebook p. 10, 13; original `_enrageRound/_enrageGain`                   |
| Boss abilities     | `when` + `then`. Triggers: `roundStart` (round / from / every), `lifeAtMost` (percent, once), `cardPlayed` (effect kind and/or damage type), `shieldBroken`. Actions: message, healBoss, raiseShield, strengthenAttacks, giveStatus, damageHeroes, enrage.   | Rulebook p. 9 (ability types); a subset of the original's trigger actions |
| Ability timing     | `roundStart` fires after attacks and shields are set. `cardPlayed` fires when the card is scanned, before its effects. `shieldBroken` and `lifeAtMost` fire after the hit is fully dealt. Abilities never damage the boss, so they can't set each other off. | Our choice                                                                |
| Ability targets    | `active` (the hero acting; random if none), `all`, `random` (seeded RNG). "The hero with the most health" needs health the app doesn't track: write it as a message.                                                                                         | Rulebook p. 9; our choice                                                 |
| Anti-Boss-3000     | New card effect `blockReaction`: cancels the boss's next `cardPlayed` ability. A blocked once-only ability may still fire later.                                                                                                                             | Rulebook p. 11                                                            |
| Hero status tokens | Counted per hero. Attacks that hit add their tokens; abilities can too. "Status tokens" on each seat changes them by hand (Medical Bag choices, hero abilities, corrections).                                                                                | Rulebook p. 8, 12–15                                                      |
| Poison / Fire      | Status phase reminds each hero (lose 1 health per Poison; per Fire draw a card, then remove it or discard it and lose 2 health). Tokens stay.                                                                                                                | p. 8, 14, 15. Fire staying is our reading: open question                  |
| Panic              | A turn reminder; playing a hand card removes 1 Panic, items don't.                                                                                                                                                                                           | Rulebook p. 13                                                            |
| Paralysis          | Seats show the lowered hand limit (crossed-out old value).                                                                                                                                                                                                   | Rulebook p. 14                                                            |
| Curses             | Revealed (and cleared from the count) at the start of the next Action phase; the curse cards themselves stay on the table.                                                                                                                                   | Rulebook p. 13                                                            |
| Items              | New card kind `item` with optional `usesPerHero`. Using one is an Action. New effects: `cureStatus` (removes tokens when there's no choice, else asks the players), `playTopCard` (Lucky Charm: next card free, Lightning ignored).                          | Rulebook p. 9, 13                                                         |
| Not modelled       | Redirecting an attack to yourself (Chivalrous Assistance), "play an Attack next" conditions (Phoenix Owl), Slime / Lost pile, Ticking Bomb, Voodoo doll, hero and class abilities: players resolve them; use notes and the token editor.                     | Later, if needed                                                          |

### Added with M5: boss art and a second boss

| Topic              | Decision                                                                                                                                                                                                                                                                                                                                                                                                                             | Source / status                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Asset packs        | `asset-packs/<pack>/manifest.json` names each boss's background and pose pictures (idle, hurt, enraged, defeated). Bundled at build time (`packages/app/src/assets/packs.ts`). A pack whose folder sorts later overrides an earlier one.                                                                                                                                                                                             | Our choice; M6 adds packs next to the exe         |
| Boss poses         | Idle by default; hurt for about 0.7 s after a hit; enraged while enraged; defeated after the win. A missing pose falls back to idle. A boss with no pictures keeps its code-drawn placeholder.                                                                                                                                                                                                                                       | Our choice                                        |
| Training Golem art | Codex images in `asset-packs/default/` (prompts: docs/ART-PROMPTS.md §2–4).                                                                                                                                                                                                                                                                                                                                                          | Our art                                           |
| Cthulhu            | Second built-in boss (`packages/content/bosses/cthulhu.boss.json`): 36 + 8 life per hero (numbers retuned in §18), 9 attack cards with Paralysis, Panic, Poison and Curse, shields 6/3/4 from round 2, enraged from round 7, six abilities (chant, dreams cause Panic, magic draws a Curse, regrowing tentacles heal, rises at half life, death throes). Placeholder art until its pictures exist (prompts: docs/ART-PROMPTS.md §5). | Our design, after Lovecraft (1928, public domain) |
| Practice items     | The practice deck gained invented items (Healing Draught, Field Satchel, Four-Leaf Clover) and a Ward Sigil card that blocks a boss reaction.                                                                                                                                                                                                                                                                                        | Our cards                                         |

### Sound (start of M6, see §12)

| Topic       | Decision                                                                                                                                                                                                                                                 | Source / status |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Sound files | 23 effects made with ElevenLabs from docs/SOUND-PROMPTS.md (`npm run sounds`), saved in `asset-packs/default/sounds/`. The game only plays the files; it never calls ElevenLabs.                                                                         | Our sounds      |
| Cues        | `packages/app/src/sound/cues.ts` maps engine events to named cues (hit per damage type, shield hit/break, boss hurt/attack/enraged/ability/healed/defeated, round start, turn change, card scan, fight lost) with delays that follow the damage numbers. | Our choice      |
| Which file  | The manifest's top-level `sounds` apply to every boss; a boss's own `sounds` win (the Golem groans, Cthulhu lashes and whispers). A cue without a file is silent.                                                                                        | Our choice      |
| Player      | Web Audio (`sound/player.ts`): files load once; each boss has a quiet looping background during the fight. Sound starts after the first click or key press (browser rule). "Sound on/off" on both screens, remembered.                                   | Our choice      |
| Hero hits   | A hero's hit sounds like the card's weapon or spell (15 kinds, chosen by words in the card's name, `sound/hitStyle.ts`); a kind can have several files and the app takes turns. Unknown names keep the plain melee, ranged or magic sound.               | Our choice      |

---

## 12. M6 notes: juice

What the latest command means for the screen is worked out in one place,
`packages/app/src/stage/moments.ts` (tested in `moments.test.ts`); the stage, the seats and the
end screen only draw it. Every effect has a "reduce motion" form (Windows setting): no shaking,
shards or particles, and banners and hits fade instead of moving.

| Topic             | Decision                                                                                                                                                                                                                                        | Source / status |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Shields           | A hit wobbles the shield. Cracks show how much is gone against the value it was raised to this round (1–3 cracks, "3 of 6" under it). A broken shield bursts and its pieces fly out from the shield itself.                                     | Our choice      |
| Boss life         | The number pops red on a hit. The bar drops at once and leaves a red strip for what was just lost, which catches up a moment later.                                                                                                             | Our choice      |
| Banners           | "Round N", each boss ability's name and "<boss> is enraged!" cross the stage one after another (1.5 s apart). They repeat what the log says, so screen readers skip them.                                                                       | Our choice      |
| Enrage            | Red flash, shake and embers off the figure; while enraged, a slow red pulse around the stage edges (as well as the enraged picture and badge from M5).                                                                                          | Rulebook p. 10  |
| Heroes hit        | The seat flashes and shakes, and the damage ("−6") rises from it. Attacks that only give status tokens don't flash.                                                                                                                             | Our choice      |
| Screens           | The setup and fight screens fade in. A won or lost fight shows a full-screen Victory or Defeat with "New fight" and "Look back at the fight" (closes it; Esc too).                                                                              | Our choice      |
| Packs next to exe | `asset-packs/<pack>/manifest.json` next to BossFight.exe, same format as the built-in packs, read at every start. They load after the built-in ones and replace only what they provide. The exe may read files in that folder and nowhere else. | Our choice      |
| Exe fix           | The boss figure never drew in the exe (since M4): Pixi's WebGL renderer builds code from strings, which the exe's security policy forbids. `pixi.js/unsafe-eval` swaps in versions that don't, so the policy stays strict.                      | Fixed in M6     |

---

## 13. Flying bosses (our rule, not in the original game)

A boss can take off and land through its abilities. While it flies, melee can't reach it: only
ranged and magic cards hit. The rule is ours; the original game has nothing like it.

| Topic         | Decision                                                                                                                                                                                                       | Source / status |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Boss actions  | `takeOff` and `land` (with `forGood: true` it can never fly again). A boss starts on the ground. Its ability file says when it flies, e.g. "take off every 2 rounds from round 1".                             | Our choice      |
| Melee refused | Playing a card that deals melee damage (attack or support) while the boss flies is refused with "Out of reach". The card stays in the hand and no action is spent, so nobody loses a turn by accident.         | Our choice      |
| On screen     | A "Flying" badge next to the name, the figure hovers over its shadow, the melee shield says "Out of reach", and melee cards are greyed out in the card picker. Landing shakes the stage.                       | Our choice      |
| First flyer   | Ash Wyvern (`packages/content/bosses/ash-wyvern.boss.json`): flies in odd rounds, lands in even ones. Breaking its ranged shield tears a wing and grounds it for the round; below 25% life it can't fly again. | Our design      |
| Art and sound | A code-drawn wyvern until the pictures in ART-PROMPTS §6 exist (it adds a fifth pose, `flying`). Seven sounds made with ElevenLabs, see SOUND-PROMPTS.                                                         | Our assets      |

---

## 14. Cthulhu dives (our rule, not in the original game)

Design: `docs/superpowers/specs/2026-12-03-cthulhu-dive-design.md`. The boss has one position
(ground, air or water); a table in `packages/engine/src/damage.ts` says which damage types can't
reach it there. Flying (§13) uses the same table.

| Topic         | Decision                                                                                                                                                                                                                                             | Source / status |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Dive          | Rounds 3, 6, 9…: Cthulhu dives and heals 3. Under water only magic reaches him.                                                                                                                                                                      | Our design      |
| Tentacles     | One per hero, 4 life (scaled by difficulty). Melee and ranged hit them instead: damage goes into the first one standing, the rest into the next; after the last it is lost.                                                                          | Our design      |
| All cut       | Melee and ranged cards are refused as out of reach, like the flying rule: the card stays in the hand, no action spent. Cards with several types (Rockfall) are refused too.                                                                          | Our choice      |
| Grabbed       | In the Attack phase each tentacle still standing grabs a different hero (random): 1 action fewer next round. Home-made tentacle token by the seat; it goes back after that round.                                                                    | Our design      |
| Surface       | The round after a dive: he surfaces, standing tentacles sink, Tidal Surge makes every attack 1 stronger. The Stars Are Right (50% life; 35% since §18) brings him up for good.                                                                       | Our design      |
| On screen     | "Under water" badge, the figure sinks behind a water line, tentacles from the pack's `guards` pictures, bent and swayed by the app (code-drawn without them), a tentacle row with life, "Hits a tentacle" in the card picker, "Grabbed" on the seat. | Our choice      |
| Art and sound | Optional `submerged` pose (ART-PROMPTS §5); four ElevenLabs sounds (SOUND-PROMPTS).                                                                                                                                                                  | Our assets      |

---

## 15. More mechanics (our rules, not in the original game)

Design: `docs/superpowers/specs/2026-12-03-more-mechanics-design.md`. Boss tricks live in the boss
files as new ability actions; the table rules are picked on the setup screen and are all off by
default, so the printed game is unchanged.

| Topic          | Decision                                                                                                                                                                                                                                                                                                                                        | Source / status |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Weak spot      | `weakSpot`: each round a random damage type (never the last one) deals `bonus` more per Attack or Support. Training Golem: Glowing Rune, +2 from round 2. The shield glows and says "Weak spot".                                                                                                                                                | Our design      |
| Charged attack | `charge`: after `rounds` Attack phases every hero takes `damage`, unless the heroes deal `breakAt` damage first (shields count, guards don't). Ash Wyvern: Inferno, rounds 4, 8…, 6 damage, 10 to stop.                                                                                                                                         | Our design      |
| Burrowing      | `burrow` / `emerge`, like diving (§14) but underground: ranged can't reach the boss; its guards (tunnel ticks) take the ranged hits and grab heroes.                                                                                                                                                                                            | Our design      |
| Hunting prey   | `huntPrey`: the hero who dealt the most damage last round (random on a tie, nobody at 0) is hunted; their attack gets stronger. Target `hunted` for other abilities.                                                                                                                                                                            | Our design      |
| Old Starnose   | Fourth boss, a colossal star-nosed mole (`old-starnose.boss.json`): hunts from round 2, digs down in rounds 2, 5, 8 (a tunnel tick per hero, 3 life), erupts under its prey the round after, comes up for good below 25%.                                                                                                                       | Our design      |
| Next move      | Each seat shows next round's attack from the top of the boss's attack deck ("Next round: Raking Claws 5"). Abilities can still change it.                                                                                                                                                                                                       | Our addition    |
| Recap          | The end screen lists damage, cards, broken shields and best hit per hero, and names the MVP (most damage; ties: more shields broken).                                                                                                                                                                                                           | Our addition    |
| Team combos    | Extra rule: an Attack deals 1 more when a different hero already attacked with that type this round.                                                                                                                                                                                                                                            | Our rule        |
| Arena events   | Extra rule: from round 2, one per round, never the same twice: Fog (ranged −1), Tailwind (ranged +1), Slippery Ground (melee −1), Mana Surge (magic +1), Falling Rocks (1 damage to all), Calm. On screen: its own strip above the boss with the name and each effect as a sentence ("Ranged attacks deal 1 less") in the damage type's colour. | Our rule        |
| Challenges     | Extra rule, one at a time: Glass Boss (half life, attacks +2), Iron Shields (shields +2), Short Fuse (enraged from round 3).                                                                                                                                                                                                                    | Our rule        |
| Narrator       | Spoken lines for abilities, the enrage, the end of the fight and arena events (docs/VOICE-LINES.md, `npm run voices`), one per command, most important first.                                                                                                                                                                                   | Our assets      |
| Art and sound  | Five Codex poses (idle, hurt, enraged, defeated, burrowed) and a meadow background (ART-PROMPTS §7), code-drawn tunnel ticks; 15 ElevenLabs sounds (SOUND-PROMPTS) and 18 narrator lines.                                                                                                                                                       | Our assets      |

---

## 16. The Succubus (fifth boss, our design)

Design: `docs/superpowers/specs/2026-12-03-succubus-design.md`. A flirty, teasing boss: her trick
turns the strongest hero's damage into healing, and she speaks her own lines.

| Topic         | Decision                                                                                                                                             | Source / status |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Charm         | `charm`: the hero who dealt the most damage last round (as for hunting) is charmed; their first Attack or Support damage this round heals her.       | Our design      |
| Conditions    | Abilities can also wait for low life (`if.lifeAtMost`, %) or rage (`if.enraged`).                                                                    | Our design      |
| Succubus      | `succubus.boss.json`: Blown Kiss (charm) in even rounds until enraged; Hard to Get (flies) in even rounds below 50%; Swoop Down; Heartbroken at 25%. | Our design      |
| Her voice     | VOICE-LINES.md has a Voice column; she speaks with the premade voice Lily, the narrator stays George. New line key `charmedHit`.                     | Our assets      |
| Art and sound | Code-drawn placeholder until the pictures in ART-PROMPTS §8 exist; 9 ElevenLabs sounds (SOUND-PROMPTS) and 7 lines of her own.                       | Our assets      |

## 17. Attack sounds and taunts (our assets)

| Topic         | Decision                                                                                                                                                                                | Source / status |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Attack sounds | Every boss attack card has its own sound (`bosses.<id>.attacks` in the manifest, by card name), played as it hits each hero; the general boss-attack sound is the fallback.             | Our assets      |
| Taunts        | Each boss taunts once per Attack phase in its own voice: line key `taunt`, three variants `taunt 1` to `taunt 3`, picked at random, never twice in a row. Lowest priority of all lines. | Our assets      |
| Boss voices   | Premade ElevenLabs voices: Adam (Training Golem), Brian (Cthulhu), Harry (Ash Wyvern), Bill (Old Starnose), Lily (Succubus). The narrator stays George.                                 | Our assets      |

## 18. Balance pass (our design, measured with bots)

`npm run balance` (`tools/balance/simulate.ts`) lets bot players fight every boss with the practice
deck: 300 fights for each group size and level. Before this pass, fights got much easier and shorter
as the group grew (Ash Wyvern on Advanced: 84% wins with 2 heroes, 100% with 3 or 4, over in 2.7
rounds), Cthulhu was nearly unbeatable for two heroes (9%), the Training Golem fell in 1 to 2
rounds, and abilities with a late start were hardly ever seen (Cthulhu's dive in 0% of four-hero
fights). The round-7 enrage was never reached.

The bots are greedy and use no items, hero abilities or table talk, so real players win more often.
The numbers are for comparing bosses, group sizes and levels with each other.

| Topic          | Decision                                                                                                                                                | Source / status |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Life           | Grows in step with the group: a small `base` and a large `perHero`, so a fight lasts about 5 rounds for 2, 3 or 4 heroes.                               | Our design      |
| Shields        | New `shields.perExtraHero`: added to every shield for each hero above two, before difficulty scaling.                                                   | Our design      |
| Levels         | `perLevel` lowered from 0.225 to 0.15–0.2 for the four real bosses, so Professionals is a step up, not a wall. The Training Golem keeps 0.225.          | Our design      |
| Enrage         | Round 6 instead of 7 for the four real bosses: a round long fights do reach.                                                                            | Our design      |
| Targets (bots) | Beginners about 95–100% wins, Advanced 60–95%, Professionals 20–65%, Insane 5–25%. From easiest to hardest: Golem, Succubus, Wyvern, Starnose, Cthulhu. | Our design      |
| Guard in tests | `tools/balance/simulate.test.ts`: every boss is beatable on Beginners with 2 and with 4 heroes, and no boss falls before round 3.                       | Our addition    |

Boss numbers after the pass (life for 2 / 3 / 4 heroes):

| Boss           | Life         | Shields (melee/ranged/magic), growth | `perLevel` | Other changes                                                                                                    |
| -------------- | ------------ | ------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------- |
| Training Golem | 48 / 70 / 92 | 4/3/5, +1 per extra hero             | 0.225      | None.                                                                                                            |
| Succubus       | 50 / 74 / 98 | 3/4/4, +1                            | 0.175      | Tail Flick 5, Velvet Slap 4, Heartbreaker 7.                                                                     |
| Ash Wyvern     | 44 / 65 / 86 | 5/3/4, +1                            | 0.175      | None.                                                                                                            |
| Old Starnose   | 42 / 62 / 82 | 5/4/4, +2                            | 0.15       | None.                                                                                                            |
| Cthulhu        | 42 / 61 / 80 | 6/3/4, +2                            | 0.15       | Dives from round 2 (was 3); rises for good at 35% (was 50%); enrages with Death Throes at 20%; Crushing Coils 5. |

Wins after the pass, for 2 / 3 / 4 heroes (300 fights each):

| Boss           | Beginners       | Advanced        | Professionals  | Insane       | Rounds |
| -------------- | --------------- | --------------- | -------------- | ------------ | ------ |
| Training Golem | 100 / 100 / 100 | 100 / 100 / 100 | 96 / 100 / 100 | 83 / 90 / 99 | 3–4    |
| Succubus       | 100 / 100 / 100 | 95 / 98 / 100   | 53 / 61 / 80   | 25 / 18 / 25 | 4–6    |
| Ash Wyvern     | 99 / 100 / 100  | 84 / 89 / 98    | 49 / 52 / 65   | 14 / 12 / 16 | 4–5    |
| Old Starnose   | 97 / 100 / 100  | 74 / 76 / 90    | 58 / 38 / 48   | 17 / 6 / 11  | 5–6    |
| Cthulhu        | 94 / 95 / 99    | 59 / 60 / 64    | 37 / 17 / 22   | 11 / 11 / 8  | 5–6    |

Every ability is now seen in most fights at every group size (Cthulhu's dive: 95% or more), except
Tentacles Regrow (under 10%: the bots rarely break his melee shield).

### Second pass (2026-12-12)

After the life scaling, shield pools and growing enrage from the original app went in, several
bosses had drifted off the targets (200 fights each; wins for 2 / 3 / 4 heroes): Ash Wyvern won
only 78–84% on Beginners and 17–20% on Advanced; Cthulhu, Old Starnose and the Succubus won 4–19%
on Professionals; the Gambler Djinn won 49–66% on Insane. Copying the original app's own
difficulty spread (life 96–135%, attacks 85–114%) made things worse, so each boss was tuned on
its own instead.

| Boss           | Change                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------- |
| Training Golem | Life scaling 0.85 + 0.15 per step (was 0.9 + 0.1); shields +2 per extra hero (was +1).               |
| Succubus       | Attack and shield `perLevel` 0.175 → 0.125.                                                          |
| Ash Wyvern     | Life per hero 21 → 16; life scaling 0.95 + 0.05 per step; attack and shield `perLevel` 0.175 → 0.15. |
| Old Starnose   | Attack and shield `perLevel` 0.15 → 0.1.                                                             |
| Cthulhu        | Life per hero 19 → 18; life scaling 0.95 + 0.05 per step.                                            |
| Gambler Djinn  | Life per hero 22 → 24; life scaling 0.8 + 0.2 per step.                                              |
| Glutton Cube   | Shields +2 per extra hero (was +1).                                                                  |

Wins after the second pass, for 2 / 3 / 4 heroes (200 fights each):

| Boss           | Beginners       | Advanced       | Professionals | Insane       |
| -------------- | --------------- | -------------- | ------------- | ------------ |
| Training Golem | 100 / 100 / 100 | 99 / 100 / 100 | 67 / 55 / 67  | 18 / 15 / 24 |
| Succubus       | 100 / 100 / 100 | 79 / 81 / 84   | 50 / 56 / 50  | 8 / 7 / 6    |
| Gambler Djinn  | 100 / 100 / 100 | 95 / 97 / 100  | 53 / 56 / 60  | 10 / 14 / 15 |
| Glutton Cube   | 100 / 100 / 100 | 95 / 99 / 100  | 50 / 52 / 58  | 15 / 11 / 9  |
| Ash Wyvern     | 94 / 98 / 99    | 57 / 68 / 65   | 35 / 25 / 29  | 14 / 5 / 9   |
| Old Starnose   | 97 / 98 / 100   | 55 / 74 / 78   | 27 / 22 / 29  | 15 / 13 / 15 |
| Cthulhu        | 94 / 100 / 100  | 73 / 80 / 75   | 42 / 27 / 18  | 14 / 10 / 7  |

Two-hero Ash Wyvern and Old Starnose stay just under 60% on Advanced, and four heroes against
Cthulhu just under 20% on Professionals; the bots play worse than people, so this was left.
Every life scaling keeps Advanced at 100%, so a boss file's written life is its Advanced life.

### New attacks (2026-12-12)

Every boss got one locked or secret attack (docs/BOSS-DESIGN-RULES.md). Locked ones join the
deck when the named ability fires.

| Boss           | New attack                   | How it appears                    |
| -------------- | ---------------------------- | --------------------------------- |
| Training Golem | Rune Blast 6                 | Locked; Cracked Core (50% life)   |
| Ash Wyvern     | Searing Ash 4, 2 Fire        | Locked; Ember Shower (50% life)   |
| Cthulhu        | Song of the Stars 6, 1 Curse | Locked; The Stars Are Right (35%) |
| Old Starnose   | Frenzied Digging 6, 1 Panic  | Locked; Choking Dust (50% life)   |
| Glutton Cube   | Belly Flop 6, 1 Paralysis    | Locked; new ability Overfed (50%) |
| Gambler Djinn  | Ace up the Sleeve 6          | Secret from the start             |
| Succubus       | Secret Admirer 5, 1 Panic    | Secret from the start             |

Bot wins afterwards, for 2 / 3 / 4 heroes (200 fights each), Beginners / Advanced /
Professionals / Insane: Golem 100/100/51–69/13–20, Wyvern 93–97/57–67/21–35/5–9, Cthulhu
96–100/66–74/15–30/5–7, Starnose 95–99/52–73/19–24/9–12, Cube 100/89–99/32–40/3–8, Djinn
100/94–98/48–54/5–12, Succubus 99–100/68–87/42–50/5–6. All moved a few points harder at most.

## 19. Health in the app (our rule, off by default)

The original keeps health on physical counters (rulebook p. 10), and so does this app unless the
group turns on "Health in the app" under Extra rules. Tests: `packages/engine/src/health.test.ts`.

| Topic           | Decision                                                                                                                                                                        | Source / status          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| Rule            | `rules.trackHealth`. Each hero has `health`, from their starting health down to 0, never above the start.                                                                       | Our addition             |
| Counted for you | Boss attacks (after Protection), damage from abilities, charges and arena events, Poison (1 per token), cards that cost health, heals on yourself or on everyone.               | Rulebook p. 7–8, 10      |
| Heal of choice  | With the rule on, a heal for a hero of choice asks "Who gets the healing?", like a Protection. Without it, it stays an instruction for the table.                               | Our addition             |
| By hand         | − and + on each seat (`adjustHealth`): Fire (the player chooses to lose 2 health or a card), hero and class abilities, corrections. Each change is written in the log.          | Our addition             |
| A hero at 0     | The app shows a warning with "End the fight" but never ends the fight itself: the players may still have a correction to make. The rule that 0 health loses stays the players'. | Rulebook p. 10; our call |

## 20. Campaign (our rule)

A second way to play, next to the single fight: all seven of our bosses as a saved ladder, a reward
step after every win, and a tougher boss each time. Design: `docs/superpowers/specs/2026-12-03-campaign-design.md`.
Data: `packages/content/campaigns/the-seven.campaign.json`. Tests: `packages/engine/src/strength.test.ts`,
`packages/content/src/campaign.test.ts`, `packages/app/src/campaign/progress.test.ts`,
`packages/app/src/campaign/lootlist.test.ts`.

Reworked on 2026-12-12 ("The Five" became "The Seven"): the owner asked for the cards the players
get during the campaign to follow the original, naming exactly which cards to take out of the box,
and picked seven fights with two star levels per win.

| Topic                | Decision                                                                                                                                                                                                                                                                                             | Source                           |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Ladder               | Training Golem, Gambler Djinn, Succubus, Glutton Cube, Ash Wyvern, Old Starnose, Cthulhu: easiest to hardest.                                                                                                                                                                                        | Measured, §18                    |
| Boss strength        | 1.0, 1.05, 1.1, 1.15, 1.2, 1.3, 1.4. Multiplies the boss's life (rounded, before Glass Boss halves it) and its difficulty factor, so attacks, shields, guards and charges grow. A first guess: the balance bots cannot play Loot cards.                                                              | Our rule, not measured           |
| Star levels          | The original counts a star level: one per boss beaten, ten in all, and every unlockable card carries the level that unlocks it. Each level holds 5 Loot cards.                                                                                                                                       | Original app data, ANALYSIS §5.9 |
| Two levels per win   | The training fight unlocks the rest of the starting kit; each of the next five wins unlocks two star levels (1-2, 3-4, 5-6, 7-8, 9-10), so the last boss is fought with everything.                                                                                                                  | Owner, 2026-12-12                |
| After stage 1        | The remaining Action cards; Healing Potion (heals 8, one per hero per fight) and Backpack (draw 3, unlimited).                                                                                                                                                                                       | Rulebook p. 9                    |
| After stage 2 (1-2)  | Bronze Loot box (level 1), silver box opened for level 2; Lucky Charm (level 1), Medical Bag (level 2); the Curse pile.                                                                                                                                                                              | ANALYSIS §5.9; rulebook p. 12-13 |
| After stage 3 (3-4)  | Heroes level 2 (new Hero cards, level 3 in the original data); Waterskin and Grandpa's Glass Eye (level 3).                                                                                                                                                                                          | ANALYSIS §5.9; rulebook p. 14    |
| After stage 4 (5-6)  | Heroes level 3 (rulebook, before boss 6); class abilities (level-2 Class cards at level 6 in the original data).                                                                                                                                                                                     | ANALYSIS §5.9; rulebook p. 14-15 |
| After stage 5 (7-8)  | The gold Loot box (opened at level 7).                                                                                                                                                                                                                                                               | ANALYSIS §5.9                    |
| After stage 6 (9-10) | The last Loot cards.                                                                                                                                                                                                                                                                                 | ANALYSIS §5.9                    |
| Left out             | The Ticking Bomb (level 7), the Slime cards (level 8) and the voodoo doll: they belong to the original's own bosses, and none of ours uses them.                                                                                                                                                     | Our call                         |
| Loot per win         | Each player picks one Loot card of each newly unlocked star level, so a deck ends with ten, as after the original's ten wins.                                                                                                                                                                        | Our call                         |
| Exact cards          | The reward screen names the Loot cards of each unlocked star level from the players' own list, `work/cards/loot-unlocks.json` (gitignored, built from the original app's data). Without the list it names only the star levels. Cards that may belong to an expansion are shown as "perhaps also".   | Our rule                         |
| Loot rules           | One Loot card per star level in a deck; one Action card may leave per Loot card earned; a deck keeps at least 20 cards.                                                                                                                                                                              | Rulebook p. 12                   |
| Between fights       | Health back to full, Status tokens off, decks shuffled; the difficulty may change before every boss.                                                                                                                                                                                                 | Rulebook p. 10                   |
| New Hero cards       | Level 2 and level 3 heroes are separate cards with their own QR codes, so after stages 3 and 4 every player scans the new Hero card; names and Class cards are kept.                                                                                                                                 | Owner, 2026-12-03                |
| Saved                | One campaign in browser storage (`bfc.campaign.v1`): next stage, the difficulty of each win, the group, the campaign's own difficulty and rules. Saved the moment a fight is won. Unreadable data counts as no campaign, and so does a save of the old "The Five". A fight in progress is not saved. | Our rule                         |
| Single fights        | Never change the campaign: only a fight started from the campaign screen can advance it.                                                                                                                                                                                                             | Our rule                         |

## 21. Three more card effects

Asked for on 2026-12-03, after the owner's cards showed three effects the app could only describe
in a note. Tests: `packages/engine/src/card-effects.test.ts`.

| Card (example)         | In the card file         | What the app does                                                                                                  | Source                                                     |
| ---------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Precision Shot         | A value `{ "round": 1 }` | The value is the round number times this: 1 in round 1, 2 in round 2. Works wherever a card value is allowed.      | Card front (owner's photo 20261203_222119)                 |
| Diadem of Invisibility | `boostNextAttack`        | If the next hand card the hero plays has an Attack, its first Attack is that much stronger.                        | Card front (owner's photo 20261203_222119)                 |
| Curse of the Raven     | `bossLosesLife`          | The boss loses life at once, whatever its shields or position. It counts as the hero's damage and toward a charge. | Rulebook p. 11; card front (owner's photo 20261203_222222) |

Our calls, where the card does not say: the extra damage goes on the first Attack of a card with
several; a Support is not an Attack and loses it; an Item is not a hand card and leaves it waiting;
it does not carry over to the next round; a hero charmed by the Succubus still takes the life
with `bossLosesLife` (it is not an Attack).

## 22. Card effects for the special cards

Asked for on 2026-12-04, after the owner's photo of 16 special cards showed effects the app could
only describe in a note. Tests: `packages/engine/src/more-card-effects.test.ts`.

| Card (example)         | In the card file                       | What the app does                                                                                                                                               | Source                                     |
| ---------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Bone Club              | `ifHealth` with `atLeast` and `then`   | With health in the app (§19): checks the hero's health at that point and then does the `then` effects. Without it: shows `text` for the players to decide.      | Card front (owner's photo 20261204_071105) |
| Rune of Vengeance      | A value `{ "bossAttack": 1 }`          | The value is what is left of the boss attack planned against the hero who plays the card, times this.                                                           | Card front (owner's photo 20261204_071105) |
| Rune of Vengeance      | `ifDamage` with `atLeast` and `then`   | Does the `then` effects if the card has dealt that much damage so far (to the boss, its shields or its guards).                                                 | Card front (owner's photo 20261204_071105) |
| Antidote, Guard Helmet | `cureStatus` with `"target": "chosen"` | Asks whose tokens go, then removes them like the Medical Bag does (the app picks when there is no choice, otherwise the players tap them).                      | Card front (owner's photo 20261204_071105) |
| Horn of the Chieftain  | `grantAction`                          | Asks which hero, who gets an extra action and takes it right after this card, even out of turn. Then play goes on as if the interrupted hero had just finished. | Card front (owner's photo 20261203_224748) |
| Phoenix Owl            | `healByNextAttack`                     | If the next hand card the hero plays has an Attack, a hero of choice heals by the strength of its first Attack.                                                 | Card front (owner's photo 20261204_071105) |
| Chivalrous Assistance  | `takeAttack`                           | Asks which other hero. That hero's planned boss attack moves to the hero who played the card, whose own attack is cancelled.                                    | Card front (owner's photo 20261204_071105) |

Our calls, where the card does not say:

- A condition's effects can't be conditions themselves, and the teach-a-card form does not offer
  conditions: write them in a card file.
- "This Hero" (Mushroom Powder: heal a hero of choice, who may then act) is the hero chosen
  earlier on the same card. If nobody was chosen yet, `grantAction` asks.
- A given action is one extra action: the hero keeps their own three. They may pass it. Lightning
  on the card they play with it works as usual.
- The strength of an Attack for Phoenix Owl is its value before shields, with every bonus. The
  heal is lost like the extra damage of §21: on a hand card without an Attack, and at the end of
  the round.
- `takeAttack` moves the attack with what is left of it after Protection, and with its extra
  effect. A hero can't choose themselves.

## 23. Card effects from the original app's cards

Asked for on 2026-12-13, after converting the original app's cards (docs/ANALYSIS.md §5.10) left
shield destruction, bonuses for later cards and repeated cards as notes. Card ids are the QR
numbers in the local `work/cards/original.cards.json`; names and texts stay out of the repository.
Tests: `packages/engine/src/original-card-effects.test.ts`.

| Cards (ids)        | In the card file                           | What the app does                                                                                                                                                          | Source                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 276, 314, 359      | `lowerShield` with `amount` (and `shield`) | Lowers one boss shield by the amount. With two or more standing and no `shield` named, it asks which one. Not damage: the rest is lost, whatever the boss's position.      | Original app: `DestroyOneKindOfShield` element (value slot, "any shield" flag) and its `Effect_Description_Destroy_Shield_any` text                                                                      |
| 359                | `ifShieldBroken` with `then`               | Does the `then` effects if this card broke a boss shield.                                                                                                                  | Original app: `HasFlagCondition` on `Flag_LastDestroyShieldActionDestroyedShield`                                                                                                                        |
| 293, 294, 423, 460 | `boostNext` with `element` and `amount`    | If the hero's next hand card has a matching effect (of `damageType`, if given), its first one (with `every`: each one) is that much stronger. Otherwise the bonus is lost. | Original app: `AddBuffAction` on `CardPlayedTrigger`, then `ModifyCardElementValueOnCardElementExecutedAction`; a second trigger removes it after one effect (294, 423)                                  |
| 414, 415, 416      | `roundBonus` with `element` and `"chosen"` | Asks which hero. Until the end of the round, each Attack (Support, Protection) that hero plays is that much stronger. The same card played again moves the bonus.          | Original app: `SaveTappedPlayerData` (which hero), the buff ends on a `RoundPhaseTrigger`, `RemoveBuffAction` first; the Shaman's `Ingame_Shaman_RemoveTotems` message ends the totems played this round |
| 286                | `repeatCard`                               | The last card with an Attack played this fight, by any hero, resolves once more for this hero. Without one, nothing happens.                                               | Owner, 2026-12-13 (printed card); original app: `RepeatCard` element, `Ingame_NoCardToRepeat` message                                                                                                    |
| 313, 316           | `repeatNext` with `damageType`             | If the hero's next hand card has an Attack of that type, it resolves twice. Otherwise it is lost.                                                                          | Original app: `RepeatCard` inside an `AddBuffAction` on `CardPlayedTrigger` with a damage-type tag, and its `Effect_Description_*_Ingame` text                                                           |

Our calls, where the data does not say:

- A repeated card ignores its Lightning (owner, 2026-12-13). A replay never starts another replay.
- The totems were not checked against the printed cards (the owner skipped that question); the
  amounts are the app's values. Card 423's bonus only counts for a Shaman in the original app; it
  is a Shaman card, so we leave that out.
- "Next card" bonuses work like `boostNextAttack` (§21): the hero's own next hand card; an Item
  leaves them waiting; they end with the round. The original app's buff waits for the next card
  anyone plays.
- Lowering a shield counts toward the hero's damage and broken shields in the recap and for
  hunting, and it triggers the boss's shield-broken abilities. It does not wear down a charge.
- `boostNext`, `roundBonus`, `repeatNext` and `ifShieldBroken` are not in the teach-a-card form:
  write them in a card file.
- Still notes: card 424 (its value can't be read and the owner doesn't know the printed text),
  the bonuses of 464, 478 and 479 (their duration is not clear from the data), and 417.
