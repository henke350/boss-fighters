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

Put the results in `asset-packs/default/` with the file names below. M6 adds a `manifest.json`
that maps them to the game, so a pack can be swapped without code changes.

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

## 5. More bosses later

Use the same recipe: the shared style, then four poses (idle, hurt, enraged, defeated) made as
edits of idle, plus an optional background. Describe the boss's **shape, material, colours and
one memorable detail**. Never refer to an existing creature from another game.

## Checklist before using an image

- Same golem in all four poses: same proportions, colours and details.
- Transparent background (or flat #00FF00).
- The figure fills about 80% of the image, with nothing cut off at the edges.
- No text or signatures in the image.
