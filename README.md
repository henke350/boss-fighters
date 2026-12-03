# Boss Fight Companion

A Windows companion app for co-operative boss fights played with QR-coded cards: scan your cards
with the webcam, and the app runs the boss. Personal hobby project, not distributed.

- **Analysis** of the original app and rules: [docs/ANALYSIS.md](docs/ANALYSIS.md)
- **Plan and milestones**: [docs/PLAN.md](docs/PLAN.md) (current: **M2 done, boss files**; next: M3, playable on screen)

## Layout

| Folder               | What lives there                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `packages/engine`    | Game rules as pure TypeScript: no screen, no clock, no `Math.random`. `dispatch(state, command) → { state, events }`. |
| `packages/content`   | Boss and card files (JSON), their schemas, and the loader that validates them into engine definitions.                |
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

## Everyday commands

| Command          | What it does                                                                  |
| ---------------- | ----------------------------------------------------------------------------- |
| `npm run dev`    | Start the app with live reload.                                               |
| `npm test`       | Run all unit tests once (`npm run test:watch` keeps them running).            |
| `npm run schema` | Regenerate the JSON Schemas after changing `packages/content/src/schemas.ts`. |
| `npm run check`  | Type-check, lint, format check and tests: run before every commit.            |
| `npm run build`  | Production build into `packages/app/dist`.                                    |
| `npm run format` | Auto-format all files with Prettier.                                          |

## Ground rules

- Work on feature branches, never on `main`.
- Never commit original app contents (APK, extracted data, art or sound). They belong in `work/` or
  `assets-original/`, both gitignored.
- Every value taken from the rules or the original app cites its source (manual page or file/class).
- The engine stays pure. ESLint blocks `Math.random`, `Date.now` and browser globals in
  `packages/engine`; use the seeded RNG in `rng.ts`.
