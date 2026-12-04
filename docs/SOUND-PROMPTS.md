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
`eleven_text_to_sound_v3`, prompt influence 0.55, and appends the shared style line below. Files go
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
| `shield-hit.mp3`     | 0.5 s         | A blow glancing off a magic barrier, dull ringing hum like hitting a thick glass bell.                                        |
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

## Attack cards (one sound per boss attack card)

Each boss attack card has its own sound, played once per hero it hits, one after another. The
manifest names them under `bosses.<id>.attacks` by card name; a card without one uses the boss's
`bossAttack` sound. Five cards reuse a sound from above: Stone Fist (`boss-attack.mp3`), Tentacle
Lash (`tentacle-lash.mp3`), Fire Breath (`fire-breath.mp3`), Raking Claws (`claw-rake.mp3`) and
Thorned Whip (`whip-crack.mp3`).

| File                          | Duration | Prompt                                                                                                           |
| ----------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------- |
| `golem-boulder-toss.mp3`      | 1.2 s    | A heavy boulder heaved through the air with a low whoosh, then a deep crashing thud onto a wooden shield.        |
| `golem-mud-spit.mp3`          | 0.8 s    | A thick wet glob of mud spat out with a gurgle, then a sloppy splat against armour.                              |
| `cthulhu-crushing-coils.mp3`  | 1.5 s    | Huge slimy coils wrapping tight around someone, wet rubbery squeezing and creaking leather armour.               |
| `cthulhu-whispers.mp3`        | 2.0 s    | Many eerie overlapping whispers rising from deep water, unintelligible and unsettling, with a low droning hum.   |
| `cthulhu-brine-torrent.mp3`   | 1.5 s    | A powerful blast of seawater gushing out and drenching someone, a roaring splash and dripping.                   |
| `cthulhu-gaze.mp3`            | 2.0 s    | A deep ominous pulsing hum swelling up, an otherworldly glowing resonance, a heartbeat thud underneath.          |
| `wyvern-talon-rake.mp3`       | 0.8 s    | Huge sharp talons raking across a metal shield, a harsh scraping screech and a heavy swipe.                      |
| `wyvern-tail-lash.mp3`        | 0.8 s    | A thick scaly tail whipping through the air with a low whoosh and slamming into a wooden shield.                 |
| `wyvern-wing-buffet.mp3`      | 1.2 s    | Great leathery wings beating down hard, a powerful gust of wind, ash and dust swirling.                          |
| `wyvern-diving-strike.mp3`    | 1.5 s    | A large winged beast diving from high above with a rising whistling rush of air, then a huge crashing impact.    |
| `mole-tunnel-collapse.mp3`    | 1.5 s    | The ground caving in under someone, rumbling earth, cracking roots and dirt pouring down.                        |
| `mole-snout-lash.mp3`         | 0.8 s    | A fleshy snout whipping out with a wet snuffling snort and a soft slap.                                          |
| `mole-burrowing-charge.mp3`   | 1.5 s    | A giant creature tearing through soil underground at speed, a rising rumble, then bursting up with a heavy thud. |
| `mole-shrill-squeal.mp3`      | 1.0 s    | A giant mole letting out a piercing shrill squeal, ear-splitting and frantic.                                    |
| `succubus-tail-flick.mp3`     | 0.6 s    | A thin whip-like tail flicking fast through the air, a sharp swish and a light snap.                             |
| `succubus-velvet-slap.mp3`    | 0.6 s    | A sharp open-handed slap on a cheek, crisp and stinging, with a soft rustle of velvet.                           |
| `succubus-sweet-nothings.mp3` | 1.5 s    | A woman's soft breathy whisper with no clear words, close to the ear, and a faint dreamy magical shimmer.        |
| `succubus-lingering-kiss.mp3` | 1.2 s    | A slow kiss sound followed by a dark magical shimmer that fades into a low ominous hum.                          |
| `succubus-heartbreaker.mp3`   | 1.2 s    | A heavy magical blow, a deep thud and a sharp crack like glass breaking, ringing out.                            |

## Hero hits by weapon and spell

A hero's hit sounds like the card that made it: a sword rings, a bow twangs, a fireball roars.
The app chooses by the everyday words in the card's name (`packages/app/src/sound/hitStyle.ts`),
so it also works for cards taught at the table; a name with none of the words keeps the plain
`hit-melee`, `hit-ranged` or `hit-magic`. Where a kind has two or three files, the app takes turns
between them, so the same card doesn't sound the same every time. The arcane kind also uses
`hit-magic.mp3`. Our own choice; the printed game has no sounds.

| Cue                                                 | Words in the card's name (examples) |
| --------------------------------------------------- | ----------------------------------- |
| `hitBlade`, `hitDagger`, `hitBlunt`, `hitBody`      | sword, dagger, club, shoulder       |
| `hitBow`, `hitCrossbow`, `hitThrown`, `hitStone`    | bow, crossbow, throwing, sling      |
| `hitBlast`, `hitBeast`                              | blaster, crows                      |
| `hitFire`, `hitLightning`, `hitShadow`, `hitSpirit` | fire, lightning, drain, spirit      |
| `hitArcane`                                         | any other magic card                |

| File                | Duration | Prompt                                                                                                    |
| ------------------- | -------- | --------------------------------------------------------------------------------------------------------- |
| `hit-blade.mp3`     | 0.6 s    | A sharp steel sword slash, a fast metallic swish ending in a hard ringing cut.                            |
| `hit-blade-2.mp3`   | 0.7 s    | A heavy two-handed sword chop, a short low whoosh and a deep clanging bite of steel.                      |
| `hit-dagger.mp3`    | 0.5 s    | A quick dagger stab, a thin fast flick of steel and a tight short thud.                                   |
| `hit-blunt.mp3`     | 0.6 s    | A heavy iron club smashing down, a dull bone-shaking thud with a low wooden knock.                        |
| `hit-blunt-2.mp3`   | 0.7 s    | A spiked mace swinging on a rattling chain and crunching into armour, heavy and brutal.                   |
| `hit-body.mp3`      | 0.5 s    | An armoured shoulder ramming into something huge, a thick thump of leather and plate.                     |
| `hit-bow.mp3`       | 0.6 s    | A longbow string twang, an arrow hissing through the air and striking with a dry thunk.                   |
| `hit-bow-2.mp3`     | 0.8 s    | Three arrows loosed in quick succession, overlapping string snaps and rapid thudding impacts.             |
| `hit-crossbow.mp3`  | 0.6 s    | A crossbow trigger click and a hard mechanical snap, a bolt punching in with a short crack.               |
| `hit-thrown.mp3`    | 0.6 s    | A thrown knife spinning through the air with a fast fluttering whoosh and sticking in with a sharp thock. |
| `hit-stone.mp3`     | 0.6 s    | A slingshot snapping and a small stone whistling through the air, cracking hard against rock.             |
| `hit-blast.mp3`     | 0.8 s    | A small black-powder blast, a sharp bang with a short hollow boom and rattling debris.                    |
| `hit-beast.mp3`     | 0.8 s    | A swarm of angry wings diving in, rapid flapping and buzzing, ending in a flurry of sharp pecks.          |
| `hit-fire.mp3`      | 0.8 s    | A fireball roaring through the air and bursting, a whoosh of flame and a crackling blast.                 |
| `hit-fire-2.mp3`    | 0.6 s    | A small bolt of fire, a quick hissing streak and a sharp sizzling pop.                                    |
| `hit-lightning.mp3` | 0.7 s    | A lightning bolt striking close by, a sharp electric crack and buzzing sparks.                            |
| `hit-arcane-2.mp3`  | 0.8 s    | A pulse of arcane energy, a rising glassy hum that bursts into a shimmering ring.                         |
| `hit-arcane-3.mp3`  | 0.8 s    | A swirling magic vortex, a sucking whoosh that collapses with a deep soft thump.                          |
| `hit-spirit.mp3`    | 0.8 s    | A ghostly strike, an airy hollow rush of wind sweeping past and a soft resonant bell-like impact.         |
| `hit-shadow.mp3`    | 0.8 s    | A dark draining pulse, a low reversed suck of air and a deep throbbing thud.                              |

## Checklist

- [ ] Sharing to Explore disabled
- [ ] Five test sounds generated and saved under `asset-packs/default/sounds/`
- [ ] Each sound checked: short, no music or voice, not too loud next to the others
