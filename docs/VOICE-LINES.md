# Narrator voice lines (ElevenLabs)

Short spoken lines from a narrator for the big moments of a fight: a boss's special ability, the
enrage, the end of the fight and the arena events. They are our own lines for our own bosses.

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

It uses the key in `.env` (written by `npx -y @elevenlabs/cli@latest onboard init`), the premade
voice George (`JBFqnCBsd6RMkjVDRZzb`, a warm narrator) and model `eleven_v4`. Files go to
`asset-packs/default/voice/`. Each one is listed in `asset-packs/default/manifest.json` under
`voice` (every boss) or `bosses.<id>.voice` (that boss only), by its line name.

## How the app picks a line

At most one line per command, the most important first (see `packages/app/src/sound/voice.ts`):

1. `defeated` or `heroesFallen`: the fight is over.
2. `enraged`: the boss enrages.
3. The boss's ability, by its name in the boss file, e.g. `Dig Down`.
4. `arena:<event>`: this round's arena event, e.g. `arena:Fog` (extra rule).

A boss's own line wins over the general one with the same name.

## Lines

| File                        | Boss           | Line                    | Text                                                           |
| --------------------------- | -------------- | ----------------------- | -------------------------------------------------------------- |
| `defeated.mp3`              | every boss     | `defeated`              | The beast falls! Victory belongs to the heroes.                |
| `heroes-fallen.mp3`         | every boss     | `heroesFallen`          | The heroes have fallen. The boss stands alone.                 |
| `enraged.mp3`               | every boss     | `enraged`               | It is enraged! Every blow it strikes is harder now.            |
| `arena-fog.mp3`             | every boss     | `arena:Fog`             | Fog rolls over the arena. Arrows fly blind.                    |
| `arena-tailwind.mp3`        | every boss     | `arena:Tailwind`        | A tailwind rises. Let your arrows fly!                         |
| `arena-slippery.mp3`        | every boss     | `arena:Slippery Ground` | The ground turns slick. Watch your footing.                    |
| `arena-mana-surge.mp3`      | every boss     | `arena:Mana Surge`      | Magic surges through the air.                                  |
| `arena-falling-rocks.mp3`   | every boss     | `arena:Falling Rocks`   | Rocks fall from above! Everyone takes a knock.                 |
| `arena-calm.mp3`            | every boss     | `arena:Calm`            | A moment of calm.                                              |
| `starnose-dig-down.mp3`     | Old Starnose   | `Dig Down`              | Old Starnose digs into the earth. Arrows cannot find it now.   |
| `starnose-erupt.mp3`        | Old Starnose   | `Erupt`                 | The ground bursts open beneath its prey!                       |
| `starnose-choking-dust.mp3` | Old Starnose   | `Choking Dust`          | Dust fills the air. Keep your heads!                           |
| `starnose-cornered.mp3`     | Old Starnose   | `Cornered`              | Cornered and furious, Old Starnose fights for its life!        |
| `starnose-defeated.mp3`     | Old Starnose   | `defeated`              | Old Starnose sinks into the soil, and stays there. Victory!    |
| `wyvern-inferno.mp3`        | Ash Wyvern     | `Inferno`               | The wyvern draws breath. An inferno is coming. Strike it, now! |
| `wyvern-broken-wings.mp3`   | Ash Wyvern     | `Broken Wings`          | Its wings are torn! The wyvern is grounded, and furious.       |
| `cthulhu-into-the-deep.mp3` | Cthulhu        | `Into the Deep`         | Cthulhu sinks beneath the black waves. Beware the tentacles.   |
| `golem-cracked-core.mp3`    | Training Golem | `Cracked Core`          | The golem's core cracks, and its shields harden.               |
