# Rules for designing a new boss

Every rule the owner has given for making bosses, in one place. Read this before proposing or
building a boss. Each rule says when it was given, so it can be traced back to the
conversation. A boss is done only when every point under "What every boss ships with" is in
place.

## Who the boss is

- **Our own design, never a copy.** No boss, picture, sound or look may come from the original
  board game or its app (project brief, 2026-12-03). When a boss borrows a well-known idea, use
  only the general idea, never its artwork or text. For example, the Glutton Cube takes the idea
  of a see-through jelly cube, not any Dungeons & Dragons picture (2026-12-04).
- **Non-traditional bosses.** Try to make bosses that are not the usual fantasy villain
  (2026-12-03).
- **Monsters and creatures, not machines.** The Grand Excavator was turned down as a machine and
  became Old Starnose, a monster animal with the same powers (2026-12-03).
- **A clear personality.** For example, the Succubus is flirty and teasing (2026-12-03). The
  personality shows in her rules, her lines and her pictures, not only in her name.

## How the boss plays

- **It works with the cards the players already have.** New mechanics must be playable with the
  existing cards. New tokens are fine when the owner can make them at home (2026-12-03).
- **Its state is visible on screen.** When a boss changes how it can be hit, the screen shows it
  clearly. Example: the flying boss can't be hit in melee while it flies, and the screen shows
  whether it is flying or landed (2026-12-03).
- **Effects are written out, easy to see.** Arena events and similar effects are spelled out in
  plain words on the screen, not hidden in the log (2026-12-04).
- **A mechanic must feel good at the table.** If one doesn't, replace it rather than patch it.
  The Djinn's wheel spin was dropped for a push-your-luck dice rule (2026-12-04).
- **A special surprise late in the fight.** Every boss has one unique surprise it unleashes
  during the battle, the way the original's Soul Huntress comes back from the dead just when
  you think you have won (2026-12-04). See `docs/superpowers/specs/2026-12-04-boss-surprises-design.md`.
- **Shields can keep their damage.** A boss file may set `shields.persistent: true`: a shield
  still standing keeps its remaining value into the next round, and only a broken one is raised
  fresh. Default off, shields renew every round. Source: the original app's
  `BossShield._persistent` flag (docs/ANALYSIS.md) (2026-12-12).
- **Taunts.** Every boss says taunting things (2026-12-03).
- **Reactions to the players.** Every boss reacts directly to what the players do, so the
  players have to work out how to avoid it (2026-12-05). A reaction fires when a hero plays a
  certain kind of card (an Attack type, a heal, an item) or breaks a shield, and the boss file
  says so with a `cardPlayed` or `shieldBroken` trigger. The players learn it by seeing it
  happen, so the screen names the reaction each time it fires. A good reaction has a way
  around it: wait, use another damage type, or spend an Anti-Boss-3000 on it. Example:
  Cthulhu's Eldritch Backlash on every magic card. Every boss has one
  since 2026-12-05; see `docs/superpowers/specs/2026-12-05-boss-reactions-design.md`.
- **A reaction can change the card.** A `cardPlayed` reaction fires before the card does
  anything, so it can weaken the card (`weakenCard`: every Attack, Support, Protection and heal
  on it is that much weaker) or stop it (`denyCard`: the card does nothing, but it and the
  Action are spent), like the original app's `DenyCard` (2026-12-12). The screen says what
  happened to the card. Use `denyCard` sparingly: losing a whole card stings, so it needs a
  clear way around it. Example: the Succubus's Spurned makes a Protection card 2 weaker.
- **Difficulty changes boss life too.** The level chosen before the fight scales the boss's life
  as well as its attacks and shields, as in the original app (2026-12-12). The boss file says how
  with `life.difficulty`; the first guess for every boss is 90%, 100%, 110% and 116% of the
  written life from Beginners to Insane, so Advanced keeps the written life. Then tune `perLevel`
  per boss with `npm run balance`: a lower one flattens the climb from Advanced to Insane, a
  higher one steepens it. Keep `base` at 1 − `perLevel` so Advanced still uses the written life
  (second balance pass, docs/PLAN.md §18, 2026-12-12).
- **Difficulty goes up in uneven steps.** Beginners, Advanced and Professionals are one full
  step apart, and Insane is only 0.6 of a step above Professionals, in the proportions of the
  original app's difficulty values 0.2, 0.7, 1.2 and 1.5 (2026-12-12). Every boss's `perLevel`
  (for attacks, shields and life) counts per step: 0, 1, 2 and 2.6 steps.
- **Enrage builds up.** From the enrage round on, every attack gets the boss's `attackBonus`,
  plus `growth` for each round it has already been enraged, and the bonus is added before the
  difficulty multiplier, as in the original app (2026-12-12). A long fight gets more dangerous
  every round. The first value for every boss is growth 0.5 (+2, +2.5, +3, ...); the Training
  Golem has no growth, so new players see a plain enrage first.
- **Shields are drawn from a pool.** Each damage type the boss guards has a pool of shield
  values, and each round draws one, like the original app (2026-12-12). No value repeats until
  the pool is used up, so the group has to look at the shields every round before choosing where
  to hit. The first pools are the old value ± 1, for example `[4, 5, 6]`. A type the boss doesn't
  guard stays `0`, and the Training Golem keeps fixed shields so new players learn the rule first.
- **An ability can redraw.** `redrawAttack` (with a target, before the Attack phase) sends the
  targeted heroes' attacks back and draws new ones from the attack deck; `redrawShields` raises
  this round's shields again from the pools. Both follow the normal drawing rules, like the
  original app's `RedrawAttacks` and `RedrawShields` (2026-12-12). A new attack replaces any
  bonus the old one had.
- **A boss can learn new attacks.** An attack marked `locked` stays out of the attack deck
  until an ability's `unlockAttacks` shuffles it in; `lockAttacks` takes attacks out again (one
  already planned still hits, and the last open attack never goes). Use it to make a fight
  change as it goes: new attacks at half life or when enraged. Most of the original app's bosses
  start with about 4 attacks and unlock the rest this way (docs/ANALYSIS.md §5.8, 2026-12-12).
- **An attack can be secret.** A `secret` attack shows its name but "?" for its strength until
  the Attack phase, as the original app's `_secret` attacks do (§5.8, 2026-12-12). A Protection
  still works on it, but the players can't see how much is left. Use it sparingly: a secret
  attack makes it hard to plan Protection, so give it a name that hints at its strength.
- **Every boss has a locked or a secret attack.** Owner's rule (2026-12-12), as in the original
  app, where most bosses gain attacks during the fight and a few hide one's strength. Lock an
  attack that fits a turning point and unlock it there (Cthulhu's Song of the Stars when the
  stars are right); keep secret attacks for tricksters (the Djinn's Ace up the Sleeve, the
  Succubus's Secret Admirer). `attackvariety.test.ts` checks every built-in boss.
- **An attack can have its own scaling.** An attack with its own `difficulty` scales with it
  instead of the boss's, as every attack does in the original app (2026-12-12). Example: an
  attack that heals the boss can stay the same on every level with `{ base: 1, perLevel: 0 }`.
  Without it the attack scales like the rest of the boss.

## What every boss ships with

- **Pictures, made by Codex.** Four poses, `idle`, `hurt`, `enraged` and `defeated`, 1024 × 1024
  with a transparent background, and a 1920 × 1080 background. The other poses are edits of
  `idle`, so it stays the same character. Follow the shared style in `docs/ART-PROMPTS.md`
  (2026-12-03).
  - Always write the complete Codex prompt in the chat, ready to paste (2026-12-03).
  - Codex can also be driven through the Codex plugin, in a separate session (2026-12-04).
  - Anything drawn for a boss, like Cthulhu's tentacles, is a Codex picture that the code
    animates, not shapes drawn in code (2026-12-04).
  - Prompts never name the original game, its publisher or its bosses.
- **The boss is big on screen.** The boss picture must be large, and the fight must fit a 1080p
  screen without scrolling (2026-12-03 and 2026-12-05). Check a new boss's extra panels (dice,
  cube and the like) at 1536 × 794, which is a 1080p screen at 125% scaling.
- **Sounds, made by ElevenLabs.** Generated as files ahead of time, never during play
  (2026-12-03). Run the ElevenLabs prompts automatically; don't hand them to the owner to run
  (2026-12-03). Each attack gets its own sound, varied by weapon and magic type (2026-12-03 and
  2026-12-04). Keep each place's ambience (2026-12-04). No single sound, like a loud "pling",
  may drown out the others (2026-12-04).
- **Voice lines.** Three taunts and the boss's other lines in its own ElevenLabs voice, listed
  in `docs/VOICE-LINES.md` (2026-12-03).
- **Two music tracks.** A dramatic battle soundtrack and an even more dramatic one for when the
  boss is enraged, never calm or cosy (2026-12-04). The players can set the music's volume or
  turn it off (2026-12-04).
- **All music is 100% instrumental.** No choir, not even a wordless one, no singing, no voices
  of any kind. Every music prompt in `docs/SOUND-PROMPTS.md` says so (2026-12-05).

## How the work is done

- Explain things in plain English, keep the code professional, and recommend one option when
  there are several (project brief).
- Bosses are data files (JSON with a schema), so a new boss needs as little code as possible
  (project brief).
- Work on a feature branch, never on main; merge by pull request (project brief).
- Document every value taken from the original app or rules with its source (project brief).
- Never commit unpacked APK contents, extracted assets, card photos or the manual (project
  brief).
