# Sound effect prompts (ElevenLabs)

Prompts for the app's own sound effects, generated in ElevenLabs Sound Effects. They are our own
sounds for our own boss (Training Golem). They describe the game's events, not the original app's
sounds.

The sounds are made once and saved as files; the game only plays the files. It never calls
ElevenLabs and never holds the API key.

## Generate them with the script (recommended)

The tables below are what the script reads: edit a prompt here, then generate that sound again.

```
npm run sounds -- --dry-run                 # list what would be made, spends nothing
npm run sounds -- hit-melee shield-break    # make only these
npm run sounds                              # make every sound that has no file yet
npm run sounds -- --force hit-melee         # make one again, replacing its file
```

It uses the key in `.env` (written by `npx -y @elevenlabs/cli@latest onboard init`), model
`eleven_text_to_sound_v3`, prompt influence 0.55, and appends the shared style line below (not to a prompt that already says
"no music": that one brings its own style). Files go
to `asset-packs/default/sounds/`. Durations must be 0.5–30 s.

## Or generate them on the website

- **Turn off sharing.** Under the prompt box, "Generations may be shared to Explore page ...":
  click **Disable**.
- **Set the duration by hand** (the `Auto` button). Short sounds use fewer credits, and the free
  plan has few. Check the cost it shows before you press generate.
- **Prompt influence 50–60 %** (the `30%` button). Higher keeps it closer to the text.
- **Looping** only for the ambience sound.
- The free plan is for personal, non-commercial use. That fits a hobby project, but check the
  terms before you share the app.
- Save the files as `asset-packs/default/sounds/<name>.mp3`, using the names below. M6 will load
  them from there, so a sound can later be swapped without touching code.

## Shared style

Paste this at the end of each prompt so the sounds belong together:

> Dark fantasy board game, tactile and punchy, dry studio sound, no music, no voice.

## Try these first (free test)

These five cover the most common moments in a fight.

| File               | Duration | Prompt                                                                                                                 |
| ------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| `hit-melee.mp3`    | 0.6 s    | A heavy sword strike cracking into solid stone, sharp impact with a few small rock chips scattering.                   |
| `shield-break.mp3` | 1.2 s    | A glowing magic stone shield cracking and then shattering into crystal shards, bright glassy burst that fades fast.    |
| `golem-hurt.mp3`   | 1.0 s    | A huge stone golem grunting in pain, deep grinding rock rumble with gravel trickling down.                             |
| `card-scan.mp3`    | 0.5 s    | A short soft magical chime confirming a card was read, warm and wooden, like a rune lighting up.                       |
| `victory.mp3`      | 3.0 s    | A giant stone golem collapsing into rubble, a long rockslide crumble ending in settling dust, then a short warm swell. |

## The rest of the set

| File                 | Duration      | Prompt                                                                                                                        |
| -------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `hit-ranged.mp3`     | 0.6 s         | An arrow whooshing past and thudding hard into stone, quick and dry.                                                          |
| `hit-magic.mp3`      | 0.8 s         | A crackling arcane bolt bursting against rock, fizzing violet energy with a low thump.                                        |
| `shield-hit.mp3`     | 0.5 s         | A heavy blow stopped dead by a thick magic barrier, a low muffled thump with a short deep hum, no ringing, no chime, no bell. |
| `poison-tick.mp3`    | 0.8 s         | A thick bubbling acid hiss sizzling on stone.                                                                                 |
| `boss-attack.mp3`    | 1.0 s         | A massive stone fist slamming onto a wooden table, deep boom with a short rumble.                                             |
| `enrage.mp3`         | 2.5 s         | A stone golem roaring in fury, rocks grinding and cracking as glowing embers flare up inside it.                              |
| `round-start.mp3`    | 1.5 s         | A single low war drum hit followed by a soft rising metallic shimmer.                                                         |
| `turn-change.mp3`    | 0.5 s         | A small wooden token sliding and clicking onto a board.                                                                       |
| `ui-click.mp3`       | 0.5 s         | A crisp, quiet wooden click, like a game piece tapped on a table.                                                             |
| `defeat.mp3`         | 2.5 s         | A low ominous horn fading out over a heavy stone door slamming shut.                                                          |
| `forge-ambience.mp3` | 20 s, looping | Quiet background of a stone training yard at night: distant crackling fire, faint wind, an occasional far-off clank of metal. |

## Cthulhu (second boss)

Sea and horror sounds for the second boss, made with the same command, e.g.
`npm run sounds -- tentacle-lash eldritch-whisper`.

| File                   | Duration      | Prompt                                                                                                   |
| ---------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| `tentacle-lash.mp3`    | 0.8 s         | A huge wet tentacle whipping through the air and slapping onto stone, heavy and slimy.                   |
| `cthulhu-hurt.mp3`     | 1.2 s         | A vast sea creature groaning in pain, deep gurgling bellow with water splashing.                         |
| `eldritch-whisper.mp3` | 2.0 s         | Unintelligible layered whispers swelling and fading, eerie and close, with a faint low drone underneath. |
| `tentacle-regrow.mp3`  | 1.0 s         | Wet, squelching flesh stretching and knitting back together, short and gross.                            |
| `cthulhu-rise.mp3`     | 3.0 s         | A colossal creature rising out of the sea, roaring water, a huge deep otherworldly roar.                 |
| `cthulhu-defeat.mp3`   | 3.0 s         | A giant creature collapsing into the sea, a long fading groan, a heavy splash, then quiet waves.         |
| `abyss-ambience.mp3`   | 20 s, looping | Night sea around a drowned stone city: slow heavy waves, distant deep rumbles, faint wind, no voices.    |

## Ash Wyvern (third boss, flies)

Cues `bossTakeOff` and `bossLand` play whenever a flying boss takes off or lands.

| File                | Duration      | Prompt                                                                                                  |
| ------------------- | ------------- | ------------------------------------------------------------------------------------------------------- |
| `wing-takeoff.mp3`  | 1.5 s         | Huge leathery wings beating hard as a large creature lifts off, strong gusts of wind and swirling ash.  |
| `wyvern-land.mp3`   | 1.2 s         | A heavy winged beast slamming down onto rock, deep thud, claws scraping stone, a puff of dust.          |
| `wyvern-hurt.mp3`   | 1.0 s         | A wyvern shrieking in pain, a raspy reptilian screech with a crackle of embers.                         |
| `fire-breath.mp3`   | 1.2 s         | A short roaring gout of flame, a whoosh of fire with crackling sparks.                                  |
| `wyvern-roar.mp3`   | 2.5 s         | A furious wyvern roaring, deep and raspy, wings snapping open, embers crackling.                        |
| `wyvern-defeat.mp3` | 3.0 s         | A great winged beast crashing to the ground, a long dying screech fading out, ash settling.             |
| `crag-ambience.mp3` | 20 s, looping | High rocky crag at dusk: strong gusting wind, distant smouldering crackle, a far-off cry of a big bird. |

## Cthulhu dives (our rule)

Cues `bossDive`, `bossSurface`, `guardCut` and `heroGrabbed`. Cthulhu sinks under water, his
tentacles take the melee and ranged hits, and the ones still standing grab heroes.

| File                  | Duration | Prompt                                                                                                         |
| --------------------- | -------- | -------------------------------------------------------------------------------------------------------------- |
| `cthulhu-dive.mp3`    | 2.0 s    | A colossal creature sinking into a dark sea, a deep heavy splash, water rushing and bubbling as it goes under. |
| `cthulhu-surface.mp3` | 2.0 s    | A colossal sea creature bursting up from deep water, a huge rising wave, water cascading off it, a low rumble. |
| `tentacle-cut.mp3`    | 1.0 s    | A thick wet rubbery tentacle sliced through, a slimy squelch, then a splash as it drops into water.            |
| `tentacle-grab.mp3`   | 1.0 s    | A slimy tentacle whipping out of water and coiling tight around someone, a wet slap and a creaking squeeze.    |

## More mechanics (our rules)

Cues for the new tricks and table rules, the same for every boss: `combo`, `arenaEvent`,
`weakSpot` (the Training Golem's Glowing Rune), and `chargeStart`, `chargeBroken`, `chargeUnleash`
(a charged attack such as the Ash Wyvern's Inferno).

| File                 | Duration | Prompt                                                                                                     |
| -------------------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| `combo.mp3`          | 0.8 s    | Two weapon strikes landing in quick succession, then a bright rising metallic ring, a satisfying team hit. |
| `arena-event.mp3`    | 1.5 s    | A deep gong struck once, then a low gust of wind sweeping across an open arena.                            |
| `weak-spot.mp3`      | 1.0 s    | A carved rune flaring to life, a bright crystalline ping and a soft rising magical hum.                    |
| `charge-start.mp3`   | 2.0 s    | A huge beast inhaling deeply, a rising roar of gathering fire and heat, tension building.                  |
| `charge-broken.mp3`  | 1.2 s    | A gathering fire sputtering out and choking, a puff of smoke and a coughing hiss.                          |
| `charge-unleash.mp3` | 2.0 s    | A massive torrent of fire blasting out, a roaring whoosh of flame engulfing everything around.             |

## Old Starnose (fourth boss, burrows)

A colossal star-nosed mole. Cues `bossBurrow` and `bossEmerge` play when it digs down and breaks
out; its tunnel ticks use `guardCut` and `heroGrabbed`.

| File                  | Duration      | Prompt                                                                                                         |
| --------------------- | ------------- | -------------------------------------------------------------------------------------------------------------- |
| `mole-burrow.mp3`     | 1.5 s         | A giant creature digging furiously into soft earth, dirt spraying and clods thudding as it sinks underground.  |
| `mole-emerge.mp3`     | 1.5 s         | The ground bursting open as a huge beast erupts from below, soil exploding outward, rocks tumbling.            |
| `mole-hurt.mp3`       | 1.0 s         | A giant mole squealing in pain, a shrill snuffling squeak over a deep grunt.                                   |
| `claw-rake.mp3`       | 0.8 s         | Huge digging claws raking through dirt and scraping across a wooden shield, harsh and fast.                    |
| `mole-enrage.mp3`     | 2.5 s         | A colossal mole shrieking in fury, frantic snuffling, digging claws tearing up the ground.                     |
| `mole-defeat.mp3`     | 3.0 s         | A giant burrowing beast collapsing onto soft earth with a long fading wheeze, dirt settling over it.           |
| `tick-squash.mp3`     | 0.6 s         | A large beetle-like tick crushed under a boot, a crunchy wet squish.                                           |
| `tick-grab.mp3`       | 0.8 s         | Many small hard legs scuttling fast and clamping onto someone, clicking and a tight pinch.                     |
| `meadow-ambience.mp3` | 20 s, looping | A quiet meadow at dusk full of tunnels: crickets, soft wind in tall grass, now and then muffled digging below. |

## Succubus (fifth boss, charms)

Our own boss: she blows a kiss at the hero who hurt her most, and that hero's next hit heals her.
Her spoken lines are in docs/VOICE-LINES.md; these are her sounds. The manifest names them under
`bosses.succubus.sounds` (kiss and charmedHit are new cues).

| File                  | Duration      | Prompt                                                                                                    |
| --------------------- | ------------- | --------------------------------------------------------------------------------------------------------- |
| `succubus-kiss.mp3`   | 1.0 s         | A playful blown kiss, a soft lip smack followed by a shimmering magical chime that floats away.           |
| `succubus-giggle.mp3` | 1.5 s         | A woman's light teasing giggle with a sparkling magical shimmer, as a wound closes and heals.             |
| `wings-flutter.mp3`   | 1.2 s         | Large leathery bat wings beating quickly as someone lifts off the ground, a soft whoosh of air.           |
| `wings-land.mp3`      | 1.0 s         | Leathery wings folding as someone lands lightly on stone, a swish of fabric and a soft tap of heels.      |
| `succubus-hurt.mp3`   | 0.8 s         | A woman's short offended gasp of pain, sharp and indignant.                                               |
| `whip-crack.mp3`      | 0.8 s         | A thorned leather whip cracking through the air and lashing a wooden shield, sharp and fast.              |
| `succubus-enrage.mp3` | 2.5 s         | A demonic woman's furious hiss rising into an echoing shriek, wings snapping open, a low infernal rumble. |
| `succubus-defeat.mp3` | 3.0 s         | A long fading sigh dissolving into drifting sparkles and soft rose petals falling, then silence.          |
| `rose-ambience.mp3`   | 20 s, looping | A moonlit rose garden at midnight: crickets, a gentle breeze in leaves, a slow distant music box melody.  |

## Gambler Djinn (sixth boss, offers his dice)

Our own boss: every round he offers his dice, and the heroes roll as often as they dare. His
spoken lines are in docs/VOICE-LINES.md; these are his sounds. The manifest names them under
`bosses.gambler-djinn.sounds` (diceRoll, diceGood, diceBust and diceCashIn are his own cues).

| File                  | Duration      | Prompt                                                                                                                                                           |
| --------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dice-roll.mp3`       | 0.9 s         | A single heavy bone die thrown onto a wooden table: it clatters, tumbles and bounces three times, then comes to rest. Isolated sound effect, no music, no voice. |
| `dice-good.mp3`       | 0.6 s         | Two gold coins dropped onto a small pile of coins, a bright, pleasant clink. Isolated sound effect, no music, no voice.                                          |
| `dice-cash-in.mp3`    | 1.5 s         | A shower of gold coins pouring onto a wooden table with a bright triumphant casino bell.                                                                         |
| `dice-bust.mp3`       | 1.2 s         | A comic deflating whoosh as a puff of smoke fizzles out, then one coin spinning to a stop on a table.                                                            |
| `djinn-hurt.mp3`      | 0.8 s         | A deep-voiced man's short surprised grunt of pain with a soft puff of smoke.                                                                                     |
| `djinn-scimitar.mp3`  | 0.8 s         | A heavy curved sword slicing through the air with a ringing metallic swish and striking a wooden shield.                                                         |
| `djinn-enrage.mp3`    | 2.5 s         | A djinn bellowing in fury as a whirlwind of sand rises around him, flames crackling, a deep echoing roar.                                                        |
| `djinn-defeat.mp3`    | 3.0 s         | A long groan as a djinn is sucked back into a brass lamp, a whirling whoosh that ends in a metallic clink, then silence.                                         |
| `bazaar-ambience.mp3` | 20 s, looping | A lamp-lit gambling den in a desert palace at night: dice rattling far off, coins clinking, a low murmur of a crowd without words, a small fountain.             |

## Boss surprises (one late twist per boss)

Our own rule: each boss has one surprise late in the fight (see
docs/superpowers/specs/2026-12-04-boss-surprises-design.md). The Training Golem's core counts
down at 0 life (`meltdownStart`, `coreTick`, `coreExplode`, `coreDefused`), the Gambler Djinn
stakes his life on one die (`lastRoll`, `bossReturned`; the die is `dice-roll.mp3`), and
Cthulhu's numbers become unreadable (`veil`). The Ash Wyvern calls her hatchlings
(`broodCalled`, `broodBite`, `broodDefeated`) and the Glutton Cube bursts into two small cubes
at 0 life (`bossSplit`, `halfDestroyed`). Old Starnose's meadow caves in (`caveIn`) and the
Succubus shows her true form (`unmask`). Each is named under its boss's `sounds` in the
manifest.

After the cave-in and the unmasking the place and the boss are different, so the manifest
names other files for them under `bosses.<id>.forms.tunnels` and `bosses.<id>.forms.trueForm`:
a tunnel ambience and music for Old Starnose, and music and three attack cards for the
Succubus's true form (Rending Claws, Soul Drain and Hellfire Kiss; her Wing Buffet reuses
`wyvern-wing-buffet.mp3`).

| File                         | Duration      | Prompt                                                                                                                                                                                         |
| ---------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `golem-core-alarm.mp3`       | 2.0 s         | A stone golem's chest cracking open with a grinding crunch, then a rising magical whine and a harsh warning hum. Isolated sound effect, no music, no voice.                                    |
| `golem-core-tick.mp3`        | 1.2 s         | A glowing magical core pulsing faster: three rising hums, each ending in a sharp electric crackle. Isolated sound effect, no music, no voice.                                                  |
| `golem-core-explode.mp3`     | 2.5 s         | A huge magical explosion of stone and fire: a deep boom, then rubble and gravel raining down. Isolated sound effect, no music, no voice.                                                       |
| `golem-core-defused.mp3`     | 1.5 s         | A humming magical core powering down, its pitch falling to silence, then one small puff of steam. Isolated sound effect, no music, no voice.                                                   |
| `djinn-last-roll.mp3`        | 2.0 s         | A tense roll on a hand drum with a shimmering magical swell, building and ending held, unresolved. Isolated sound effect, no music, no voice.                                                  |
| `djinn-return.mp3`           | 1.8 s         | A burst of magical smoke and a whoosh of sand as a genie reappears, with bright chiming coins. Isolated sound effect, no music, no voice.                                                      |
| `cthulhu-veil.mp3`           | 2.5 s         | Reality warping: a deep underwater groan swelling into overlapping reversed whispers, then sudden muffled silence. Isolated sound effect, no music, no voice.                                  |
| `wyvern-hatchlings.mp3`      | 2.2 s         | A dragon's long piercing call echoing over rock, answered by several small shrill reptile chirps and a flutter of little leathery wings. Isolated sound effect, no music, no voice.            |
| `hatchling-bite.mp3`         | 0.8 s         | A small reptile's quick shrill squeak and a sharp snapping bite. Isolated sound effect, no music, no voice.                                                                                    |
| `wyvern-brood-lost.mp3`      | 2.0 s         | A last small reptile squeal cut short, then a huge dragon's furious, grieving roar. Isolated sound effect, no music, no voice.                                                                 |
| `cube-split.mp3`             | 1.8 s         | A big block of jelly tearing itself wetly in two: a long stretching squelch, a rubbery snap, then two smaller wobbling plops. Isolated sound effect, no music, no voice.                       |
| `starnose-cave-in.mp3`       | 3.0 s         | A meadow collapsing into tunnels below: a deep crack, a long roar of falling earth and stones, then loose soil trickling down in an echoing cavern. Isolated sound effect, no music, no voice. |
| `tunnels-ambience.mp3`       | 20 s, looping | Deep inside earthen tunnels: a low hollow draught, soil trickling now and then, slow water drips with a short echo, distant scratching of claws, no voices.                                    |
| `succubus-unmask.mp3`        | 2.5 s         | A demon dropping her disguise: a sharp tearing of cloth, huge leathery wings snapping open, a rising roar of flames. Isolated sound effect, no music, no voice.                                |
| `succubus-rending-claws.mp3` | 1.0 s         | Long demon claws slashing twice through leather and mail, fast and vicious. Isolated sound effect, no music, no voice.                                                                         |
| `succubus-soul-drain.mp3`    | 1.6 s         | A dark magical draining: a long hollow inward rush of air with a ghostly shimmer, ending in a satisfied low hum. Isolated sound effect, no music, no voice.                                    |
| `succubus-hellfire-kiss.mp3` | 1.4 s         | A soft kiss that bursts into a roaring gout of fire, then crackling embers. Isolated sound effect, no music, no voice.                                                                         |
| `cube-half-pop.mp3`          | 1.2 s         | A small blob of jelly bursting with a wet pop and a spatter of slime on stone. Isolated sound effect, no music, no voice.                                                                      |

## Glutton Cube (seventh boss, swallows melee cards)

Our own boss: a block of jelly. Melee cards may stay inside it, enough damage in a round shakes
them loose, cards left too long dissolve, and now and then it swallows a hero. Its spoken lines
are in docs/VOICE-LINES.md; these are its sounds. The manifest names them under
`bosses.glutton-cube.sounds` (cardStuck, cardSlipped, cubeShaken, cardDissolved, heroEngulfed,
heroFreed and acidBurn are its own cues; the die is the Djinn's `dice-roll.mp3`).

| File                   | Duration      | Prompt                                                                                                                                                                 |
| ---------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `card-stuck.mp3`       | 1.0 s         | A sword sucked into thick jelly with a wet, sticky schlorp and a muffled gulp. Isolated sound effect, no music, no voice.                                              |
| `card-slipped.mp3`     | 0.7 s         | A blade pulled free of thick jelly with a short wet pop. Isolated sound effect, no music, no voice.                                                                    |
| `cube-shaken.mp3`      | 1.8 s         | A huge block of jelly wobbling violently, then spitting out metal weapons that clatter onto a stone floor. Isolated sound effect, no music, no voice.                  |
| `card-dissolved.mp3`   | 1.5 s         | Acid hissing and fizzing as a metal blade dissolves and bubbles away to nothing. Isolated sound effect, no music, no voice.                                            |
| `hero-engulfed.mp3`    | 1.5 s         | A huge wet gulp as a person in armour is swallowed by a giant blob of jelly, ending in a muffled underwater thud. Isolated sound effect, no music, no voice.           |
| `hero-freed.mp3`       | 1.2 s         | A person in armour pulled out of thick jelly with a big wet pop, then a splatter on stone. Isolated sound effect, no music, no voice.                                  |
| `acid-burn.mp3`        | 0.9 s         | Acid sizzling on metal armour, a short sharp hiss. Isolated sound effect, no music, no voice.                                                                          |
| `cube-hurt.mp3`        | 0.8 s         | A big block of jelly struck by a weapon: a deep wobbling boing with a wet squelch. Isolated sound effect, no music, no voice.                                          |
| `cube-slam.mp3`        | 0.9 s         | A giant mass of jelly slamming down on a stone floor, a heavy wet slap. Isolated sound effect, no music, no voice.                                                     |
| `cube-enrage.mp3`      | 2.5 s         | A giant block of jelly swelling and bubbling furiously, a deep gurgling roar with boiling acid. Isolated sound effect, no music, no voice.                             |
| `cube-defeat.mp3`      | 3.0 s         | A giant jelly cube collapsing into a puddle: a long wet splatter, weapons clattering on stone, a few last bubbles, silence. Isolated sound effect, no music, no voice. |
| `dungeon-ambience.mp3` | 20 s, looping | A damp dungeon corridor: slow water drips with a long echo, a faint wet squelching and bubbling somewhere close, no voices.                                            |

## Boss reactions (one per boss)

Cue `reaction`: the boss answers a card a hero just played (see
`docs/superpowers/specs/2026-12-05-boss-reactions-design.md`). Each is named under its boss's
`sounds` in the manifest. A boss without one plays its `bossAbility` sound.

| File                         | Length | Prompt                                                                                                                                                                |
| ---------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `golem-stone-recoil.mp3`     | 1.0 s  | A steel weapon bouncing hard off solid stone: a sharp ringing clang that judders and buzzes, then a short grinding scrape. Isolated sound effect, no music, no voice. |
| `wyvern-dive-at-archer.mp3`  | 1.6 s  | A huge dragon folding its wings and diving fast: a rising rush of wind, then a burst of flame whooshing past. Isolated sound effect, no music, no voice.              |
| `starnose-fresh-blood.mp3`   | 1.4 s  | A huge burrowing beast sniffing the air in short greedy snorts, then a low hungry rumble. Isolated sound effect, no music, no voice.                                  |
| `succubus-spurned.mp3`       | 1.2 s  | A sharp offended gasp turned into a dark magical sting: a quick rising shimmer that snaps shut with a whip crack. Isolated sound effect, no music, no voice.          |
| `djinn-no-card-counting.mp3` | 1.4 s  | A heavy fist slamming a wooden gambling table, coins and dice jumping and rattling, then a deep magical hum swelling. Isolated sound effect, no music, no voice.      |
| `cube-shiny.mp3`             | 1.2 s  | A big block of jelly lunging forward with a wet slurp and closing around a small metal object with a sticky gulp. Isolated sound effect, no music, no voice.          |

## Attack cards (one sound per boss attack card)

Each boss attack card has its own sound, played once per hero it hits, one after another. The
manifest names them under `bosses.<id>.attacks` by card name; a card without one uses the boss's
`bossAttack` sound. Five cards reuse a sound from above: Stone Fist (`boss-attack.mp3`), Tentacle
Lash (`tentacle-lash.mp3`), Fire Breath (`fire-breath.mp3`), Raking Claws (`claw-rake.mp3`) and
Thorned Whip (`whip-crack.mp3`).

| File                            | Duration | Prompt                                                                                                                                                                    |
| ------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `golem-boulder-toss.mp3`        | 1.2 s    | A heavy boulder heaved through the air with a low whoosh, then a deep crashing thud onto a wooden shield.                                                                 |
| `golem-mud-spit.mp3`            | 0.8 s    | A thick wet glob of mud spat out with a gurgle, then a sloppy splat against armour.                                                                                       |
| `cthulhu-crushing-coils.mp3`    | 1.5 s    | Huge slimy coils wrapping tight around someone, wet rubbery squeezing and creaking leather armour.                                                                        |
| `cthulhu-whispers.mp3`          | 2.0 s    | Many eerie overlapping whispers rising from deep water, unintelligible and unsettling, with a low droning hum.                                                            |
| `cthulhu-brine-torrent.mp3`     | 1.5 s    | A powerful blast of seawater gushing out and drenching someone, a roaring splash and dripping.                                                                            |
| `cthulhu-gaze.mp3`              | 2.0 s    | A deep ominous pulsing hum swelling up, an otherworldly glowing resonance, a heartbeat thud underneath.                                                                   |
| `wyvern-talon-rake.mp3`         | 0.8 s    | Huge sharp talons raking across a metal shield, a harsh scraping screech and a heavy swipe.                                                                               |
| `wyvern-tail-lash.mp3`          | 0.8 s    | A thick scaly tail whipping through the air with a low whoosh and slamming into a wooden shield.                                                                          |
| `wyvern-wing-buffet.mp3`        | 1.2 s    | Great leathery wings beating down hard, a powerful gust of wind, ash and dust swirling.                                                                                   |
| `wyvern-diving-strike.mp3`      | 1.5 s    | A large winged beast diving from high above with a rising whistling rush of air, then a huge crashing impact.                                                             |
| `mole-tunnel-collapse.mp3`      | 1.5 s    | The ground caving in under someone, rumbling earth, cracking roots and dirt pouring down.                                                                                 |
| `mole-snout-lash.mp3`           | 0.8 s    | A fleshy snout whipping out with a wet snuffling snort and a soft slap.                                                                                                   |
| `mole-burrowing-charge.mp3`     | 1.5 s    | A giant creature tearing through soil underground at speed, a rising rumble, then bursting up with a heavy thud.                                                          |
| `mole-shrill-squeal.mp3`        | 1.0 s    | A giant mole letting out a piercing shrill squeal, ear-splitting and frantic.                                                                                             |
| `succubus-tail-flick.mp3`       | 0.6 s    | A thin whip-like tail flicking fast through the air, a sharp swish and a light snap.                                                                                      |
| `succubus-velvet-slap.mp3`      | 0.6 s    | A sharp open-handed slap on a cheek, crisp and stinging, with a soft rustle of velvet.                                                                                    |
| `succubus-sweet-nothings.mp3`   | 1.5 s    | A woman's soft breathy whisper with no clear words, close to the ear, and a faint dreamy magical shimmer.                                                                 |
| `succubus-lingering-kiss.mp3`   | 1.2 s    | A slow kiss sound followed by a dark magical shimmer that fades into a low ominous hum.                                                                                   |
| `succubus-heartbreaker.mp3`     | 1.2 s    | A heavy magical blow, a deep thud and a sharp crack like glass breaking, ringing out.                                                                                     |
| `djinn-coin-toss.mp3`           | 0.8 s    | A heavy gold coin flicked into the air with a bright metallic ping, spinning, then striking a helmet with a clang.                                                        |
| `djinn-sandstorm.mp3`           | 1.5 s    | A sudden blast of wind hurling sand, a harsh hissing gust that scours wood and metal.                                                                                     |
| `djinn-snake-eyes.mp3`          | 1.0 s    | Two dice rattling in a cup and thrown on a table, landing with two sharp knocks, followed by a snake's hiss.                                                              |
| `djinn-cursed-coin.mp3`         | 1.2 s    | A coin spinning on a table that slows into a dark, low magical hum and a cold whisper of wind.                                                                            |
| `djinn-all-in.mp3`              | 1.5 s    | A huge pile of coins and chips shoved across a table and crashing down in a heavy avalanche with a deep thud.                                                             |
| `cube-slow-squeeze.mp3`         | 1.3 s    | Thick jelly slowly squeezing around creaking metal armour, a long wet stretch and a groan of bending steel. Isolated sound effect, no music, no voice.                    |
| `cube-acid-splash.mp3`          | 0.9 s    | A splash of thick acid thrown onto stone and metal, splat then a fierce sizzle. Isolated sound effect, no music, no voice.                                                |
| `cube-sticky-grip.mp3`          | 1.0 s    | A sticky tendril of slime slapping onto a leather boot and stretching with a gluey squelch. Isolated sound effect, no music, no voice.                                    |
| `cube-sour-burp.mp3`            | 1.0 s    | A giant blob letting out a deep, wet, bubbling burp. Isolated sound effect, no music, no voice.                                                                           |
| `cube-acid-bath.mp3`            | 1.6 s    | A wave of acid crashing over a stone floor, a heavy slosh followed by loud hissing and bubbling. Isolated sound effect, no music, no voice.                               |
| `golem-rune-blast.mp3`          | 1.4 s    | A glowing stone rune flaring up with a deep magical hum, then a heavy burst of force that cracks rock and scatters gravel. Isolated sound effect, no music, no voice.     |
| `wyvern-searing-ash.mp3`        | 1.4 s    | A cloud of hot ash and embers raining down, crackling and hissing as it lands on metal armour, with a low roar of heat. Isolated sound effect, no music, no voice.        |
| `cthulhu-song-of-the-stars.mp3` | 1.8 s    | An eerie, wordless alien hum rising from deep underwater, warbling and ringing like glass, ending in a heavy pressure thud. Isolated sound effect, no music, no voice.    |
| `starnose-frenzied-digging.mp3` | 1.4 s    | Huge claws digging frantically through earth and stone, a fast scrabbling flurry of dirt and pebbles ending in a heavy impact. Isolated sound effect, no music, no voice. |
| `cube-belly-flop.mp3`           | 1.5 s    | A giant wobbling blob of jelly dropping onto a stone floor with a huge wet slap, then a long squelching wobble. Isolated sound effect, no music, no voice.                |
| `djinn-ace-up-the-sleeve.mp3`   | 1.2 s    | A playing card flicked out of a silk sleeve with a crisp snap, then a sudden sharp magical sting and a bright metallic ring. Isolated sound effect, no music, no voice.   |
| `succubus-secret-admirer.mp3`   | 1.3 s    | A sealed love letter fluttering through the air with a soft papery whoosh, then a sudden sharp stinging snap like a slap. Isolated sound effect, no music, no voice.      |

## Hero hits by weapon and spell

A hero's hit sounds like the card that made it: a sword rings, a bow twangs, a fireball roars.
The app chooses by the everyday words in the card's name (`packages/app/src/sound/hitStyle.ts`),
so it also works for cards taught at the table; a name with none of the words keeps the plain
`hit-melee`, `hit-ranged` or `hit-magic`. Where a kind has two or three files, the app takes turns
between them, so the same card doesn't sound the same every time. The arcane kind also uses
`hit-magic.mp3`. Our own choice; the printed game has no sounds.

These prompts end with their own style ("no music, no voice"), so the script sends them without
the shared style line. The first set (2026-12-04) used that line and half-second lengths, and every
weapon came out as much the same dry thud. Each prompt now names what only that weapon or spell
does (the ring of a blade, the twang of a string, the hiss of steam) and runs for 1 to 1.7 s.

Thirteen of them came out much quieter than the rest (the blade peaked at -16 dB), so their volume
was raised afterwards with ffmpeg to a peak of about -2 dB. Do the same if you make one again:
`ffmpeg -i in.mp3 -af volumedetect -f null -` shows the peak, `-af "volume=<gain>dB"` raises it.

| Cue                                                 | Words in the card's name (examples) |
| --------------------------------------------------- | ----------------------------------- |
| `hitBlade`, `hitDagger`, `hitBlunt`, `hitBody`      | sword, dagger, club, shoulder       |
| `hitBow`, `hitCrossbow`, `hitThrown`, `hitStone`    | bow, crossbow, throwing, sling      |
| `hitBlast`, `hitBeast`                              | blaster, crows                      |
| `hitFire`, `hitLightning`, `hitShadow`, `hitSpirit` | fire, lightning, drain, spirit      |
| `hitArcane`                                         | any other magic card                |

| File                | Duration | Prompt                                                                                                                                                                  |
| ------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hit-blade.mp3`     | 1.0 s    | A long sword slicing the air and ringing: a bright, high metallic shing that keeps singing like a struck blade. No thud. Isolated sound effect, no music, no voice.     |
| `hit-blade-2.mp3`   | 1.3 s    | A huge two-handed sword clanging on plate armour: one deep, loud, bell-like clang with a long low metallic ring. Isolated sound effect, no music, no voice.             |
| `hit-dagger.mp3`    | 0.7 s    | Two very fast, light knife stabs in a row: thin, high-pitched flicks of steel, tiny and quick. Isolated sound effect, no music, no voice.                               |
| `hit-blunt.mp3`     | 1.0 s    | A massive wooden club hitting a hollow wooden barrel: one very deep, booming, dull wooden thump. No metal at all. Isolated sound effect, no music, no voice.            |
| `hit-blunt-2.mp3`   | 1.3 s    | An iron chain rattling loudly, then a spiked iron ball landing with a gritty crunch: mostly the rattling chain. Isolated sound effect, no music, no voice.              |
| `hit-body.mp3`      | 0.9 s    | A heavy body tackle: a thick, padded thump of leather and cloth, then loose armour plates clattering and jingling. Isolated sound effect, no music, no voice.           |
| `hit-bow.mp3`       | 1.1 s    | A bowstring let go with a loud, musical twang that keeps vibrating, and an arrow whistling away. Mostly the twang. Isolated sound effect, no music, no voice.           |
| `hit-bow-2.mp3`     | 1.5 s    | A volley of dozens of arrows hissing overhead like a rush of wind, then pattering down like hard rain on wood. Isolated sound effect, no music, no voice.               |
| `hit-crossbow.mp3`  | 1.1 s    | A wooden crossbow: a ratchet of gears clicking four times as it is cranked, then one loud, hard mechanical clack. Isolated sound effect, no music, no voice.            |
| `hit-thrown.mp3`    | 1.1 s    | An axe spinning through the air: a slow, rhythmic whup-whup-whup that comes closer, then a woody chop into a tree. Isolated sound effect, no music, no voice.           |
| `hit-stone.mp3`     | 1.0 s    | A pebble bouncing off rock: a sharp, high ping, then a whining ricochet that flies off and fades. Isolated sound effect, no music, no voice.                            |
| `hit-blast.mp3`     | 1.6 s    | A black-powder gun: a fuse fizzing for a moment, then a deep cannon boom with a long echo across a valley. Isolated sound effect, no music, no voice.                   |
| `hit-beast.mp3`     | 1.5 s    | A flock of crows attacking: harsh, loud cawing and many beating wings rushing past. Isolated sound effect, no music, no voice.                                          |
| `hit-fire.mp3`      | 1.6 s    | A big fireball: a long, roaring whoosh of flame like a blowtorch, then crackling embers. No impact. Isolated sound effect, no music, no voice.                          |
| `hit-fire-2.mp3`    | 1.0 s    | Red-hot iron plunged into water: a loud, sharp hiss of steam and sizzling. Isolated sound effect, no music, no voice.                                                   |
| `hit-lightning.mp3` | 1.4 s    | A lightning strike right overhead: a sharp electric zap, then a splitting crack of thunder that rolls away. Isolated sound effect, no music, no voice.                  |
| `hit-arcane-2.mp3`  | 1.3 s    | A spell of bright crystal chimes: sparkling glass bells running quickly up in pitch, high, twinkling and shimmering. Isolated sound effect, no music, no voice.         |
| `hit-arcane-3.mp3`  | 1.4 s    | A deep pulse of magic energy: a smooth, low humming vwoom that sweeps down in pitch like a wave passing through. No crackle. Isolated sound effect, no music, no voice. |
| `hit-spirit.mp3`    | 1.7 s    | A ghost passing through: an eerie, breathy wail of wind that rises and falls, hollow and far away, with one faint bell toll. Isolated sound effect, no music, no voice. |
| `hit-shadow.mp3`    | 1.4 s    | A dark spell that drains life: a backwards cymbal swelling up from nothing and cutting off dead, low and sinister. Isolated sound effect, no music, no voice.           |

## Background music (two tracks per boss)

Cues `music` and `musicEnraged`: a second loop that plays under the fight next to the place's
ambience. Each boss has a battle track, and a fiercer one that takes over the moment it is
enraged. The players set the music's volume, or turn it off, with the slider by the sound switch.

All music is fully instrumental: no choir, no singing, no voices of any kind. Every music
prompt says so, because the API's instrumental switch only keeps out lyrics, not wordless
voices.

A row whose duration says "music" is made by the ElevenLabs music API (`POST /v1/music`, model
`music_v2_5`, instrumental only; needs a paid plan) instead of the sound effects API, and its
prompt is sent as written, without the shared style line. One 64-second track costs about 800
credits (measured 2026-12-04: five tracks, 4000 credits).

The API's tracks have a beginning and an end, so each file is made into a seamless loop afterwards
with ffmpeg: the last 4 seconds are crossfaded into the first 4 (run `tools/sounds/loop-music.sh`).

| File                        | Length      | Prompt                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `forge-music.mp3`           | 64 s, music | Instrumental epic fantasy battle soundtrack for a duel with a stone golem: pounding taiko and anvil strikes, driving staccato low strings, heroic brass fanfares, fast and dramatic, 130 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                                   |
| `forge-music-enraged.mp3`   | 64 s, music | Instrumental furious boss battle soundtrack, a stone golem in a burning rage: thunderous double-time drums and hammering anvils, roaring low brass, frantic strings, low growling cellos, 160 bpm, overwhelming, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                |
| `abyss-music.mp3`           | 64 s, music | Instrumental dark epic battle soundtrack against a sea monster from the deep: heavy slow war drums, menacing low brass blasts, churning cellos, dissonant string stabs, ominous and dramatic, 110 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                          |
| `abyss-music-enraged.mp3`   | 64 s, music | Instrumental terrifying boss battle soundtrack, an ancient sea god in a rage: massive pounding drums, huge low string swells, pipe organ, screaming brass clusters and frantic strings, 150 bpm, apocalyptic, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                   |
| `crag-music.mp3`            | 64 s, music | Instrumental epic fantasy battle soundtrack against a wyvern on a mountain: galloping war drums, soaring heroic horns, fast driving strings, crashing cymbals, urgent and dramatic, 140 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                                    |
| `crag-music-enraged.mp3`    | 64 s, music | Instrumental blazing boss battle soundtrack, a wyvern in a rage breathing fire: frantic double-time drums, blaring trumpets and horns, racing violins, soaring horns, crashing cymbals, 170 bpm, desperate, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                     |
| `meadow-music.mp3`          | 64 s, music | Instrumental tense battle soundtrack against a huge burrowing beast: stomping tribal drums, aggressive staccato cellos and basses, growling low brass, sharp woodblock hits, dramatic and dangerous, 125 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                   |
| `meadow-music-enraged.mp3`  | 64 s, music | Instrumental frenzied boss battle soundtrack, a giant beast in a blind rage: wild pounding tribal drums, snarling low brass, shrieking fast violins, heavy bass hits, chaotic and savage, 165 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                              |
| `rose-music.mp3`            | 64 s, music | Instrumental dramatic gothic battle soundtrack against a demon queen: driving harpsichord arpeggios, fierce virtuoso solo violin, pounding timpani, dark sweeping strings, seductive and dangerous, 130 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                    |
| `tunnels-music.mp3`         | 64 s, music | Instrumental claustrophobic boss battle soundtrack deep underground, a giant beast fighting in the dark: fast pounding tribal drums, growling low brass and basses, frantic scraping strings, echoing metallic hits, savage and close, 165 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop. |
| `hellfire-music.mp3`        | 64 s, music | Instrumental infernal final boss battle soundtrack, a demon queen unmasked: thundering pipe organ, dark low string swells, pounding war drums, shrieking virtuoso violin and heavy brass stabs, 170 bpm, terrifying and overwhelming, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.           |
| `rose-music-enraged.mp3`    | 64 s, music | Instrumental furious gothic boss battle soundtrack, a demon queen in a rage: thundering pipe organ and timpani, dramatic low strings, frantic virtuoso violin, pounding drums, 160 bpm, wild and overwhelming, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                                  |
| `bazaar-music.mp3`          | 64 s, music | Instrumental dramatic desert battle soundtrack against a gambling djinn: racing darbuka and frame drums, fierce oud riffs, a snarling double-reed melody, low strings and finger cymbals, cunning and dangerous, 135 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                       |
| `bazaar-music-enraged.mp3`  | 64 s, music | Instrumental furious desert boss battle soundtrack, a djinn in a rage inside a sandstorm: thundering war drums and frantic darbuka, blaring brass, screaming double-reed pipes, low growling cellos, 165 bpm, wild and overwhelming, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.            |
| `dungeon-music.mp3`         | 64 s, music | Instrumental dramatic dungeon battle soundtrack against a giant creeping slime: heavy lurching low brass and tuba ostinato, pounding timpani, pizzicato strings and bubbling marimba, grotesque and menacing, 120 bpm, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.                          |
| `dungeon-music-enraged.mp3` | 64 s, music | Instrumental furious dungeon boss battle soundtrack, a giant slime swelling to fill the corridor: thundering drums, snarling low brass, frantic strings, shrieking woodwinds and low growling cellos, 160 bpm, wild and overwhelming, relentless, at full intensity from the first second to the last, no choir, no vocals, no voices of any kind, no quiet intro, no fade out, no ending, made to loop.           |

## Checklist

- [ ] Sharing to Explore disabled
- [ ] Five test sounds generated and saved under `asset-packs/default/sounds/`
- [ ] Each sound checked: short, no music or voice, not too loud next to the others
