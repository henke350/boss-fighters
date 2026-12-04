# Boss surprises: one late-fight twist per boss

Status: approved by the user on 2026-12-04. Batch 1 (Training Golem, Cthulhu, Gambler Djinn) is
built; batches 2 and 3 are not.

## Why

Every boss has its own repeating trick (dice, swallowing cards, diving), but the players have seen
all of it by round 3. The rest of the fight is the same trick again plus a predictable "angry at low
life" step, and three bosses (Ash Wyvern, Old Starnose, Succubus) share the same ending: "lands for
good and enrages". The table should instead get one moment per fight that nobody saw coming the
first time, and that is different for every boss.

The idea that a boss should have a surprise comes from the original board game, where one boss
returns after it seems beaten. We take only that idea. No surprise below copies an original boss,
and no number, name, text, picture or sound comes from the original app or rules. Every value in
this document is our own starting guess.

## Goals

- Each of the seven bosses has exactly one surprise.
- It happens once per fight, late (at 40% life or lower, or at 0 life).
- No two surprises work the same way.
- The app announces it clearly: a banner, a sound, a spoken line, and a log line that says in plain
  words what the players must now do.
- The boss's repeating trick stays as it is.

## Not in scope

- Tuning the numbers. They are first guesses and need real fights.
- Putting bosses in the campaign.
- Changing attack lists, shields or life of any boss, except where a surprise says so.
- Random or selectable surprises. Each boss always has the same one.

## What would make this a failure

- A surprise the players can't understand from the screen and have to look up.
- A surprise that only changes numbers (for example "+2 shields"), so nobody notices it.
- A straight copy of "the boss comes back from the dead".
- A fight that can end in a state where nobody can win or lose.

## Approaches considered

1. **One hand-made surprise per boss (chosen).** Each fits the boss's theme and plays differently.
   Costs the most: seven pieces of engine work and new pictures for four bosses.
2. **One shared "second phase" for all bosses.** A single rule: at 0 life the boss gets up again
   with new attacks. Cheap, but it is the same for everyone, so it fails the request that each
   surprise is unique, and it is close to the original game's twist.
3. **A pool of surprises drawn at random.** Fights stay fresh for longer, but the surprise no longer
   belongs to the boss, and each one would have to work with every boss's own trick.

The user picked approach 1 and approved the seven surprises below on 2026-12-04.

## The seven surprises

All amounts written "per hero" scale with the number of heroes. Amounts that are damage or life of
boss-side things also scale with difficulty in the same way boss attacks, shields and guards
already do.

### Training Golem: Core Meltdown (at 0 life)

- The golem does not fall. Its core is exposed with its own life: 6 per hero.
- A countdown of 2 rounds starts. During the countdown the golem makes no attacks and has no
  shields. Every damage type hits the core. The Glowing Rune, Rumble and Cracked Core stop.
- If the core reaches 0 before the countdown ends, the golem is defeated and nothing explodes.
- If the second countdown round ends with the core still alive, it explodes: 6 damage to every
  hero. Then the golem is defeated. If every hero has fallen, the heroes lose as usual; otherwise
  they win.
- Screen: the life bar is replaced by a core bar and a large countdown ("Explodes in 2 rounds").

### Ash Wyvern: The Mother's Cry (at 40% life)

- Two hatchlings arrive per fight, plus one for each hero beyond two. Each has 4 life.
- While a hatchling lives, the Wyvern takes no damage. All damage, of any type, goes into the
  hatchlings in order; damage left over after the last one is lost. This is the same rule the
  tentacles and tunnel ticks follow today.
- Each living hatchling adds 1 damage to one random hero's attack at the start of each round.
- The Wyvern's flying, Inferno and Broken Wings rules stay. While hatchlings live the Wyvern's
  position does not matter for reaching the hatchlings.
- Ember Shower (at 50%) stays.

### Old Starnose: The Meadow Caves In (at 25% life)

- Replaces "Cornered".
- The ground collapses and the fight moves into the tunnels for the rest of the fight. The
  background picture, ambience and music change to a tunnel set.
- Old Starnose comes up for good (as today) and enrages (as today). Any tunnel ticks are removed.
- New: in the dark, ranged cards deal half damage, rounded up, until the fight ends.
- Scent of Prey continues.

### Cthulhu: Beyond Comprehension (at 35% life)

- Replaces "The Stars Are Right".
- Cthulhu surfaces for good (as today) and gains 1 to all shields (was 2).
- New: from now on the app hides the boss's numbers. The life bar, the life number, shield values
  and the amounts in log lines about damage to the boss are shown as shifting glyphs. The engine
  keeps the real numbers; only the display changes.
- The heroes' own numbers and the boss's planned attacks stay readable.
- Death Throes (at 20%) stays and is the only hint of how far the heroes have come.
- The victory screen shows the real numbers again.

### Succubus: True Form (at 25% life)

- Replaces "Heartbroken".
- She lands for good and enrages (as today).
- New: her pictures, name plate ("The Succubus, unmasked"), voice lines and attack list change.
  The boss file gets a second attack list used from this moment; the attack deck is rebuilt from
  it at the start of the next round. Proposed list: Rending Claws 5 ×2, Wing Buffet 4 ×2 (everyone
  1 panic), Soul Drain 4 and heals her 2, Hellfire Kiss 6 and 1 fire.
- Blown Kiss already stops when she is enraged. Heroes who are charmed at that moment are freed.

### Gambler Djinn: Double or Nothing (at 0 life)

- Once per fight. The Djinn does not fall. The hero who dealt the last blow must roll one die,
  with a button, using the existing tumbling die.
- 3 to 6: the Djinn is defeated.
- 1 or 2: he returns with 5 life per hero, enraged, and the fight goes on. His dice offer
  continues. The next time he reaches 0 life he is defeated with no roll.
- Nothing else can be done until the die is rolled.

### Glutton Cube: Splits in Two (at 0 life)

- The cube bursts into two small cubes, each with 4 life per hero and no shields.
- The swallowed cards are divided between them, alternating, oldest first. A hero who is engulfed
  at that moment is freed.
- The players choose which small cube a card hits. Destroying one releases the cards it holds.
- The sticky die still applies to melee cards; a stuck card goes into the cube that was hit.
  Cards still dissolve after the usual number of rounds. Engulf stops.
- The cube's attacks continue while either small cube lives. Both destroyed means victory.
- "Shaken loose" (enough damage in one round) applies to each small cube separately, at half the
  usual threshold, rounded up.

## Rule details settled after review

A reviewer read this design against the engine. These are the answers to its questions. They are
the author's calls, not decisions by the user, and can be changed.

### All surprises

- A surprise fires at most once per fight. The "already fired" mark is set before anything else
  happens, so later life loss in the same moment cannot start it twice.
- A hit that takes a boss straight to 0 life skips its remaining "at X% life" abilities, as today.
- When a boss enters a last stand (Golem, Djinn, Cube), the rest of the card that caused it is
  lost, including leftover damage. Poison tokens on the boss are removed.
- Life of the core, the small cubes and the returning Djinn scales the same way boss life does
  today, including the boss-strength and Glass Boss options. The explosion scales with difficulty
  like a charged attack.
- Damage to the core, a small cube or a hatchling counts in the heroes' statistics and for
  Scent of Prey style rules, like damage to the boss.
- The app still never ends a fight as lost by itself. Players use "Give up" as today.

### Training Golem

- If the golem reaches 0 life before the Attack phase, that round is countdown round 1 and the
  core explodes in the Attack phase of the next round. If it happens later in the round, the next
  round is round 1. This is how charged attacks already count.
- During the countdown no attacks are planned, shields are cleared and not raised again, the
  weak spot is cleared, and none of the golem's abilities run.
- Direct life loss (cards that say "the boss loses life") hits the core.
- After the explosion the fight is won, whatever state the heroes are in.

### Gambler Djinn

- The roller is the hero whose turn it is when he reaches 0 life, which is the hero whose card
  dealt the last blow. Outside a turn (poison in the Status phase) it is the first hero.
- If cashing in the pot by playing a card is what takes him to 0, that card is not played: it
  stays in the hand and costs no action.
- While the roll is waiting, only "roll" and "give up" are allowed. This holds in every phase,
  including the Status phase.
- If he returns: the round's dice offer and pot are cleared, no new offer comes that round, and
  the enrage strengthens his attacks from the next planning on.

### Ash Wyvern

- Hatchlings are a new use of guards: damage is sent to them before the reach check, whatever
  the Wyvern's position. They do not grab heroes.
- Damage to hatchlings counts toward breaking a charging Inferno.
- Poison and direct life loss still reach the Wyvern past the hatchlings, as they bypass guards
  today.
- The bite is added after attacks are planned, starting the round after the hatchlings arrive.
- If one hit crosses both 40% and 25%, both abilities run, hatchlings first.
- As built: a hatchling's life follows the difficulty level the same way Cthulhu's tentacles do
  (4 as written, 3 on Beginners).

### Glutton Cube

- As built: the players tap the small cube they aim at, and every card hits that one until they
  tap the other. This replaced a question after every card, which would have stopped the game at
  each scan. When a small cube is destroyed the aim moves to the one that is left.
- As built: damage beyond what destroys a small cube is lost; it does not carry over to the other.
  With hatchlings the rest of a hit goes into the next hatchling, and only what is left after the
  last one falls is lost.
- Each small cube keeps its own list of held cards, its own damage count for the round and its
  own "shaken" mark. Small cubes have no shields.
- Direct life loss hits the small cube with more life (the first one on a tie).

### Succubus

- Attacks already planned for the round stay. The new attack list is used from the next round.
- Two new attack effects are needed: a status for every hero, and healing the boss. Like other
  attack effects they are skipped when the attack is reduced to 0.
- Soul Drain can lift her above 25% life. Nothing fires again.
- As built: the boss file has a `trueForm` entry (name and attack list) and the ability does
  `unmask`. The new deck is shuffled at once; since this round's attacks are already planned, the
  first attack from it comes next round. Her name in the log stays "Succubus"; only the name plate
  changes.
- As built: the true form has her own music track and a second voice (Charlotte) for six lines.

### Old Starnose

- The halving is the last step on a ranged card's damage, after every bonus and before shields.
  Rules that read how much damage the card did see the halved number. Direct life loss and
  effects that are not damage are not halved.
- As built: a ranged hit of 1 stays 1. The hit that brings the meadow down still counts in full.
- As built: pictures, sounds and lines for a changed boss sit under `forms` in its manifest entry
  (`tunnels` for Old Starnose, `trueForm` for the Succubus) and replace only what they name.

### Cthulhu

- Hidden from the moment it fires until the fight ends, even if he heals above 35%: his life,
  his shield values and how cracked they are, and in the log what is left of his life and
  shields after a hit. The log still says how much each card dealt, since the players know
  their own cards. Tentacles are gone by then. Planned attacks and hero numbers stay visible.
  The heroes' statistics are only shown on the end screen, so they need no hiding.

### States that must not get stuck

- A waiting Djinn roll or small-cube choice always has exactly one allowed next step plus
  "give up", in every phase.
- The golem's countdown is counted in rounds, so it ends even if no hero can act.

## How it fits the code

- As built in batch 1: a boss file can have a `lastStand` entry (`meltdown` or `lastRoll`). A boss
  with one is not defeated the first time it reaches 0 life; the last stand runs instead, once.
  The rules are in `packages/engine/src/laststand.ts`. Cthulhu's hidden numbers are an ability
  action, `veil`.
- Three surprises need a "last stand" state on the boss (Golem's core and countdown, the Djinn's
  pending roll, the Cube's two halves). One optional field on the boss state with one shape per
  kind keeps this in one place, next to the existing `dice`, `cube` and `charge` fields.
- The hatchlings reuse the existing guards. They need one new rule: guards that protect a boss
  that is not hidden, and guards that add attack damage each round.
- Starnose needs a flag for the fight's scene, read by the damage rule (ranged halved) and by the
  app (background, ambience, music).
- Cthulhu needs one flag on the boss state that the app reads to hide numbers.
- The Succubus needs an optional second attack list and second picture and voice set in the boss
  file and the asset manifest.
- New commands: roll the Djinn's last die; choose which small cube a card targets.
- Each surprise emits its own event, so the app can show a banner, play a sound and a spoken line,
  and write a log line.
- Saved fights from before this change may not load into the new state. Restarting the fight is
  acceptable.

## Pictures and sound needed

| Boss           | Pictures (Codex)                          | Sound and voice (ElevenLabs)                 |
| -------------- | ----------------------------------------- | -------------------------------------------- |
| Training Golem | none (core drawn by the app)              | alarm tick, explosion, defuse, 2 lines       |
| Cthulhu        | none (glyphs drawn by the app)            | whisper swell, 1 line                        |
| Gambler Djinn  | none (existing die)                       | drum roll, 2 lines (wins the roll, loses it) |
| Ash Wyvern     | hatchling                                 | shriek, hatchling chirp and bite, 1 line     |
| Glutton Cube   | small cube (idle, hurt)                   | wet split, 1 line                            |
| Old Starnose   | tunnel background                         | cave-in, tunnel ambience and music, 1 line   |
| Succubus       | demon form: idle, hurt, enraged, defeated | transformation, 6 lines in a new voice       |

## Order of building

Three batches, each its own branch and pull request:

1. Golem, Cthulhu, Djinn. No new pictures; this batch also adds the "reaches 0 life" trigger.
2. Wyvern, Cube. Both build on guards.
3. Starnose, Succubus. Most new pictures and sound.

## Left to the builder

- Names of types, fields, events and commands.
- How the glyph display is drawn.
- Layout of the core bar, the last-roll prompt and the two small cubes.
- Exact wording of banners and log lines, in the plain style the app already uses.
