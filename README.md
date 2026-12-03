# Boss Fight Companion

A Windows companion app for co-operative boss fights played with QR-coded cards: scan your cards
with the webcam, and the app runs the boss. Personal hobby project, not distributed.

- **Analysis** of the original app and rules: [docs/ANALYSIS.md](docs/ANALYSIS.md)
- **Plan and milestones**: [docs/PLAN.md](docs/PLAN.md) (current: **M6 done, juice**, plus our own **flying bosses** (Ash Wyvern), **diving bosses** (Cthulhu and his tentacles), **more mechanics** (Old Starnose the burrowing mole, weak spots, charged attacks, extra table rules, a fight recap and a narrator) and the **Succubus**, who charms the hero who hurt her most; next: M7, boss editor)

## Layout

| Folder               | What lives there                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `packages/engine`    | Game rules as pure TypeScript: no screen, no clock, no `Math.random`. `dispatch(state, command) → { state, events }`. |
| `packages/content`   | Boss and card files (JSON), their schemas, and the loader that validates them into engine definitions.                |
| `src-tauri`          | The Windows wrapper (Tauri): window, portable storage, card files next to the exe.                                    |
| `packages/app`       | What you see and hear: Vite + PixiJS screens, animation, sound, card scanning.                                        |
| `tools/analysis`     | Python scripts used for the Stage 1 analysis of the original app.                                                     |
| `docs`               | Analysis and plan.                                                                                                    |
| `work/` (gitignored) | Unpacked APK, extracted data, Python venv. Never committed.                                                           |

## Getting started

Needs Node.js 22.12 or newer.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:5173.

## Single fight or campaign

The first screen asks how you want to play. A **single fight** is one boss of your choice. The
**campaign** takes the group through all five bosses in order: after each win the app tells you
which better cards to add from your own box (Items, Loot cards, hero levels), and the next boss is
tougher. The app remembers where the campaign is.

## Your own cards

The app knows the invented practice deck out of the box. For your physical cards:

- Scan a card it doesn't know, and it asks what the card shows. It remembers the answer in this
  browser. **Save taught cards to a file** on the setup screen exports them.
- Card files in `work/cards/*.cards.json` (gitignored) are loaded on top. Put exported files there
  to keep them for good. The format is checked against `packages/content/schema/cards.schema.json`.

## Everyday commands

| Command               | What it does                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------- |
| `npm run dev`         | Start the app with live reload.                                                             |
| `npm test`            | Run all unit tests once (`npm run test:watch` keeps them running).                          |
| `npm run cards:names` | Write card-name hints to `work/cards/card-names.json` from the Stage 1 card table.          |
| `npm run sounds`      | Generate the sound effects in docs/SOUND-PROMPTS.md with ElevenLabs (`-- --dry-run` first). |
| `npm run voices`      | Generate the narrator lines in docs/VOICE-LINES.md with ElevenLabs (`-- --dry-run` first).  |
| `npm run balance`     | Bot players fight every boss many times; prints win rates per group size and level.         |
| `npm run schema`      | Regenerate the JSON Schemas after changing `packages/content/src/schemas.ts`.               |
| `npm run check`       | Type-check, lint, format check and tests: run before every commit.                          |
| `npm run package`     | Build the portable Windows app into `release/BossFight/` (needs Rust and VS Build Tools).   |
| `npm run build`       | Production build into `packages/app/dist`.                                                  |
| `npm run format`      | Auto-format all files with Prettier.                                                        |

## Ground rules

- Work on feature branches, never on `main`.
- Never commit original app contents (APK, extracted data, art or sound). They belong in `work/` or
  `assets-original/`, both gitignored.
- Every value taken from the rules or the original app cites its source (manual page or file/class).
- The engine stays pure. ESLint blocks `Math.random`, `Date.now` and browser globals in
  `packages/engine`; use the seeded RNG in `rng.ts`.
