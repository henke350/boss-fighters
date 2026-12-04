# Art prompts (for an image model, e.g. Codex image generation)

**Who draws what:**

- **The image model draws stills:** each boss in a few poses, and the arena background.
- **The code animates them** (PixiJS, milestone M6):
  - breathing and idle sway;
  - hit flash, recoil and screen shake;
  - shield shatter shards and damage numbers;
  - an enrage glow and the defeat crumble.

Code-driven motion stays smooth, while image models can't keep a character identical across
animation frames. So we ask for a few poses of one design, never frame-by-frame animation.

All art must be **our own design**. Prompts never name the original game, its publisher or its
bosses, and must not imitate their look.

Put the results in `asset-packs/default/` with the file names below.
`asset-packs/default/manifest.json` maps them to the bosses, so a picture can be swapped without
code changes. A boss without pictures shows code-drawn placeholder art.

---

## 1. Shared style (paste in front of every prompt)

```text
Style: hand-painted 2D fantasy game art, clean readable shapes, painterly texture but crisp
silhouettes, soft rim light from the upper left, warm ember-orange accent light (#F0B24A) against
cool slate-green shadows (#172123). Limited palette: slate, weathered stone grey, bone white,
ember orange. Front three-quarter view, whole figure visible, centered, generous empty margin
around it. Transparent background (PNG with alpha). No text, no letters, no logos, no frame,
no border, no UI elements, no watermark. Original character design, not based on any existing
game, board game, film or franchise.
```

If the tool can't do transparency, replace the last part with: _"Plain flat background in pure
#00FF00, no shadow on the background"_ and we'll key it out.

## 2. Training Golem (first boss), 1024 × 1024

Make `idle` first. Then make the other poses **as edits of the idle image**, attaching it as the
reference, so it stays the same golem.

**`bosses/training-golem/idle.png`**

```text
A training golem built from rounded, mossy grey stone blocks, about three metres tall, broad
shoulders, short thick legs, oversized blocky fists resting near the ground. A small square
head with two glowing ember-orange eyes. A carved circular rune on its chest that glows faintly
ember-orange. Hairline cracks across the stone, small tufts of moss in the gaps, a few wooden
practice targets strapped to its forearms as if it is used to train young heroes. Calm, sturdy,
slightly friendly posture.
```

**`bosses/training-golem/hurt.png`** (edit of idle)

```text
Same golem, same design and colours, same framing. It recoils backwards from a heavy blow: torso
leaning back, one fist raised to guard its head, stone chips flying off its shoulder, the cracks
glowing brighter ember-orange. Eyes squinting.
```

**`bosses/training-golem/enraged.png`** (edit of idle)

```text
Same golem, same design, same framing. Enraged: leaning forward, both fists raised, chest rune
and eyes blazing bright ember-orange, glowing light leaking through every crack, small pebbles
lifting off the ground around its feet.
```

**`bosses/training-golem/defeated.png`** (edit of idle)

```text
Same golem collapsed into a heap of its stone blocks, the head on top of the pile, eyes dark,
chest rune dim, a little dust in the air, a wooden practice target lying in front. Same framing
and palette.
```

## 3. Arena background, 1920 × 1080

**`backgrounds/training-yard.jpg`** (no transparency needed)

```text
Wide view of an old stone training yard at dusk, seen from slightly above. Worn flagstones,
broken wooden practice dummies, weapon racks, a low stone wall, braziers with small ember-orange
fires at the edges. The centre of the image is open, darker and calm, so a character can stand
there. Low contrast and slightly blurred in the background so text and numbers on top stay
readable. Cool slate-green twilight with warm ember highlights. No people, no creatures.
```

## 4. App icon, 1024 × 1024

**`icon.png`** (replaces the placeholder icon of the exe; `npx tauri icon` turns it into .ico)

```text
App icon: a heraldic shield shape in ember orange (#F0B24A) with a simple glowing golem eye in
the centre, on a rounded-square slate-green (#1F2C2E) tile. Flat shapes, bold and readable at
32 × 32 pixels, no text, no fine detail, no gradients except a soft inner glow.
```

## 5. Cthulhu (second boss), 1024 × 1024

Our own design, inspired by H. P. Lovecraft's story _The Call of Cthulhu_ (1928, public domain).
It must not copy how any game, film or other artwork has drawn him. For this boss, add a pale
sea-green glow (#9FE6C1) to the shared palette. The manifest already names these files, so once
they're saved under these names the app uses them.

**`bosses/cthulhu/idle.png`**

```text
A colossal ancient sea god crouching on a barnacle-encrusted block of dark green stone. A huge
bulbous head like an octopus, with a thick beard of long tentacles hanging over its chest and
curling at the tips. Small deep-set eyes glowing pale sea-green (#9FE6C1). A hunched, scaly,
rubbery body in deep teal and slate-green, long arms ending in hooked claws resting on the stone,
narrow ragged bat-like wings folded behind its shoulders. Wet sheen on the skin, a few strands of
seaweed. Patient, menacing, half asleep. Use the pale sea-green as the accent light instead of
ember orange.
```

**`bosses/cthulhu/hurt.png`** (edit of idle)

```text
Same creature, same design, colours and framing. It recoils: head jerked back, face tentacles
whipping outwards, one clawed hand raised, dark sea water spraying off its skin, eyes narrowed.
```

**`bosses/cthulhu/enraged.png`** (edit of idle)

```text
Same creature, same framing. Fully risen and furious: wings spread wide and tall, arms raised,
every face tentacle writhing, eyes and the edges of its scales blazing bright pale sea-green,
water swirling up around the stone.
```

**`bosses/cthulhu/defeated.png`** (edit of idle)

```text
Same creature slumped forward over the stone, sinking: wings collapsed, tentacles limp and
draped over the rock, eyes dark, a dull glow fading, water and foam around it. Same framing and
palette.
```

**`backgrounds/sunken-city.jpg`**, 1920 × 1080 (no transparency needed)

```text
Wide view of a drowned city rising from a dark sea at night: huge slimy green stone blocks,
towers and stairs built at wrong, tilted angles, a great carved door half open. Pale green
moonlight through low clouds, mist on the water. The centre of the image is open, darker and
calm, so a creature can stand there. Low contrast and slightly blurred in the distance, so text
and numbers on top stay readable. No people, no creatures.
```

**`bosses/cthulhu/submerged.png`** (edit of idle)

Shown while he is under water (our dive rule). Without it, the app sinks the idle picture below a
drawn water line. Made with Codex; its water was then faded to transparent toward the edges, so it
blends into the background instead of showing as a dark square.

```text
Same creature, same design, colours and framing, now almost completely under dark sea water:
only the top of the huge head, the glowing pale sea-green eyes and the tips of the folded wings
break the surface. Rings of ripples and a little foam around it. The water is a pool around the head that fades
to fully transparent toward the left, right and bottom edges; everything above the water line is
transparent.
```

**`bosses/cthulhu/tentacle-1.png`** and **`bosses/cthulhu/tentacle-2.png`**, 512 × 1536 (upright)

The tentacles that rise around the heroes while he is under water. Each picture is one tentacle
standing **straight up**: tip at the top, cut-off end at the bottom edge. The app does the rest: it
bends the picture so it sways, lets the tip come out of the water first, mirrors it on the left
side, and slides it back under when it is cut. So the picture must be straight, with no curl of its
own. One picture is enough (remove the second name from `guards` in the manifest); with two, the
tentacles take turns. Without any, the app draws the tentacles in code, as before.

Attach `bosses/cthulhu/idle.png` as the reference so the skin matches.

```text
One single giant sea-creature tentacle, standing perfectly straight and vertical like a pillar,
filling the image from the bottom edge to just below the top edge, centred. Thick at the bottom,
narrowing evenly to a blunt rounded tip at the top. No bending, no curling, no coiling: a straight
line from base to tip. The same rubbery, scaly skin as the reference creature, in deep teal and
slate-green with a wet sheen, lit from the upper left. A row of round pale suckers down the right
side, each with a faint pale sea-green glow (#9FE6C1). A few thin strands of seaweed clinging to
it. The tentacle runs off the bottom edge of the image, cut flat by the edge, with no water, no
splash, no base and no ground. Nothing else in the image: no creature, no body, no second
tentacle. Fully transparent background.
```

For `tentacle-2.png`, edit the first one: _"Same tentacle, same straight upright pose, size and
colours. Make it a little thinner, with barnacles near the bottom and a notched scar halfway up."_

## 6. Ash Wyvern (third boss, flies), 1024 × 1024

Our own design. It flies in some rounds, so it has a fifth pose, **flying**, shown while melee
can't reach it. Keep the wings inside the frame in every pose. The manifest already names these
files.

**`bosses/ash-wyvern/idle.png`**

```text
A large wyvern standing on a jagged dark basalt rock: two strong hind legs with black talons,
wings folded half open like a cloak, a long whip-like tail ending in a glowing ember tip. Scales
of charcoal grey and soot black with cracks of glowing ember orange (#F0B24A) between them, as if
burning inside. A narrow horned head on a long neck, small fierce ember eyes, wisps of smoke and
ash drifting off its body. Alert and predatory, looking down at the viewer.
```

**`bosses/ash-wyvern/flying.png`** (edit of idle)

```text
Same creature, same design and colours, now in the air above the rock: wings spread wide in a
powerful downbeat, legs tucked with talons hanging, tail streaming behind, ash swirling under the
wings. Seen from slightly below. Same framing; the rock may be empty below it.
```

**`bosses/ash-wyvern/hurt.png`** (edit of idle)

```text
Same creature, same framing. It recoils: head thrown back screeching, one wing jerked up, sparks
and ash bursting from a wound on its side, ember cracks flickering.
```

**`bosses/ash-wyvern/enraged.png`** (edit of idle)

```text
Same creature, same framing. Furious: wings flared open wide, jaws open with fire glowing in its
throat, every ember crack blazing bright, sparks and burning ash swirling around it.
```

**`bosses/ash-wyvern/defeated.png`** (edit of idle)

```text
Same creature slumped across the rock: wings crumpled, neck and head lying limp, ember cracks
gone dark grey, thin smoke rising, a little ash settling. Same framing and palette.
```

**`backgrounds/ash-crag.jpg`**, 1920 × 1080 (no transparency needed)

```text
A high volcanic crag at dusk: dark basalt cliffs and pillars, drifting smoke and ash, a dim red
and orange sky with a low sun behind haze, distant smouldering valleys. The centre is open sky
over a flat rock ledge, darker and calm, so a creature can stand or fly there. Low contrast and
slightly blurred in the distance, so text and numbers on top stay readable. No people, no
creatures.
```

## 7. Old Starnose (fourth boss, burrows), 1024 × 1024

Our own design: a colossal star-nosed mole. It burrows in some rounds, so it has a fifth pose,
**burrowed**, shown while ranged can't reach it (without it, the app sinks the idle picture into a
drawn earth mound). Made with Codex; the manifest names them under `bosses.old-starnose`.

**`bosses/old-starnose/idle.png`**

```text
A colossal star-nosed mole, as big as a hay cart, hunched low on a mound of fresh dark soil. Thick
velvety fur of deep charcoal and plum, with soil clinging to it. Two enormous spade-shaped front
paws turned outward, pink-grey skin with long pale curved claws. Its memorable detail: on the end
of its snout, a fleshy pink star of 22 finger-like feelers spread in a ring around the nostrils,
twitching. Tiny, almost hidden black eyes. Stubby tail. Sniffing the air, menacing and strange
rather than cute.
```

**`bosses/old-starnose/burrowed.png`** (edit of idle)

```text
Same creature, same design and colours, now almost fully dug into the mound: only the top of its
head, the pink star nose and the tips of the front claws stick out of churned soil, clods of earth
thrown up around it. Same framing.
```

**`bosses/old-starnose/hurt.png`** (edit of idle)

```text
Same creature, same framing. It recoils: head jerked back, the star feelers clenched tight, front
paws raised, a spray of dirt and fur flying from its flank.
```

**`bosses/old-starnose/enraged.png`** (edit of idle)

```text
Same creature, same framing. Frenzied: reared up on its hind legs, claws spread wide, the star
nose flared open and flushed deep red, fur bristling, dirt flying in all directions.
```

**`bosses/old-starnose/defeated.png`** (edit of idle)

```text
Same creature slumped on its side on the mound: claws limp, the star nose curled shut, half
covered by loose soil sliding down over it. Same framing and palette.
```

**`backgrounds/tunnel-meadow.jpg`**, 1920 × 1080 (no transparency needed)

```text
A wild meadow at dusk, churned up by giant tunnels: long grass, wildflowers, mounds of dark fresh
earth and gaping burrow holes, a broken wooden fence, a hazy violet and amber sky. The centre is
an open patch of trampled ground, darker and calm, so a creature can stand or dig there. Low
contrast and slightly blurred in the distance, so text and numbers on top stay readable. No
people, no creatures.
```

## 8. Succubus (fifth boss, charms and flies), 1024 × 1024

Our own design: a teasing demoness with a sly smile. She flies when hurt, so she has a fifth pose,
**flying**. Made with Codex; the owner changed the first brief (black hair, plum gown) to the look
below, which the idle prompt now describes. The manifest names them under `bosses.succubus`.

**`bosses/succubus/idle.png`**

```text
A demoness, tall and poised, standing on a low cracked marble step. Long wavy golden hair, two
curled dark horns, large red bat-like wings half open behind her, and a slender red tail ending in
a heart-shaped tip. A red jewelled top and a long flowing red skirt slit at the front, long red
gloves and knee-high red boots. One hand on her hip, the other raised to her lips as if about to
blow a kiss. Glowing pink eyes and a sly, teasing smile. Playful and dangerous.
```

**`bosses/succubus/hurt.png`** (edit of idle)

```text
Same character, same design, colours and framing. She recoils, offended: head turned away, one
hand pressed to her cheek, wings jolted open, a few rose petals and sparks flying off her.
```

**`bosses/succubus/enraged.png`** (edit of idle)

```text
Same character, same framing. Furious: wings flared wide, hair whipping up, eyes blazing hot pink,
the smile turned into a snarl, claws spread, a ring of pink-violet flame around her feet and
thorny vines curling up from the step.
```

**`bosses/succubus/defeated.png`** (edit of idle)

```text
Same character slumped on her knees on the step, wings drooping, head bowed, one hand on the
floor. Her outline is dissolving into drifting rose petals and pale sparks. Same framing and
palette.
```

**`bosses/succubus/flying.png`** (edit of idle)

```text
Same character, same design and colours, now hovering in the air above the step: wings spread
wide in a strong beat, skirt and hair flowing below her, one hand waving mockingly, the teasing
smile back. Same framing, the whole figure still visible.
```

**`backgrounds/rose-garden.jpg`**, 1920 × 1080 (no transparency needed)

```text
An overgrown midnight rose garden behind an old manor: climbing dark-red roses on crumbling marble
arches, a dry fountain, a small domed pavilion, a few pink lanterns glowing among the hedges, a
full moon behind thin violet clouds. The centre is an open, darker patch of moonlit flagstones,
calm, so a figure can stand there. Low contrast and slightly blurred in the distance, so text and
numbers on top stay readable. No people, no creatures.
```

## 9. Gambler Djinn (sixth boss, offers his dice), 1024 × 1024

Our own design: a smug, showy genie who treats the fight as a game of chance. Four poses and a
background, made with Codex on 2026-12-04. The manifest names them under `bosses.gambler-djinn`.

**`bosses/gambler-djinn/idle.png`**

```text
A big, broad-shouldered genie rising out of a curling plume of teal smoke instead of legs, the
smoke trailing down into a small dented brass oil lamp on the floor. Teal-blue skin, a pointed
black beard, a wide smug grin with one gold tooth. A plum-purple turban with a large amber jewel
and a single feather, gold bracers, gold hoop earrings and a purple sash. Arms crossed, one hand
idly flipping a large gold coin that hangs in the air above his fingers. Two dice and a few
playing cards float lazily around him. Confident, amused, sure that he will win.
```

**`bosses/gambler-djinn/hurt.png`** (edit of idle)

```text
Same character, same design, colours and framing. He flinches back, surprised and offended: eyes
wide, turban knocked askew, the coin dropped, the floating cards and dice scattering, a puff of
smoke bursting off his shoulder.
```

**`bosses/gambler-djinn/enraged.png`** (edit of idle)

```text
Same character, same framing. Furious: grown larger, arms spread wide with fingers clawed, eyes
burning amber, the grin turned into a roar, his smoke tail whipped into a whirlwind of sand and
embers, coins, cards and dice spinning violently around him.
```

**`bosses/gambler-djinn/defeated.png`** (edit of idle)

```text
Same character shrunk and deflated, being pulled back down into the brass lamp: only his head,
shoulders and one limp arm still out, a sour, beaten look, the turban slipping off, a few last
coins lying around the lamp. His outline thins into wisps of smoke. Same framing and palette.
```

**`backgrounds/gambling-den.jpg`**, 1920 × 1080 (no transparency needed)

```text
A lamp-lit gambling den inside a desert palace at night: carved sandstone arches, hanging brass
lanterns, heaped cushions and low tables with dice, cards and stacks of coins, a large wooden
wheel of fortune on the back wall, sheer curtains moving in a warm draught, stars and dunes seen
through an arch. The centre is an open, darker patch of patterned floor tiles, calm, so a figure
can stand there. Low contrast and slightly blurred in the distance, so text and numbers on top
stay readable. No people, no creatures.
```

## 10. The Djinn's dice, 512 × 512, transparent

For the dice strip (`dice` in the manifest: six faces in order, and the pot). Made with Codex on
2026-12-04 from this brief. Without them the app draws the die itself.

**`dice/die-1.png` … `dice/die-6.png`**

```text
One six-sided die seen straight from the front, so the face fills most of the square. Carved
ivory or bone with rounded corners, a thin gold rim, pips as inset dark-red gems in the standard
layout. Painted in the same style as the Gambler Djinn's pictures. Identical size, angle and
lighting in all six files, so they can be swapped during a tumble. No text, no numbers.
Transparent background.
```

**`dice/pot.png`**

```text
A small heap of gold coins on a plum cloth, same painted style. Transparent background.
```

## 11. Glutton Cube (seventh boss, swallows melee cards), 1024 × 1024

Our own design: a big see-through block of jelly that has eaten too many adventurers' belongings.
Four poses and a background. Until the files exist the app draws a placeholder. Once they do, add
`background` and `poses` to `bosses.glutton-cube` in the manifest (file names below).

**`bosses/glutton-cube/idle.png`**

```text
A huge cube of translucent sea-green jelly, slightly sagging under its own weight, corners
rounded, sitting on a stone floor. Inside it, clearly visible through the jelly, float a rusty
sword, a dented helmet, a boot, a few coins and some small bones. No face: two darker hollows and
a wide dent near the top only suggest sleepy eyes and a content little smile. A glossy highlight
on the upper left edge, tiny bubbles rising inside, a small puddle of slime around its base.
Slow, patient, well fed.
```

**`bosses/glutton-cube/hurt.png`** (edit of idle)

```text
Same character, same design, colours and framing. It is squashed sideways by a blow, one side
dented deep, ripples running across its surface, the things inside jolted out of place, drops of
jelly flying off. The two hollows wide in surprise.
```

**`bosses/glutton-cube/enraged.png`** (edit of idle)

```text
Same character, same framing. Swollen larger and taller, the jelly turned a harsher acid
yellow-green and boiling with bubbles, thick ropes of slime reaching out from its sides, the
hollows narrowed and glowing ember orange, the things inside spinning as if in a whirlpool.
```

**`bosses/glutton-cube/defeated.png`** (edit of idle)

```text
Same character collapsed into a wide, flat puddle of jelly with only one sagging corner still
standing, the sword, helmet, boot and coins lying free on the floor around it. The hollows
drooping, a last bubble popping. Same framing and palette.
```

**`backgrounds/dungeon-corridor.jpg`**, 1920 × 1080 (no transparency needed)

```text
A wide, square-cut dungeon corridor of damp grey stone, seen straight on: flagstone floor worn
smooth and suspiciously clean down the middle, moss and dripping water on the walls, two guttering
torches, an iron gate half open far at the back, a few abandoned weapons and a lost shield near the
walls. The centre is an open, darker stretch of floor, calm, so a figure can stand there. Low
contrast and slightly blurred in the distance, so text and numbers on top stay readable. No
people, no creatures.
```

## 12. More bosses later

Use the same recipe: the shared style, then four poses (idle, hurt, enraged, defeated) made as
edits of idle (plus flying, submerged or burrowed for a boss that moves), and an optional
background. Describe the boss's **shape, material, colours and
one memorable detail**. Never refer to an existing creature from another game.

## Checklist before using an image

- Same golem in all four poses: same proportions, colours and details.
- Transparent background (or flat #00FF00).
- The figure fills about 80% of the image, with nothing cut off at the edges.
- No text or signatures in the image.
