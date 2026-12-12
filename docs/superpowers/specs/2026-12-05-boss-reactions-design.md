# Boss reactions (design)

## Intent

The owner's rule (2026-12-05, `docs/BOSS-DESIGN-RULES.md`): every boss reacts directly to what
the players do, so the players have to work out how to avoid it. Today only Cthulhu does. This
design gives the other six bosses one reaction each.

A reaction is part of the puzzle of a fight, not a tax. It fires only on something the players
chose to do, the screen names it every time it fires, and there is always a way around it.

## Goals

- One reaction for each of the Training Golem, Ash Wyvern, Old Starnose, Succubus, Gambler Djinn
  and Glutton Cube, matching the boss's character.
- Each one teaches itself: the first time it fires, the players see its name, hear the boss, and
  can tell what set it off.
- Each one has a way around it: timing, another damage type, another hero, or an Anti-Boss-3000.

## Non-goals

- No change to Cthulhu's two reactions (Eldritch Backlash, Tentacles Regrow).
- No list of a boss's reactions shown before the fight: the players learn them by playing.
- No new cards or tokens.

## Anti-goals

- A reaction that fires on almost every turn, so the players can't avoid it.
- A reaction that stacks out of control because one hero plays several cards of a kind.
- A reaction the players can't trace back to what they did.

## Approaches

1. **Boss-file entries, with one small engine addition (chosen).** Reactions are abilities in
   the boss files, using the existing `cardPlayed` and `shieldBroken` triggers and existing
   actions. The engine gets three optional filters on a trigger (below). This keeps bosses as
   data, as the project brief asks.
2. **A separate reaction system with its own rules engine.** More flexible, but it duplicates
   the ability system that already does this. Rejected.
3. **Reactions written as table rules the players resolve themselves.** No code, but the app
   could not name the reaction when it fires, which is how the players learn it. Rejected.

## The six reactions

| Boss           | Reaction               | Fires when                                                     | What happens                                  | Way around                                                    |
| -------------- | ---------------------- | -------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------- |
| Training Golem | **Stone Recoil**       | A hero plays a melee Attack while the melee shield is still up | That hero takes 1 damage                      | Break the melee shield first, or hit with ranged or magic     |
| Ash Wyvern     | **Dive at the Archer** | A hero plays a ranged Attack while it flies                    | That hero gets 1 Fire                         | Shoot it once it has landed, or use magic in the air          |
| Old Starnose   | **Smells Fresh Blood** | A hero plays a card that heals                                 | Its attack on that hero this round rises by 2 | Heal when your attack is small or you have Protection ready   |
| Succubus       | **Spurned**            | A hero plays a Protection card                                 | That Protection card is 2 weaker (2026-12-12) | Block big, or let a hero she isn't attacking stay open        |
| Gambler Djinn  | **No Card Counting!**  | A hero plays a card that draws cards                           | Every shield gets +1                          | Draw less, or draw in a round you don't mean to break shields |
| Glutton Cube   | **Shiny!**             | A hero uses an Item                                            | That hero gets 1 Paralysis                    | Use items early, or when Paralysis costs you least            |

Anti-Boss-3000 cancels any of them, as it already does for reactions (rulebook p. 11).

Notes on the choices:

- **Dive at the Archer** makes ranged in the air a gamble: ranged is still the way to break the
  ranged shield, and Wing Torn still grounds the Wyvern when that shield breaks.
- **Spurned** stays after the Succubus shows her true form.
- **Shiny!** and **Smells Fresh Blood** can both fire for one card, for example a Healing
  Draught item. That is fine: they belong to different bosses.

Messages (the text shown when it fires; the owner may reword):

- Stone Recoil: "Your blow bounces off the stone and jars your arms. Break its melee shield
  first."
- Dive at the Archer: "The Ash Wyvern folds its wings and dives at the archer, trailing
  flames."
- Smells Fresh Blood: "Old Starnose sniffs the air. It smells fresh blood, and turns towards the
  healer."
- Spurned: "Playing hard to get? The Succubus pouts, and her kiss melts your guard. This
  Protection is 2 weaker." (Until 2026-12-12 Spurned raised her attack by 2 instead; it now
  weakens the card itself, so the players see what she did to it.)
- No Card Counting!: "The Djinn slams the table. No card counting in my house! Every shield
  grows."
- Shiny!: "Something shiny! The cube lunges at it and catches the hero in its jelly."

## Engine

Three optional filters on an ability trigger, so the boss files can say exactly when a reaction
fires. All three default to "no filter", so every existing boss file stays valid.

- `cardKind: "action" | "item"` on `cardPlayed`: fire only for that kind of card. Needed for
  Shiny! (items have no effect kind of their own).
- `while: "flying" | "shieldUp"` on `cardPlayed`:
  - `flying`: only while the boss is in the air (Dive at the Archer).
  - `shieldUp`: only while the boss's shield of the trigger's `damageType` is above 0 (Stone
    Recoil). A trigger with `while: "shieldUp"` must name a `damageType`; the schema checks
    this.
- `limit: "perHeroPerRound"` on any trigger: the reaction fires at most once per hero per round.
  Used by Smells Fresh Blood, Spurned and No Card Counting!, so a hero who plays two Protection
  cards does not give the Succubus +4. Stone Recoil, Dive at the Archer and Shiny! have no limit:
  each card costs something, which is the point.

The reaction runs when the card is scanned, before its effects, like Cthulhu's (existing
behaviour of `cardPlayed`). So Stone Recoil checks the shield before this card's damage lands.

Actions are the existing ones: `damageHeroes`, `giveStatus`, `strengthenAttacks` and
`raiseShield`, all with target `active` where they target a hero, plus `message`.

`strengthenAttacks` on the active hero raises this round's planned attack on them. If the boss
plans no attack on that hero this round, nothing changes; the message still shows. (Builder's
call how to word that in the log.)

## App

- When a reaction fires, the app shows the same named banner as other boss abilities, plays the
  boss's `reaction` sound, and plays the voice line keyed by the reaction's name, using the
  existing ability moments, cues and voice look-up.
- The log names the reaction and the hero it hit, like Cthulhu's Eldritch Backlash does today.

## Sound and voice

- One sound per reaction, under the boss's `sounds.reaction` in the manifest, with its prompt in
  `docs/SOUND-PROMPTS.md`, generated with ElevenLabs. No music changes.
- One voice line per reaction, keyed by the reaction's name, in the boss's own voice, in
  `docs/VOICE-LINES.md`. The Golem, Wyvern, Starnose, Djinn and Cube lines use their existing
  voices; the Succubus uses Lily (her masked voice) and, after the unmasking, the true-form line
  under `forms.trueForm.voice` in Charlotte's voice.

## Tests

For each reaction: it fires on the right card, does not fire on another kind of card, does what
it says, and is cancelled by Anti-Boss-3000. Plus:

- Stone Recoil does not fire once the melee shield is broken.
- Dive at the Archer does not fire while the Wyvern is on the ground.
- Spurned fires once for a hero who plays two Protection cards in a round, and again next round.
- Every existing boss file still validates.

## Left to the builder

- Exact sound prompts and voice lines, in the style of the existing ones.
- Where in the engine the once-per-round memory lives (it resets at round start).
- All numbers are first guesses, to tune after the owner has played.

## As built

- "While it flies" and "while the shield is up" are conditions in the ability's existing `if`
  block (`position: "air"` and the new `shieldUp`), not a separate `while` filter: the engine
  already had `if` for exactly this. The trigger gained `cardKind`, and the ability gained
  `limit: "perHeroPerRound"`.
- The `abilityTriggered` event says `reaction: true` for a reaction, so the app plays the boss's
  `reaction` sound (or its ability sound when it has none).
- Using the Field Satchel item against the Glutton Cube takes away the Paralysis that Shiny!
  just gave, because the reaction lands before the item's effect. Left as is: it is a fair way
  around, and the players have to find it.
- Voice lines: Adam, Harry, Bill, Lily, Callum and Daniel speak their boss's line; Charlotte
  speaks the Succubus's line after the unmasking.
