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

| Topic                | Decision                                                                                                                           | Source / status |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Validation           | zod schemas in `src/schemas.ts`. Errors name the file and the field, e.g. `my.boss.json is not valid: ✖ ... → at life.base`.       | Our choice      |
| Schema and engine    | `src/types.check.ts` fails the type-check if the file format and the engine types drift apart.                                     | Our choice      |
| JSON Schema files    | Generated by `npm run schema` and committed. A test fails if they are out of date.                                                 | Our choice      |
| First boss           | Training Golem: life 20 + 4 per hero, 7 attacks (values 3–5, Mud Spit poisons), shields from round 2 (melee 4, ranged 3, magic 5). | Original design |
| Practice cards       | Invented heroes, classes and actions with ids 9001–9113, so tests and demos never need the publisher's card data.                  | Original design |
| Your physical cards  | Their definitions will be generated into gitignored `work/` from the extracted card table and loaded on top with `mergeCards`.     | M3              |
| Not yet in the files | Enrage, triggers, difficulty levels, items.                                                                                        | M5              |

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
