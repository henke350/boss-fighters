# More mechanics, extra rules and Old Starnose: design

Our own rules, not in the original game. They build on the boss position and guards from the
Cthulhu dive (`2026-12-03-cthulhu-dive-design.md`). Every mechanic works with the existing cards:
no card changes meaning.

## Why

The user liked all the ideas proposed so far and asked for them all, except campaign mode. New
bosses should be **non-traditional**: no dragons, trolls or spiders, and a monster animal rather than a machine (the user turned down a clockwork drilling machine). Each boss mechanic goes to
the boss it suits, so every boss has a signature trick; the table-wide ideas become optional
"extra rules" picked before a fight.

| Boss               | Trick                        |
| ------------------ | ---------------------------- |
| Training Golem     | Weak spot (new)              |
| Cthulhu            | Dives (done)                 |
| Ash Wyvern         | Flies; charges Inferno (new) |
| Old Starnose (new) | Burrows; smells out its prey |

## Boss mechanics

### 1. Weak spot (Training Golem: "Glowing Rune")

- From round 2, at the start of every round one damage type is the weak spot, chosen at random,
  never the same twice in a row. Every Attack and Support of that type deals **+2** (a Support
  that fails deals nothing).
- On screen: that shield glows, "Weak spot +2". No token.

### 2. Charged attack (Ash Wyvern: "Inferno")

- Rounds 4 and 8: **Inferno in 2 rounds: 6 damage to every hero, unless you deal 10 damage to it
  first.** All damage to the boss counts, shields included; damage to guards doesn't.
- It goes off in the Attack phase of the second round (the round it is announced counts as the
  first), after the normal attacks. Damage and the 10 scale with difficulty.
- On screen: a bar on the stage, "Inferno · 2 rounds · 4 of 10 to stop it". No token.

### 3. Burrowing (Old Starnose)

- Position `underground`: **ranged can't reach it** in its tunnels; melee and magic do.
- Its guards are **Tunnel Ticks** (1 per hero, 3 life), fat ticks living in its fur that swarm
  out: ranged damage hits them instead. Every one still standing at the Attack phase latches on
  to a hero (1 action fewer next round), like the tentacles. Once all are squashed, ranged cards
  are refused.
- It burrows in rounds 2, 5, 8 and bursts out the round after ("Erupt": the hunted hero's
  attack +2).
- On screen: "Burrowed" badge; the figure sinks into a mound of earth; ticks drawn in code.

### 4. Hunted hero (Old Starnose: "Scent of Prey")

- From round 2, at the start of each round the hero who dealt the most damage last round is
  hunted: its star-shaped nose has their scent (ties: random among them; nobody dealt damage: no
  one). The boss's attack on that hero this round is **2 stronger**.
- On screen: "Hunted" badge on the seat. **Home-made token:** a scent token (a paw print),
  moved each round.

### Old Starnose (new, non-traditional boss)

A colossal star-nosed mole, as big as a barn, that has tunnelled under the countryside for
longer than anyone remembers. Velvety charcoal fur matted with soil and roots, huge pink shovel
claws, tiny milky blind eyes, and on its snout a star of twenty-two writhing pink tentacles that
taste the air for prey. Fat grey ticks live in its fur.

- Life 34 + 8 per hero; shields from round 2: melee 5, ranged 4, magic 4; difficulty 0.8 /
  0.225; enraged from round 7 (+2).
- Attacks: Raking Claws 5 (×3), Tunnel Collapse 3 + 1 paralysis (×2), Snout Lash 4 (×2),
  Burrowing Charge 6, Shrill Squeal 2 + 1 panic.
- Abilities: Scent of Prey; Dig Down (burrow with Tunnel Ticks, rounds 2, 5, 8); Erupt (burst out
  the round after, the hunted hero's attack +2); Choking Dust (50% life: every hero gets 1 panic);
  Cornered (25% life: bursts out for good and enrages).

## Always on

### 5. The boss shows its next move

- Each seat shows the attack it will face next round ("Next: Drill Spin 5"), read from the top of
  the boss's attack deck. When the deck will be reshuffled before then, it shows "?". Abilities
  can still change the number when the round starts.

### 6. Fight recap

- The Victory/Defeat screen shows per hero: damage dealt, cards played, shields broken and best
  hit (card and damage), and names an MVP (most damage). Plus rounds played.

### 7. Spoken lines (ElevenLabs)

- One narrator voice speaks short lines for each boss: its ability names' moments, enraged and
  defeated. Files are mapped per boss in the asset-pack manifest under `voice` (by ability name,
  plus `enraged` and `defeated`); they play with the sound effects when sound is on.

## Extra rules (picked on the setup screen, off by default)

### 8. Team combos

- An Attack of a damage type that a **different** hero already attacked with this round deals
  **+1**. The log says "Combo!".

### 9. Arena events

- From round 2, each round brings one event, at random, never the same twice in a row: Fog
  (ranged −1), Tailwind (ranged +1), Slippery Ground (melee −1), Mana Surge (magic +1), Falling
  Rocks (every hero takes 1 damage), Calm (nothing). Shown as a banner and a line under the round.

### 10. Challenge

- One of: none (default), Glass Boss (half life, every attack +2), Iron Shields (every shield +2),
  Short Fuse (enraged from round 3).

## Approaches considered

1. **Boss tricks as ability actions with small boss state; extra rules as fight options (picked).**
   Bosses opt in through their files; table rules are chosen per fight and stored in the state.
2. Hard-code each trick to its boss: less schema work, but the files stop describing the bosses.
3. A general modifier system: too abstract for these rules.

## How it's built (decided)

- Engine: position `underground` (ranged out of reach); actions `burrow`, `emerge`, `weakSpot`,
  `charge`, `huntPrey`; target `"marked"`; state `boss.weakSpot`, `boss.charge`,
  `hero.marked`, `hero.stats`, `state.rules`, `state.arena`; `startFight` gets `rules`;
  `previewAttacks(state)`.
- App: shield glow, charge bar, burrow mound, mites, seat badges and next move, setup "Extra
  rules", recap in the end screen, voice playback.
- Content: Golem, Wyvern, Old Starnose files with scripted tests.
- Assets: ElevenLabs sound effects and voice lines; art prompts for Old Starnose (idle, hurt,
  enraged, defeated, burrowed) and a meadow-and-tunnels background.

## Not in scope

Campaign mode. A "ghostly" position (magic can't reach) is one more row in the reach table, left
for a later boss.
