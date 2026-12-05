# Narrator voice lines (ElevenLabs)

Short spoken lines for the big moments of a fight: a boss's special ability, the enrage, the end of
the fight and the arena events. A narrator speaks most of them. Every boss also taunts the heroes in
its own voice as it attacks, and the Succubus speaks all her lines herself (in a second, colder
voice once she has shown her true form). They are our own lines
for our own bosses.

The lines are made once and saved as files; the game only plays the files. It never calls
ElevenLabs and never holds the API key. A line without a file is simply not spoken.

## Generate them with the script

The table below is what the script reads: change a line here, then make it again.

```
npm run voices -- --dry-run                    # list what would be made, spends nothing
npm run voices -- starnose-dig-down            # make only these
npm run voices                                 # make every line that has no file yet
npm run voices -- --force starnose-dig-down    # make one again, replacing its file
```

It uses the key in `.env` (written by `npx -y @elevenlabs/cli@latest onboard init`) and model
`eleven_v4`. The Voice column names a premade voice (the list is `VOICES` in
`tools/sounds/voices.ts`): George (`JBFqnCBsd6RMkjVDRZzb`, a warm narrator), Lily
(`pFZP5JQG7iQjIQuC4Bku`, the Succubus), Adam (`pNInz6obpgDQGcFmaJgB`, the Training Golem), Brian
(`nPczCjzI2devNBz1zQrb`, Cthulhu), Harry (`SOYHLrjzK2X1ezoPC6cr`, the Ash Wyvern), Bill
(`pqHfZKP75CvOlQylNhV4`, Old Starnose), Callum (`N2lVS1w4EtoT3dr4eOWO`, the Gambler Djinn) or Daniel
(`onwK4e9ZLuTAKqWW03F9`, the Glutton Cube) or Charlotte (`XB0fDUnXU5powFXDhCwa`, the Succubus's
true form). Empty means George. Files go to
`asset-packs/default/voice/`. Each one is listed in `asset-packs/default/manifest.json` under
`voice` (every boss) or `bosses.<id>.voice` (that boss only), by its line name. Lines for a
boss that has changed late in the fight are under `bosses.<id>.forms.<form>.voice` and replace
the lines of the same name.

## How the app picks a line

At most one line per command, the most important first (see `packages/app/src/sound/voice.ts`):

1. `defeated` or `heroesFallen`: the fight is over.
2. `stand:meltdown`, `stand:lastRoll`, `stand:returned`, `stand:split` or `veil`: a boss's late
   surprise (its core counts down, it stakes its life on one die, it comes back, it bursts in
   two, its numbers become unreadable).
3. `enraged`: the boss enrages.
4. `charmedHit`: a charmed hero's hit heals the boss (the Succubus laughs).
5. The boss's ability, by its name in the boss file, e.g. `Dig Down`.
6. `arena:<event>`: this round's arena event, e.g. `arena:Fog` (extra rule).
7. `taunt`: the boss strikes in the Attack phase. Each boss has three taunts, `taunt 1` to
   `taunt 3`; the app picks one at random and never the same one twice in a row.

A boss's own line wins over the general one with the same name. So a taunt is only heard in an
Attack phase where nothing more important happens.

## Lines

| File                              | Boss                | Line                    | Text                                                              | Voice     |
| --------------------------------- | ------------------- | ----------------------- | ----------------------------------------------------------------- | --------- |
| `defeated.mp3`                    | every boss          | `defeated`              | The beast falls! Victory belongs to the heroes.                   | George    |
| `heroes-fallen.mp3`               | every boss          | `heroesFallen`          | The heroes have fallen. The boss stands alone.                    | George    |
| `enraged.mp3`                     | every boss          | `enraged`               | It is enraged! Every blow it strikes is harder now.               | George    |
| `arena-fog.mp3`                   | every boss          | `arena:Fog`             | Fog rolls over the arena. Arrows fly blind.                       | George    |
| `arena-tailwind.mp3`              | every boss          | `arena:Tailwind`        | A tailwind rises. Let your arrows fly!                            | George    |
| `arena-slippery.mp3`              | every boss          | `arena:Slippery Ground` | The ground turns slick. Watch your footing.                       | George    |
| `arena-mana-surge.mp3`            | every boss          | `arena:Mana Surge`      | Magic surges through the air.                                     | George    |
| `arena-falling-rocks.mp3`         | every boss          | `arena:Falling Rocks`   | Rocks fall from above! Everyone takes a knock.                    | George    |
| `arena-calm.mp3`                  | every boss          | `arena:Calm`            | A moment of calm.                                                 | George    |
| `starnose-dig-down.mp3`           | Old Starnose        | `Dig Down`              | Old Starnose digs into the earth. Arrows cannot find it now.      | George    |
| `starnose-erupt.mp3`              | Old Starnose        | `Erupt`                 | The ground bursts open beneath its prey!                          | George    |
| `starnose-choking-dust.mp3`       | Old Starnose        | `Choking Dust`          | Dust fills the air. Keep your heads!                              | George    |
| `starnose-cave-in.mp3`            | Old Starnose        | `The Meadow Caves In`   | The meadow gives way! Down into the dark, where arrows fly blind. | George    |
| `starnose-defeated.mp3`           | Old Starnose        | `defeated`              | Old Starnose sinks into the soil, and stays there. Victory!       | George    |
| `wyvern-inferno.mp3`              | Ash Wyvern          | `Inferno`               | The wyvern draws breath. An inferno is coming. Strike it, now!    | George    |
| `wyvern-broken-wings.mp3`         | Ash Wyvern          | `Broken Wings`          | Its wings are torn! The wyvern is grounded, and furious.          | George    |
| `cthulhu-into-the-deep.mp3`       | Cthulhu             | `Into the Deep`         | Cthulhu sinks beneath the black waves. Beware the tentacles.      | George    |
| `golem-cracked-core.mp3`          | Training Golem      | `Cracked Core`          | The golem's core cracks, and its shields harden.                  | George    |
| `succubus-blown-kiss.mp3`         | Succubus            | `Blown Kiss`            | Mwah! That one is just for you, darling. Go on, hit me.           | Lily      |
| `succubus-charmed-hit.mp3`        | Succubus            | `charmedHit`            | Mmm, again? You are far too sweet to me.                          | Lily      |
| `succubus-hard-to-get.mp3`        | Succubus            | `Hard to Get`           | Come and catch me, if you can!                                    | Lily      |
| `succubus-swoop-down.mp3`         | Succubus            | `Swoop Down`            | Did you miss me?                                                  | Lily      |
| `succubus-enraged.mp3`            | Succubus            | `enraged`               | Playtime is over, darlings. Now you have made me angry.           | Lily      |
| `succubus-defeated.mp3`           | Succubus            | `defeated`              | How rude. And I was just starting to like you.                    | Lily      |
| `succubus-heroes-fallen.mp3`      | Succubus            | `heroesFallen`          | Finished already? What a pity.                                    | Lily      |
| `golem-taunt-1.mp3`               | Training Golem      | `taunt 1`               | Hit. Harder. That is what training is for.                        | Adam      |
| `golem-taunt-2.mp3`               | Training Golem      | `taunt 2`               | Stone does not bruise. You do.                                    | Adam      |
| `golem-taunt-3.mp3`               | Training Golem      | `taunt 3`               | Again. And this time, try.                                        | Adam      |
| `cthulhu-taunt-1.mp3`             | Cthulhu             | `taunt 1`               | Your little lights flicker. The deep will swallow them.           | Brian     |
| `cthulhu-taunt-2.mp3`             | Cthulhu             | `taunt 2`               | I have dreamed of drowning you for ten thousand years.            | Brian     |
| `cthulhu-taunt-3.mp3`             | Cthulhu             | `taunt 3`               | Kneel, and the water will be gentle.                              | Brian     |
| `wyvern-taunt-1.mp3`              | Ash Wyvern          | `taunt 1`               | Burn, little knights! Burn!                                       | Harry     |
| `wyvern-taunt-2.mp3`              | Ash Wyvern          | `taunt 2`               | I have picked my teeth with heroes like you.                      | Harry     |
| `wyvern-taunt-3.mp3`              | Ash Wyvern          | `taunt 3`               | Run, if you like. I can smell you from the sky.                   | Harry     |
| `starnose-taunt-1.mp3`            | Old Starnose        | `taunt 1`               | Sniff, sniff. I smell fear, and worms. Mostly fear.               | Bill      |
| `starnose-taunt-2.mp3`            | Old Starnose        | `taunt 2`               | You stomp all over my tunnels and expect a welcome?               | Bill      |
| `starnose-taunt-3.mp3`            | Old Starnose        | `taunt 3`               | Old eyes, young fools. I don't need eyes to find you.             | Bill      |
| `succubus-taunt-1.mp3`            | Succubus            | `taunt 1`               | Ooh, did that sting? Come here, let me kiss it better.            | Lily      |
| `succubus-taunt-2.mp3`            | Succubus            | `taunt 2`               | You are adorable when you flinch.                                 | Lily      |
| `succubus-taunt-3.mp3`            | Succubus            | `taunt 3`               | Is that all, darling? I barely felt it.                           | Lily      |
| `djinn-dice-offer-1.mp3`          | Gambler Djinn       | `The Djinn's Dice 1`    | Care for a little roll? The dice are warm tonight.                | Callum    |
| `djinn-dice-offer-2.mp3`          | Gambler Djinn       | `The Djinn's Dice 2`    | Step up, step up. One little roll never hurt anybody.             | Callum    |
| `djinn-dice-big-pot.mp3`          | Gambler Djinn       | `dice:bigPot`           | Oh, that is a handsome pot. One more? Go on. One more.            | Callum    |
| `djinn-dice-cash-in-1.mp3`        | Gambler Djinn       | `dice:cashIn 1`         | Walking away? How dull. Take it, then.                            | Callum    |
| `djinn-dice-cash-in-2.mp3`        | Gambler Djinn       | `dice:cashIn 2`         | Ugh. Sensible people. I do hate sensible people.                  | Callum    |
| `djinn-dice-bust-1.mp3`           | Gambler Djinn       | `dice:bust 1`           | Bust! Oh, I do love that sound.                                   | Callum    |
| `djinn-dice-bust-2.mp3`           | Gambler Djinn       | `dice:bust 2`           | And there it goes. Thank you for playing.                         | Callum    |
| `djinn-enraged.mp3`               | Gambler Djinn       | `enraged`               | Enough games! From now on, we play for double.                    | Callum    |
| `djinn-defeated.mp3`              | Gambler Djinn       | `defeated`              | Cleaned out... Fine. Take your winnings and go.                   | Callum    |
| `djinn-heroes-fallen.mp3`         | Gambler Djinn       | `heroesFallen`          | Thank you for playing. Do come again.                             | Callum    |
| `djinn-taunt-1.mp3`               | Gambler Djinn       | `taunt 1`               | Care to double down?                                              | Callum    |
| `djinn-taunt-2.mp3`               | Gambler Djinn       | `taunt 2`               | You should see your faces. Priceless.                             | Callum    |
| `djinn-taunt-3.mp3`               | Gambler Djinn       | `taunt 3`               | I would fold, if I were you.                                      | Callum    |
| `cube-engulf.mp3`                 | Glutton Cube        | `Engulf`                | Come in. There is room.                                           | Daniel    |
| `cube-stuck-1.mp3`                | Glutton Cube        | `cube:stuck 1`          | Mine now.                                                         | Daniel    |
| `cube-stuck-2.mp3`                | Glutton Cube        | `cube:stuck 2`          | Mmm. Crunchy.                                                     | Daniel    |
| `cube-shaken.mp3`                 | Glutton Cube        | `cube:shaken`           | Bleugh! Take them. Take them!                                     | Daniel    |
| `cube-dissolved.mp3`              | Glutton Cube        | `cube:dissolved`        | All gone. Delicious.                                              | Daniel    |
| `cube-freed.mp3`                  | Glutton Cube        | `cube:freed`            | No! I was not finished.                                           | Daniel    |
| `cube-enraged.mp3`                | Glutton Cube        | `enraged`               | So... hungry. Give me everything!                                 | Daniel    |
| `cube-defeated.mp3`               | Glutton Cube        | `defeated`              | I only... wanted... a snack.                                      | Daniel    |
| `cube-heroes-fallen.mp3`          | Glutton Cube        | `heroesFallen`          | Lunch is served.                                                  | Daniel    |
| `cube-taunt-1.mp3`                | Glutton Cube        | `taunt 1`               | You look tasty.                                                   | Daniel    |
| `cube-taunt-2.mp3`                | Glutton Cube        | `taunt 2`               | Closer. Come closer.                                              | Daniel    |
| `cube-taunt-3.mp3`                | Glutton Cube        | `taunt 3`               | I can wait. I always wait.                                        | Daniel    |
| `golem-meltdown.mp3`              | Training Golem      | `stand:meltdown`        | Core breach. Training... is over. Stand clear.                    | Adam      |
| `djinn-last-roll.mp3`             | Gambler Djinn       | `stand:lastRoll`        | Not so fast! One last roll. Double or nothing!                    | Callum    |
| `djinn-returned.mp3`              | Gambler Djinn       | `stand:returned`        | Ha! The house always wins. Shall we go again?                     | Callum    |
| `cthulhu-veil.mp3`                | Cthulhu             | `veil`                  | Your eyes fail you. You cannot measure what I am.                 | Brian     |
| `wyvern-mothers-cry.mp3`          | Ash Wyvern          | `The Mother's Cry`      | To me, my little ones! Feast on them!                             | Harry     |
| `cube-split.mp3`                  | Glutton Cube        | `stand:split`           | Two mouths. Twice as hungry.                                      | Daniel    |
| `succubus-true-form.mp3`          | Succubus, true form | `True Form`             | Enough. You wanted to see me? Then look.                          | Charlotte |
| `succubus-true-taunt-1.mp3`       | Succubus, true form | `taunt 1`               | No more kisses. Only claws.                                       | Charlotte |
| `succubus-true-taunt-2.mp3`       | Succubus, true form | `taunt 2`               | I will drink what is left of you.                                 | Charlotte |
| `succubus-true-taunt-3.mp3`       | Succubus, true form | `taunt 3`               | Beg. It will not help, but beg.                                   | Charlotte |
| `succubus-true-defeated.mp3`      | Succubus, true form | `defeated`              | This... is not... how it ends.                                    | Charlotte |
| `succubus-true-heroes-fallen.mp3` | Succubus, true form | `heroesFallen`          | Now you are mine. All of you.                                     | Charlotte |
| `golem-stone-recoil.mp3`          | Training Golem      | `Stone Recoil`          | Stone does not bend. Your arms do.                                | Adam      |
| `wyvern-dive-at-archer.mp3`       | Ash Wyvern          | `Dive at the Archer`    | You shoot at me? Then burn!                                       | Harry     |
| `starnose-fresh-blood.mp3`        | Old Starnose        | `Smells Fresh Blood`    | Sniff. Fresh blood. Over there.                                   | Bill      |
| `succubus-spurned.mp3`            | Succubus            | `Spurned`               | Playing hard to get? I will make you pay for that.                | Lily      |
| `djinn-no-card-counting.mp3`      | Gambler Djinn       | `No Card Counting!`     | No card counting in my house!                                     | Callum    |
| `cube-shiny.mp3`                  | Glutton Cube        | `Shiny!`                | Ooh. Shiny. Mine.                                                 | Daniel    |
| `succubus-true-spurned.mp3`       | Succubus, true form | `Spurned`               | Hide behind your shield. I will tear it away.                     | Charlotte |
