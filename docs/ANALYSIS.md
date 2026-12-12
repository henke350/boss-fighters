# Stage 1 analysis: the Boss Fighters QR companion app

Date: 2026-12-03 · Sources: `manual/boss-fighters-qr-rules.pdf` (16 pages, v1.0, © 2025 Pegasus
Spiele), `cards/*.jpg` (4 photos), `apk/Boss Fighters QR.apk` (app data version `2.0.1213`).
§5.6 adds findings from the native code of version `2.0.1216` (2026-12-12).
Scripts that reproduce every result are in [`tools/analysis/`](../tools/analysis/README.md).
Unpacked and extracted files live in the gitignored `work/` folder.

Confidence labels used below:

- **confirmed**: read directly from the data, or cross-checked against a photo or the rulebook.
- **inferred**: the most likely reading of the data, not yet proven.
- **unknown**: could not be determined.

---

## 1. What's in the repo

| Path                                | What it is                                          | Notes                                                                                                     |
| ----------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `apk/Boss Fighters QR.apk`          | 83 MB Android app, package `de.pegasus.KilltheBoss` | **Only the base part of a split APK.** No `lib/` folder, so the compiled game code is missing (see §5.1). |
| `cards/20261203_104523.jpg`         | Fronts of 8 action cards                            |                                                                                                           |
| `cards/20261203_104553.jpg`         | Backs (QR side) of the same 8 cards                 | 8 QR codes decoded                                                                                        |
| `cards/20261203_104613.jpg`         | Fronts of 2 hero + 2 class cards                    |                                                                                                           |
| `cards/20261203_104629.jpg`         | Backs of those 4 cards                              | 4 QR codes decoded, **photographed in reverse order** (see §3)                                            |
| `manual/boss-fighters-qr-rules.pdf` | Rulebook, 16 pages                                  | Text is extractable (no OCR needed)                                                                       |

There was no git repository yet. I created one on branch `analysis/stage-1` with a `.gitignore`
that keeps `work/`, `assets-original/`, the APK and the PDF out of git.

---

## 2. Game loop (from the rulebook)

**Setup** (manual p. 3–5)

- 2–4 players. Each player picks 1 **Hero deck** (Troll, Halfling, Dwarf, Elf) and 1 **Class deck**
  (Warrior, Mage, Rogue, Druid). Each deck has 1 Hero/Class card and 6 Action cards, so each player
  starts with a 12-card deck.
- **Starting health** = Hero health + Class health. **Hand limit** = Hero hand value + Class hand
  value. Example in the manual: Dwarf Warrior = 14 + 10 = 24 health, 5 + 1 = 6 cards (p. 4, 6).
- Health is tracked on **physical counters, not in the app** (p. 10, "Why are the health points not
  displayed").
- In the app, each player scans their Hero and Class card, types a name and picks a seat around the
  screen edge (p. 5).

**Round: 7 phases** (p. 6). The app runs phases 1, 2 and 4. The players run the rest.

| #   | Phase    | Who     | What happens                                                                                                                                                                                                      |
| --- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Planning | App     | The boss plans one **boss attack per hero**: a value shown next to each hero portrait, sometimes with an **additional effect** such as 2 Poison (p. 6, 8).                                                        |
| 2   | Shield   | App     | The boss gets **shields**, one each for Melee, Ranged and Magic. Damage of a type goes into that shield first, and only hurts the boss once that shield is broken. The app skips this phase in round 1 (p. 6, 8). |
| 3   | Action   | Players | In clockwise order, each hero gets **3 Actions**, one per turn. An Action = play 1 hand card (scan it) or use 1 Item (scan it). The app tracks remaining actions (white dots) (p. 6, 9).                          |
| 4   | Attack   | App     | Each hero takes their remaining boss attack as damage. If it was reduced to 0 they take neither damage nor the additional effect (p. 7–8).                                                                        |
| 5   | Status   | Players | Poison: 1 damage per token. Fire: draw a card and either remove it from the fight or discard it and lose 2 health (p. 8, 15).                                                                                     |
| 6   | Discard  | Players | Discard played cards, then hand cards down to the hand limit (p. 7).                                                                                                                                              |
| 7   | Draw     | Players | Draw up to the hand limit. When the draw pile is empty, reshuffle the discard pile (p. 8).                                                                                                                        |

**Card effects** (p. 6–7, 11)

- **Attack** (Melee/Ranged/Magic): deals damage.
- **Support**: deals damage only if an Attack of the same type was already played this round by
  anyone.
- **Protection**: reduces one hero's planned boss attack.
- **Lightning (Haste)**: gives 1 extra Action.
- **Heal**: restores health, never above starting health.
- **Draw**: draws cards.
- **Special**: text on the card. Some are random, e.g. Meteor Shower deals 1–3 per type with equal
  chances (p. 11).

**Boss abilities**, shown with 5 symbols (p. 9):

1. Boss attacks.
2. Abilities triggered when the boss's life drops below a threshold.
3. Reactions to player actions.
4. Recurring abilities (every round, every 2nd round, …).
5. Shield effects.

Bosses also **enrage** at a set round (shown on the boss info screen), and their attacks get stronger
after that (p. 10, 13; app text `Ingame_MrPuppet_Rage1`).

**Win/lose**: you win when boss life reaches 0. You lose when **any one** hero reaches 0 health; the
players then press the skull to give up (p. 6, 10).

**Campaign** (p. 9–15): a training fight (Mr. Puppet), then 10 bosses. Each one unlocks new rules
and tokens: Items, Loot cards, Panic, Paralysis, Hero level 2/3, Fire, Curses, Slime/Lost pile,
Ticking Bomb, Voodoo doll. There are 4 difficulty levels (Beginners, Advanced, Professionals,
Insane) (p. 10). The app data also has 5 bosses in an expansion, Elite variants and event bosses (§5.4).

---

## 3. QR codes

### 3.1 Format: confirmed

Every QR code holds **4 bytes, Base64-encoded**. The 4 bytes are a **little-endian 32-bit integer:
the card id**. Example: `SQAAAA==` → `49 00 00 00` → **73** (Déjà-Vu).

The QR code itself carries nothing else: no type, boss or deck information. The app looks the id up
in its card database (`DeckCard._id`, §5.3). Card ids run from 1 to 480. The data has **229 unique
ids** across 234 card records. The QR codes are printed **light-on-dark (inverted)**, so the
scanner must support inverted codes (zxing does).

### 3.2 Decoded cards

All 12 visible codes decoded (`tools/analysis/decode_qr.py`). Names come from the card fronts and
were cross-checked against the app's card database.

| Photo position  | Card                     | Raw QR     | Id  | Card database says           |
| --------------- | ------------------------ | ---------- | --- | ---------------------------- |
| 104553 top 1    | Meteor Shower            | `WQEAAA==` | 345 | Meteor Shower, values 1–3 ×3 |
| 104553 top 2    | Demonic Pact             | `AQEAAA==` | 257 | Demonic Pact, value 5        |
| 104553 top 3    | Déjà-Vu                  | `SQAAAA==` | 73  | Déjà-Vu                      |
| 104553 top 4    | Arcane Overload          | `SAAAAA==` | 72  | Arcane Overload, value 2     |
| 104553 bottom 1 | Magic Arrow Flurry       | `IwAAAA==` | 35  | Magic Arrow Flurry, value 3  |
| 104553 bottom 2 | Ritual Dagger            | `RAAAAA==` | 68  | Ritual Dagger, value 3       |
| 104553 bottom 3 | Arrow Volley             | `IQAAAA==` | 33  | Arrow Volley, value 4        |
| 104553 bottom 4 | Star Blade               | `HwAAAA==` | 31  | Star Blade, value 3          |
| 104629 pos 1    | **Mage** (class)         | `cQAAAA==` | 113 | Mage                         |
| 104629 pos 2    | **Wood Elf** (hero)      | `bAAAAA==` | 108 | Wood Elf                     |
| 104629 pos 3    | **Rogue** (class)        | `cgAAAA==` | 114 | Rogue                        |
| 104629 pos 4    | **Hill Halfling** (hero) | `bQAAAA==` | 109 | Hill Halfling                |

The hero/class backs were photographed in the **reverse** order of the fronts (Hill Halfling, Rogue,
Wood Elf, Mage). The card database settles which is which. The 8 action cards are in the same order
on both photos. Photos `104523` and `104613` are the fronts, so they have no QR codes.

### 3.3 Full card table

`tools/analysis/extract_cards.py` produces `work/apk/cards.json` with, for every card: id, English
name, effect description, numeric values, and the text keys it uses. It finds the card id from a
fixed record tail (`id:int32 | price:byte | 00 00 01 00 00 00 | 3 flags`); all 12 photographed
cards check out. Known limitations:

- 4 location/special cards (Altar, Gallery, Stairs, Slime) have no id found.
- The Healing Potion item reads as id 1, which clashes with Bone Club, so its real id is **unknown**.
- Card effect _types_ are read from type GUIDs (§5.3), and that mapping is only partly resolved.
- Values stored as integers rather than decimals (e.g. Demonic Pact "lose 2 health") are not
  extracted yet.

This table is original game content. It stays in `work/` and is not committed.

---

## 4. How the original app is built

| Aspect                 | Finding                                                                                                                                                                                                         | Confidence                                |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Engine                 | **Unity, IL2CPP backend**: `global-metadata.dat` v31 (Unity 2022.3 / 6 era), no `Assembly-CSharp.dll`                                                                                                           | confirmed                                 |
| Native code            | `libil2cpp.so` is **not in this APK**. The manifest declares `requiredSplitTypes = base__abi`, so it lives in the ABI split APK (e.g. `split_config.arm64_v8a.apk`). Taken from an install of 2.0.1216 for §5.6 | confirmed                                 |
| Developer              | Brave Squire GmbH. Assemblies `BraveSquire.KillTheBoss.Public/Unity`, `BraveSquire.Tools.*`, `BraveSquire.ZxingTools.Internal` (manual p. 16)                                                                   | confirmed                                 |
| Libraries              | Zenject (dependency injection), zxing.unity (QR), Coffee.UIParticle, CFXR (particle effects), NativeShare, TextMeshPro                                                                                          | confirmed                                 |
| Obfuscation/encryption | **None.** Metadata has normal magic bytes and readable names; the data file is only compressed                                                                                                                  | confirmed                                 |
| QR scanning            | zxing via `BraveSquire.ZxingTools`, front camera. The payload is decoded to an int id (§3)                                                                                                                      | confirmed (format) / inferred (code path) |

---

## 5. Where the game logic lives

### 5.1 Code vs data

The logic is mostly **data-driven**. The C# code holds a generic engine plus a **trigger language**:
the class names in the metadata include Triggers, Conditions, Actions and DynamicValues. All bosses
and cards are **data** in a single TextAsset called `GameData`. Some boss-specific logic is still
hard-coded, e.g. `BaronResolveMinionsAction`, `BattleRoarFlagCondition`, `BombossRoundCounter`.

Without `libil2cpp.so` I can recover class names, field names and their order, but **not method
bodies**. §5.6 reads the method bodies that matter most from the native code: the difficulty
formula and how attacks are drawn.

### 5.2 The GameData file: confirmed

- It is a Unity TextAsset named `GameData` (84 KB). Its 12-byte header is `"BrvSqDef"` followed by
  the uncompressed size (838,020 bytes, little-endian). After that comes **raw DEFLATE** data.
- The decompressed payload uses a **custom binary serializer** (Brave Squire). Each class writes its
  own fields, so the format is not self-describing. Tokens identified:
  - `BB` + 16-byte GUID: a polymorphic object's type, first use.
  - `B*` + uint16: a later reference to a type by index.
  - Read from the native code (§5.6): after the object's `B`, the reader takes one byte. `*` (42)
    means a uint16 index into its type table follows; any other byte (always `B` here) means a GUID
    follows, and that type is appended to the table. A generic serializer factory then reads its
    type arguments the same way, so they get table entries too (written as a single `B` + GUID).
  - `"` + int32 v + int32 v: an object header (class version, written twice).
  - `"` + int32 n: a list of n items.
  - `0x01` + int32 length + UTF-8: a string. `0x00` means null.
  - 16-byte .NET `decimal` in memory layout (flags, hi, lo, mid): **all game numbers are decimals**.
  - Raw int32/bytes for ids, enums and booleans.
- **Type GUIDs**: 107 distinct ones, all named from the native code in
  [GAMEDATA-TYPES.md](GAMEDATA-TYPES.md) (§5.6). The "drift by 4" seen earlier came from the
  generic factory `PropertyTreeViewValueSlotSerializerFactory`: its type arguments `ConditionTypes`,
  `ICondition`, `ValueTypes` and `IValue` are four table entries written with a single `B`.
- The **localisation** (`MainLoca`, 3 MB CSV, `;`-separated, `'`-quoted) has 1,561 keys in 14
  languages. GameData stores only keys like `Card_Name_Sternenklinge`, which `MainLoca` turns into
  "Star Blade".

### 5.3 Data model (class and field names from IL2CPP metadata)

Field lists are in declaration order, from `tools/analysis/il2cpp_meta.py`. Runtime-only fields
(factories, `PropertyChanged`, `_children`) are left out.

```
GameData            _campaigns[], _decks[], _globalTriggers[], _challenges[], _changelog
Campaign            _id, _nameLocaKey, _captionLocaKey, _variants[] (BossVariant), _baseVictoryPoints
BossVariant (v25)   _id (GUID), _nameLocaKey, _baseLifePoints, _lifePointsPerPlayer,
                    _difficultyMultiplier, _difficultyMultiplierOffset, _enrageRound, _enrageGain,
                    _roundCountDownStart, _attacks[], _shields[], _triggers[],
                    _hasPoison/_hasFear/_hasParalysis/_hasFire/_hasCurses/_hasVines,
                    _legendTextKey, _strategyTextKey, _tipsTextKey, _specialRulesLocaKey,
                    _minStars, _numStarsWhenDefeated, _type, _isEvent, _eventStartDate, ...
BossAttack (v9)     _id (GUID), _nameLocaKey, _kind, _valueSlot (IValue), _effects[],
                    _enabled, _secret, _nullAttack, _scaleBase, _scaleDifficultyFactor
BossAttackEffectGeneral  _effect (BossAttackEffectKeys), _valueSlot (IValue), _hidden
  BossAttackEffectKeys = Poison, Fear(=Panic), Paralysis, Curse, Fire, Explosion, Slime,
                         ImmediateCurse, StealPlayerAction, HealBoss, ColorSplash, Vines,
                         DrawCards, DropTokens, Heal, ShotgunPellets
BossShield (v11)    _id, _valueSlot (IValue), _validAttackKinds, _visualKey, _persistent,
                    _discardOverkill, _hidden, _scaleBase, _scaleDifficultyFactor, ...
Deck                _nameLocaKey, _deckCards[], _associatedHeroes, _showQrCode, ...
DeckCard (v9)       _id (= QR id), _nameLocaKey, _elements[] (DeckCardElement), _goldPrice,
                    _numberOfCardsInDeck, _allowConsecutiveScans, icon rows
DeckCardElement subclasses (card effects):
  PlainAttack(_kind, _value) · SupportAttack(_kind, _valueSlot) · Defense(_value) = Protection
  Haste(_value) = Lightning · Heal(_value, _allHeroes) · DrawCards(_number, _allHeroes)
  GetDamage(_amount) · ShieldIgnoringDamage · DestroyOneKindOfShield · RemoveState
  RemoveBossAttackEffect · ApplyWeakeningState · RepeatCard (Déjà-Vu) · SkipBossAbility
  (Anti-Boss-3000) · Taunt (Chivalrous Assistance) · PushOtherPlayer · HiddenEffect · BonusCard
  (Loot stars) · CustomTag · GeneralEffectOrDescription · TriggerActionEffect
  HeroRace / HeroClass(_id, _nameLocaKey, _life, _cardsDrawn = hand value, _triggers)
Trigger language:
  Triggers   RoundPhase, TurnStarted, CardPlayed, CardElementExecuted, BossLifeChanged,
             ShieldAttacked, ShieldOverkill, BossAttackResolved, Win, Lose
  Conditions ValueCompare, HasFlag, NamedListContainsElement, ContextCardHasTag,
             ContextCardHasCardElement, CurrentPlayerIsRaceOrClass, IsShieldDrawn, Not, Const, ...
  Actions    Message, SetFlag, ModifyEnrage, ModifyShieldValue, RedrawAttacks, RedrawShields,
             ModifyPlayersBossAttackValue, CurrentPlayerGetsDamage/Effect, DenyCard,
             AddPlayerTurnsThisRound, SetBossImmunity, SetBossLifeToValue, ForEach,
             Conditional, Composite, Lose, ...
  Values     ConstDecimal, RandomDecimalRange, Context, ContextCardId, ConditionalValue,
             Binary/Unary operators, PlayerTurns, NamedListCount, TruncateDecimalPrecision
```

Type GUIDs first identified by content. All are now **confirmed** from the native code (§5.6) except
`E881F5EF`, which is the `AttackKinds` enum, not a named trigger. The full list is in
[GAMEDATA-TYPES.md](GAMEDATA-TYPES.md).

| GUID (prefix) | Class                                | Evidence                                            |
| ------------- | ------------------------------------ | --------------------------------------------------- |
| `F41017CA`    | ConstDecimalValue                    | holds one decimal; used everywhere a number appears |
| `7D987E3E`    | PlainAttack                          | wraps one value; Star Blade = 3, Bone Club = 4      |
| `EF1CCF82`    | SupportAttack                        | Arrow Volley = 4, Magic Arrow Flurry = 3            |
| `E62DA4D1`    | GeneralEffectOrDescription           | description key + icon key                          |
| `F7EEFDAF`    | CustomTag                            | `Card_Tag_Heal`                                     |
| `11A3C7C5`    | MessageAction                        | shows an `Ingame_*` text                            |
| `006C3439`    | BossVariant                          | starts with `BossName_*`                            |
| `00DED0BD`    | BossAttack                           | starts with `Attack_*`                              |
| `D891AA02`    | BossAttackEffectGeneral              | value 2 on Toxic Spin = 2 Poison (manual p. 8)      |
| `605FA41B`    | BossShield                           | 6 per boss, with scale factors                      |
| `E881F5EF`    | ~~Trigger (named)~~ AttackKinds enum | editor names like `Init`, `Wütend` (enraged)        |

### 5.4 Bosses in the data: confirmed (names from `MainLoca`)

- **Base campaign**: Mr. Puppet (training), The Prince, Soul Huntress, Aether Dragon, Stone Golem,
  Three-Headed Ogre, Tentacolossus, Magmaros, Bombossa, Jelly, Madame Voodoo. Plus Elite variants of
  bosses 1–5.
- **Expansion**: Monstrosia, Crabantula, Magosaurus Hex, Wood Muncher, Lava Phoenix (3 phases).
- **Events**: Grumpybeard (Christmas), The Eggsecutor (Easter).

### 5.5 Example: Mr. Puppet, the training boss, written out

Byte offsets refer to `GameData.decompressed.bin`. Displayed texts come from `MainLoca` (English).

| Item            | Value                                                                                                                                                                                                                                                                                                                                                                                                       | Confidence                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Record          | `BossVariant` v25 at 106811, campaign `CampaignName_BaseGame`                                                                                                                                                                                                                                                                                                                                               | confirmed                                     |
| Name            | `BossName_MrPuppet` → "Mr. Puppet"                                                                                                                                                                                                                                                                                                                                                                          | confirmed                                     |
| Life            | `_baseLifePoints` **0** (int32 at 106876), `_lifePointsPerPlayer` **24** (decimal at 106880), `_difficultyMultiplier` 0 (106896), `_difficultyMultiplierOffset` 1.0 (106912): 24 life per player at every difficulty. An earlier version of this table read the 24 as base life; the field order in §5.7 corrects that                                                                                      | confirmed (§5.7)                              |
| Attacks (8)     | **Sweeping Attack** ×4 with values **4, 5, 5, 6**, no effect                                                                                                                                                                                                                                                                                                                                                | confirmed                                     |
|                 | **Toxic Spin** ×4 with values **4, 5, 5, 6**, each with effect **+2 Poison**                                                                                                                                                                                                                                                                                                                                | confirmed; matches manual p. 8                |
|                 | Every attack has its own GUID and `_scaleBase` = 1.0                                                                                                                                                                                                                                                                                                                                                        | confirmed                                     |
| Shields (6)     | 3 with values **3, 5, 7** and scale 1.0, disabled at the start; 3 enabled ones with the constant value **0** and scale 0.8 + 0.225 × difficulty (§5.7)                                                                                                                                                                                                                                                      | values confirmed, meaning inferred            |
| Attack schedule | A list of 14 entries, each pointing to one attack GUID plus a flag. Probably the **scripted attack order** for this tutorial boss (Sweeping first, Toxic Spin from round 2, matching manual p. 8)                                                                                                                                                                                                           | inferred                                      |
| Triggers        | `Init` (sets `Flag_Internal_SkipPoisonPhase`, since the manual skips phase 5 in round 1), `SwapAttacksandShields`, `Erschöpft` ("Exhausted": _"Mr. Puppet is exhausted from these efforts. Defeat him now!"_), `Weiterlesen` (_"Now continue reading the rulebook."_), `Wütend` (enraged: two messages explaining enrage). Each is a round-phase trigger with a round-number condition (constants 1–4 seen) | names/messages confirmed, conditions inferred |
| Win text        | `Ingame_WinScreen_Text_First_Puppet`                                                                                                                                                                                                                                                                                                                                                                        | confirmed                                     |

The same information, written in the proposed JSON boss format (see PLAN.md):

```json
{
  "id": "mr-puppet",
  "name": "Mr. Puppet",
  "life": { "perPlayer": 24 },
  "attackDeck": [
    { "name": "Sweeping Attack", "values": [4, 5, 5, 6] },
    { "name": "Toxic Spin", "values": [4, 5, 5, 6], "effects": [{ "type": "poison", "amount": 2 }] }
  ],
  "shields": [3, 5, 7],
  "triggers": [
    { "on": "roundStart", "if": "round == 1", "do": [{ "setFlag": "skipStatusPhase" }] },
    { "on": "roundStart", "if": "round == ?", "do": [{ "message": "Mr. Puppet is exhausted…" }] }
  ]
}
```

### 5.6 Rules from the native code: confirmed

Source: `libil2cpp.so` (arm64, 51,112,920 bytes) from `split_config.arm64_v8a.apk`, app version
**2.0.1216**, copied out of an install in the BlueStacks Android emulator. Unity 2022.3.62f2, IL2CPP
metadata v31.1. Method names and addresses come from Cpp2IL 2022.1.0-pre-release.21; method bodies
were read with zword 0.2.1 (decompiler and disassembler). Addresses are virtual addresses in
`libil2cpp.so` (Cpp2IL's RVA + `0x4000`). The tools and their output stay in the gitignored `work/`
folder. Every row below is read from the code, so all are **confirmed** for 2.0.1216.

| Rule              | What the code does                                                                                                                                                                                                                                                                                                                                             | Source (method, address)                                                                                                                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Boss life         | `life = round((difficulty × _difficultyMultiplier + _difficultyMultiplierOffset) × (_baseLifePoints + players × _lifePointsPerPlayer))`. Computed in `double`; `Math.Round` rounds a half to the even number                                                                                                                                                   | `BossVariant.GetFullLp` `0x1688674`, called from `RuntimeBoss.ScaleToDifficulty` `0x1727798` with `HeroGroupSeating.NumPlayers`                                                                           |
| Difficulty levels | Four: **0.2, 0.7, 1.2, 1.5** (`new decimal(2, 0, 0, false, 1)` and so on). The difficulty button with index _i_ stores `DifficultiesDecimal[i]` in `HeroGroup.Difficulty`                                                                                                                                                                                      | `DataInstaller` static constructor `0x164cdbc`; `DifficultySetter.OnButtonClick` `0x16f5aec`                                                                                                              |
| Attack strength   | The attack's multiplier is multiplied by `_scaleBase + _scaleDifficultyFactor × difficulty`                                                                                                                                                                                                                                                                    | `RuntimeBossAttack.ScaleDifficulty` `0x1727b34`                                                                                                                                                           |
| Shield strength   | The shield's scale is set to `_scaleBase + _scaleDifficultyFactor × difficulty`, then the shield is reset                                                                                                                                                                                                                                                      | `RuntimeBossShield.ScaleDifficulty` `0x1727bfc`                                                                                                                                                           |
| Drawing attacks   | A **shuffled deck**. Candidates are the unused attacks (`_attacksUnused`) that are enabled, not held by another player right now, and in the optional filter. The first candidate moves to `_attacksUsed`. With no candidate left, the used pile goes back into the unused list, which is shuffled (`ListExtensions.Shuffle`), and the draw is tried once more | `RuntimeBoss.GetNextAttack` `0x1728fd8`                                                                                                                                                                   |
| Drawing shields   | Same two-pile pattern (`_shieldsUnused`, `_shieldsUsed`)                                                                                                                                                                                                                                                                                                       | `RuntimeBoss.DrawNextShield`, fields of `RuntimeBoss`                                                                                                                                                     |
| Attack amount     | `(written value + _dynamicAdd + _staticAdd) × _dynamicMul × _staticMul`; difficulty goes into `_staticMul`                                                                                                                                                                                                                                                     | `RuntimeBossAttack.get_Amount` `0x172b620`, `get_ExactAmount` `0x1730e0c`                                                                                                                                 |
| Enrage            | From `_enrageRound` on, each planned attack gets `_dynamicAdd += 1 + _enrageGain × (round − _enrageRound + 1)`: +1 that grows by `_enrageGain` each round, added before the difficulty multiplier. A `ModifyEnrage` trigger action can change the round and gain, or enrage at once                                                                            | `BossVariant.GetEnrageGain` `0x16889f8` (raw instructions read); `RuntimeBoss.<PlanAttacks>b__1` `0x172e3e4`; `RuntimeBossAttack.<GainForEnrage>b__0` `0x17329f4`; `RuntimeBoss.ChangeEnrage` `0x1728ed4` |
| Fear              | After enrage, each planned attack is lowered by the boss's `Fear`                                                                                                                                                                                                                                                                                              | `RuntimeBossAttack.ReduceForFear`, called from `RuntimeBoss.<PlanAttacks>b__1`                                                                                                                            |

What this means in play: boss life grows by `_lifePointsPerPlayer` for each player. No attack comes
back until every attack has been drawn once, and two heroes never hold the same attack at the same
time.

Type GUIDs: 22 types carry a `[SerializedType("{GUID}")]` attribute (21 enums plus
`ContextCardId`) and two interfaces an `[IdentifyedType("{GUID}")]` attribute (`IValue`,
`ICondition`). Every other class passes its GUID as a string to the base constructor of its nested
`Serializer` (for example `CardPlayedTrigger.Serializer` at `0x169127c` loads
`{86049C41-62C9-41AD-AC42-B00C38B34E84}`). A scan of the whole code section for loads of GUID
string literals found 160 such GUIDs. Together they name all 107 types in `GameData`
([GAMEDATA-TYPES.md](GAMEDATA-TYPES.md)).

How the scan resolves a string literal: an `adrp` + `ldr` pair loads a GOT slot, the slot's
`R_AARCH64_RELATIVE` relocation points to a metadata-usage word, and that word is
`(5 << 29) | (index << 1) | 1` for string literal _index_ in `global-metadata.dat`.

The type table, from `TypeSerializerRepository.GetTypeSerializer` (`0x1749510`): a byte other than
`*` is followed by a GUID, whose factory is looked up and appended to the table before the factory
reads anything else. `*` is followed by a uint16 table index. With this rule all 23,163 type
references in `GameData` point inside the 107-entry table; with the earlier `BB`-only rule, 479 point
past its end.

### 5.7 Boss settings across the original's bosses: confirmed

The numeric settings of all **23 boss records** (`BossVariant`) in `GameData.decompressed.bin` of
app version 2.0.1213: 11 base-game bosses, 5 Elite variants, 5 expansion bosses and 2 event bosses.
Lava Phoenix is one record; its phases come from triggers. This is documentation of the original's
rules and ranges, not content for our app.

**Method.** A scratch parser (kept outside the repo) finds every `BossVariant` by its type
reference (table index 70, see [GAMEDATA-TYPES.md](GAMEDATA-TYPES.md)) followed by the header
`"` 25 25, and reads the fields in the order the native writer writes them. The order comes from
each class's `Serializer.WriteInitializationDataTypedWithoutVersion` in `libil2cpp.so` 2.0.1216
(zword decompile; the object field offsets it reads are matched to the field names from Cpp2IL):

| Class             | Writer (address) | Field order as written                                                                                                                                                                                                                                          |
| ----------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BossVariant` v25 | `0x1689494`      | `_id` (GUID), `_nameLocaKey`, `_baseLifePoints` (int32), `_lifePointsPerPlayer`, `_difficultyMultiplier`, `_difficultyMultiplierOffset` (decimals), `_minStars` (byte), `_attacks`, `_shields`, `_enrageGain` (float32), `_enrageRound` (int32), `_triggers`, … |
| `BossAttack` v9   | `0x168056c`      | `_nameLocaKey`, `_valueSlot`, `_kind` (int32), `_enabled`, `_secret`, `_effects`, `_id`, `_scaleBase`, `_scaleDifficultyFactor`, `_nullAttack`                                                                                                                  |
| `BossShield` v11  | `0x1684e54`      | `_valueSlot`, `_hidden`, `_enabled`, `_visualKey` (int32), `_id`, `_persistent`, `_validAttackKinds`, `_discardOverkill`, `_scaleBase`, `_scaleDifficultyFactor`                                                                                                |

Encoding details learned on the way: an object list is `"` + int32 count; an enum list
(`_validAttackKinds`) is `"` + int32 3 + int32 count, each item a type reference plus an int32. A
value slot is `"` + int32 2 + two bytes (always `00 00` here) + the typed value. Booleans are one
byte. `_enrageGain` is not visible in the decompiled writer (it is passed in a float register),
but the bytes confirm it: 4 bytes of float32 and an int32 sit between the shield list and the
trigger list (`"` + count) in all 23 records.

**Validation.** Mr. Puppet (record at 106811) gives `_baseLifePoints` 0 at 106876,
`_lifePointsPerPlayer` 24 at 106880 (the "24" of §5.5), multiplier 0 and offset 1.0 at 106912,
attack values 4, 5, 5, 6, 4, 5, 5, 6 and shield values 3, 5, 7, matching §5.5. For every attack and
shield the parser ends exactly where the next record starts, and every shield value expression ends
exactly where the shield's fixed fields begin (153 of 153).

**Ranges** (23 bosses, 204 attacks, 153 shields; "life at 0.7" uses the §5.6 formula at the second
difficulty level):

| Setting                         | Min  | Typical                       | Max  | Notes                                                                                 |
| ------------------------------- | ---- | ----------------------------- | ---- | ------------------------------------------------------------------------------------- |
| `_baseLifePoints`               | −15  | −5 (median); 0 in 6 bosses    | 5    | Mostly zero or negative: a correction to players × per player                         |
| `_lifePointsPerPlayer`          | 12   | 29 (median)                   | 105  | 105 is Jelly; next highest 75                                                         |
| `_difficultyMultiplier`         | 0    | 0.25 (median), 0.3 most often | 1    | 0 only for Mr. Puppet (life ignores difficulty); 1 only for Madame Voodoo             |
| `_difficultyMultiplierOffset`   | 0.9  | 0.9 (21 bosses)               | 1.0  | 1.0 for Mr. Puppet and Magosaurus Hex                                                 |
| Life, 1 player, difficulty 0.7  | 1    | 33 (median)                   | 100  |                                                                                       |
| Life, 4 players, difficulty 0.7 | 38   | 142 (median)                  | 450  |                                                                                       |
| `_enrageRound`                  | 2    | 5 (13 bosses)                 | 8    |                                                                                       |
| `_enrageGain`                   | 0    | 0.4 (18 bosses)               | 0.4  | 0.3 twice, 0.35 and 0.2 once, 0 once (Bombossa)                                       |
| Attacks per boss                | 4    | 8                             | 24   | Usually 4 start enabled (20 bosses); the rest are switched on by triggers             |
| Attack value (constant)         | 1    | 6 (median)                    | 12   | All 204 attack values are constants                                                   |
| Attack `_scaleBase`             | 0.65 | 0.8 (186 of 204)              | 1.0  | Also 0.65, 0.7, 0.725; 1.0 only for Mr. Puppet's 8 attacks                            |
| Attack `_scaleDifficultyFactor` | 0    | 0.225 (170 of 204)            | 0.35 | Other values: 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.33                                   |
| Shields per boss                | 3    | 6                             | 12   |                                                                                       |
| Shield `_scaleBase`             | 0.8  | 0.8 (148 of 153)              | 1.0  | 0.83 twice; 1.0 for Mr. Puppet's three constant shields                               |
| Shield `_scaleDifficultyFactor` | 0    | 0.225 (147 of 153)            | 0.6  | 0.6 for three Elite Aether Dragon shields                                             |
| Shield value                    | —    | players × 1–2 (see below)     | —    | 135 of 153 depend on the player count, 17 are constants (0–12), 1 uses context key 11 |

Attack kinds (`AttackKinds`: Melee 0, Range 1, Magic 2): 123 melee, 37 ranged, 44 magic. 161 of 204
attacks carry one effect, 43 none. 9 attacks are `_secret`, 4 are `_nullAttack` (all in The
Eggsecutor).

**Shield values are formulas.** Most shield value slots hold an expression tree rather than a
constant: `DecimalBinaryOperator` (operators Add 1, Substract 2, Multiply 3, Divide 4, Modulus 5,
Min 6, Max 7) over `ConstDecimalValue` and `ContextValue` with key 21 (`DataKeys.NumberOfPlayers`),
often wrapped in `TruncateDecimalPrecision` with precision 0. Read per shield, the factor per player
is 0 to 5.5, median 1.67; the most common factors are 1, 1.5 and 2 (21 shields each), then 3 (12)
and 0.5 (10). Six shields add a constant (Crabantula players + 2 to + 4; Jelly ±1–2). The Prince
and Soul Huntress write it as value × (players × 0.25). The difficulty scale (above) then multiplies
the result.

**`_persistent` and `_discardOverkill`.** The default of both is **false**: the `BossShield`
constructor (`0x1683bb0`) stores 0 in `_persistent` (`strb wzr, [x19, #0x38]`) and writes the
halfword 1 at offset 0x19, which sets `_enabled` = true and `_discardOverkill` = false. The same
constructor sets the shield scale to 0.8 and 0.225 (`new decimal(8, …, scale 1)`,
`new decimal(225, …, scale 3)`); the `BossAttack` constructor (`0x167ee84`) sets the same two
values. In the data:

| Flag               | Set on            | Bosses                                                                                                   |
| ------------------ | ----------------- | -------------------------------------------------------------------------------------------------------- |
| `_persistent`      | 27 of 153 shields | Stone Golem 4/4, Elite Stone Golem 4/4, Magmaros 6/9, Magosaurus Hex 6/6, The Eggsecutor 4/12, Jelly 3/5 |
| `_discardOverkill` | 20 of 153 shields | Madame Voodoo 8/12, Magmaros 6/9, Jelly 3/5, Magosaurus Hex 3/6                                          |
| both               | 12 shields        | Magmaros 6, Jelly 3, Magosaurus Hex 3                                                                    |

So 17 of 23 bosses use neither flag. `get_Persistent` (`0x1683f14`) returns `_overridePersistent`
when that nullable is set (by `SetOverridePersistent`, e.g. from a trigger), otherwise
`_persistent`.

**Per boss** (record offset = position of the `B` before the type reference; life columns use the
§5.6 formula):

| Boss                    | Record | Base | Per player | Mult  | Offset | Life 1p / 4p at 0.7 | Enrage round | Enrage gain | Attacks (enabled) | Attack values | Shields (enabled) | Persistent | Discard overkill |
| ----------------------- | ------ | ---- | ---------- | ----- | ------ | ------------------- | ------------ | ----------- | ----------------- | ------------- | ----------------- | ---------- | ---------------- |
| Mr. Puppet              | 106811 | 0    | 24         | 0     | 1      | 24 / 96             | 3            | 0.4         | 8 (4)             | 4–6           | 6 (3)             | 0          | 0                |
| The Prince              | 111572 | −5   | 29         | 0.1   | 0.9    | 23 / 108            | 5            | 0.4         | 12 (4)            | 3–7           | 8 (4)             | 0          | 0                |
| Soul Huntress           | 125952 | −5   | 14         | 0.1   | 0.9    | 9 / 49              | 5            | 0.3         | 6 (4)             | 3–7           | 6 (4)             | 0          | 0                |
| Aether Dragon           | 135397 | −5   | 38         | 0.15  | 0.9    | 33 / 148            | 5            | 0.4         | 8 (4)             | 4–8           | 6 (3)             | 0          | 0                |
| Stone Golem             | 153633 | −7   | 28         | 0.2   | 0.9    | 22 / 109            | 5            | 0.4         | 5 (5)             | 3–6           | 4 (4)             | 4          | 0                |
| Three-Headed Ogre       | 165051 | 5    | 48         | 0.2   | 0.9    | 55 / 205            | 6            | 0.4         | 24 (4)            | 2–9           | 9 (3)             | 0          | 0                |
| Tentacolossus           | 198309 | −7   | 20         | 0.25  | 0.9    | 14 / 78             | 3            | 0.35        | 6 (0)             | 9–10          | 6 (3)             | 0          | 0                |
| Magmaros                | 373696 | −5   | 28         | 0.35  | 0.9    | 26 / 123            | 5            | 0.4         | 10 (4)            | 4–8           | 9 (6)             | 6          | 6                |
| Bombossa                | 408092 | 0    | 22         | 0.25  | 0.9    | 24 / 95             | 7            | 0           | 16 (4)            | 1–8           | 7 (3)             | 0          | 0                |
| Jelly                   | 485773 | −15  | 105        | 0.3   | 0.9    | 100 / 450           | 6            | 0.4         | 4 (4)             | 7–8           | 5 (3)             | 3          | 3                |
| Madame Voodoo           | 504947 | −8   | 15         | 1     | 0.9    | 11 / 83             | 6            | 0.4         | 8 (4)             | 6–11          | 12 (8)            | 0          | 8                |
| The Elite Prince        | 542866 | 0    | 55         | 0.3   | 0.9    | 61 / 244            | 5            | 0.4         | 10 (4)            | 7–10          | 8 (4)             | 0          | 0                |
| Elite Soul Huntress     | 554811 | 0    | 31         | 0.35  | 0.9    | 35 / 142            | 5            | 0.3         | 6 (4)             | 6–10          | 6 (4)             | 0          | 0                |
| Elite Aether Dragon     | 565368 | −10  | 55         | 0.3   | 0.9    | 50 / 233            | 5            | 0.4         | 8 (4)             | 7–11          | 6 (3)             | 0          | 0                |
| Elite Stone Golem       | 582562 | −10  | 41         | 0.3   | 0.9    | 34 / 171            | 5            | 0.4         | 5 (5)             | 5–8           | 4 (4)             | 4          | 0                |
| Three-Headed Elite Ogre | 597040 | −10  | 68         | 0.3   | 0.9    | 64 / 291            | 6            | 0.4         | 24 (4)            | 4–10          | 9 (3)             | 0          | 0                |
| Monstrosia              | 630528 | −3   | 28         | 0.175 | 0.9    | 26 / 111            | 5            | 0.4         | 4 (4)             | 2–5           | 3 (3)             | 0          | 0                |
| Crabantula              | 651757 | −5   | 41         | 0.15  | 0.9    | 36 / 160            | 4            | 0.4         | 4 (4)             | 3–7           | 4 (4)             | 0          | 0                |
| Magosaurus Hex          | 674152 | 0    | 29         | 0.4   | 1      | 37 / 148            | 5            | 0.4         | 4 (4)             | 5–11          | 6 (3)             | 6          | 3                |
| Wood Muncher            | 698594 | −10  | 75         | 0.25  | 0.9    | 70 / 312            | 8            | 0.2         | 8 (4)             | 4–9           | 4 (3)             | 0          | 0                |
| Lava Phoenix            | 731946 | −8   | 17         | 0.35  | 0.9    | 10 / 69             | 2            | 0.4         | 12 (4)            | 3–9           | 9 (3)             | 0          | 0                |
| Grumpybeard             | 770622 | 0    | 53         | 0.15  | 0.9    | 53 / 213            | 5            | 0.4         | 4 (4)             | 8–12          | 4 (3)             | 0          | 0                |
| The Eggsecutor          | 781608 | −11  | 12         | 0.2   | 0.9    | 1 / 38              | 5            | 0.4         | 8 (4)             | 5–12          | 12 (4)            | 4          | 0                |

**Not decoded:**

- The rounding mode of `TruncateDecimalPrecision` (`Round`, `Truncate`, `Floor` or `Ceiling`).
  After the int32 precision come 5 bytes that do not follow the type-reference rule of §5.2: in 70
  shields `42 86 12 00 00`, in 2 `42 b4 16 00 00`, once `22 00 00 00 00` and once
  `22 02 00 00 00`. Their length is certain (the parse lands on the next field every time), their
  meaning is not.
- The two bytes after a value slot's `"` + int32 2 (always `00 00` here).
- Nothing after `_enrageRound` (triggers, stars, texts, event dates) was parsed. Attack effects are
  now read field by field in §5.8.
- Three Mr. Puppet shields hold the constant 0; whether a trigger sets them later was not checked.
- Why The Eggsecutor has 1 life point for one player at difficulty 0.7 (−11 + 12 = 1): the data
  says so; whether the app allows one player for this event boss was not checked.

### 5.8 Boss attack effects: confirmed

What the original's boss attack effects are and what the app does with them at run time. Data:
the same 204 attacks of `GameData.decompressed.bin` (app 2.0.1213) as in §5.7. Code: `libil2cpp.so`
2.0.1216, read with zword (addresses as in §5.6). Texts the players see: English `MainLoca`. This is
documentation of the original's rules, not content for our app. Each statement is marked
**confirmed** (read from code or bytes) or **inferred** (from names or texts only).

**Method.** A scratch parser (outside the repo) finds every `BossAttack` by its type reference
(index 71) plus the header `"` 9 9 and reads the §5.7 field order. It finds exactly 204 attacks;
each one ends where the next begins, except at the 22 boss boundaries. Effects are read in the
order their native writers write them:

| Class                       | Version         | Writer (address)           | Fields as written                                                                               |
| --------------------------- | --------------- | -------------------------- | ----------------------------------------------------------------------------------------------- |
| `BossAttackEffectGeneral`   | 3 (`0x1682cd4`) | `0x1682cdc`                | `_valueSlot` (IValue, object offset 0x18), `_hidden` (byte, 0x20), `_effect` (int32 enum, 0x24) |
| `BossAttackEffectExplosion` | 1 (`0x1682140`) | `0x1682148` (a bare `ret`) | none                                                                                            |

So the write order is not the declaration order listed in §5.3. Example: Mr. Puppet's first Toxic
Spin effect starts at 107611 (type GUID `D891AA02`), its value is the constant 2 (decimal at
107658), `_hidden` is 0 at 107674 and `_effect` is 0 (Poison) at 107675; the attack's `_id` follows
at 107679.

`BossAttackEffectExplosion` has **no fields**: its `Key` returns 5 (`mov w0, #5` at `0x1681fcc`),
`Hidden` returns false (`0x1681fd4`), `GetAmount` returns 1 (`0x1681fe0`) and `GetIngameLocaKey`
returns null (`0x1681fe8`). Confirmed.

Two expression encodings needed for effect values (they refine §5.7): `DecimalBinaryOperator` is
`"` 1 1, then the 8 bytes `02 00 00 00 02 00 00 00` (in all 1,536 instances in the file), two value
slots, then the int32 operator. `TruncateDecimalPrecision` is `"` 2 2, an int32 2, one value slot,
the int32 precision and the 5 unexplained bytes of §5.7.

**Effects in the data** (161 of 204 attacks carry exactly one effect: 149 `General`, 12
`Explosion`; 43 carry none; no attack carries two):

| Key (value)           | Attacks | Values                         | Bosses                                                                                                                                                                                                                                                 | `_hidden` |
| --------------------- | ------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| Poison (0)            | 47      | 1 ×21, 2 ×20, 3 ×5, formula ×1 | 14: Mr. Puppet 4, The Prince 8, The Elite Prince 8, Three-Headed Ogre 6, Three-Headed Elite Ogre 6, Soul Huntress 2, Elite Soul Huntress 2, Elite Aether Dragon 2, Tentacolossus 2, Jelly 2, Crabantula 2, Monstrosia 1, Lava Phoenix 1, Grumpybeard 1 | 2         |
| Fear = Panic (1)      | 20      | 1 ×17, 2 ×3                    | 8: Aether Dragon 4, Elite Aether Dragon 4, Three-Headed Ogre 4, Three-Headed Elite Ogre 4, Monstrosia 1, Magosaurus Hex 1, Lava Phoenix 1, Grumpybeard 1                                                                                               | 0         |
| Paralysis (2)         | 15      | 1 ×8, 2 ×6, formula ×1         | 6: Stone Golem 5, Elite Stone Golem 5, Elite Aether Dragon 2, Monstrosia 1, Crabantula 1, Magosaurus Hex 1                                                                                                                                             | 1         |
| Curse (3)             | 28      | 1 ×19, 2 ×8, formula ×1        | 10: Three-Headed Ogre 6, Three-Headed Elite Ogre 6, Soul Huntress 3, Elite Soul Huntress 3, Tentacolossus 2, Madame Voodoo 2, Magosaurus Hex 2, Lava Phoenix 2, Crabantula 1, Grumpybeard 1                                                            | 1         |
| Fire (4)              | 13      | 1 ×8, 2 ×3, formula ×2         | 2: Magmaros 10, Lava Phoenix 3                                                                                                                                                                                                                         | 0         |
| Explosion (5)         | 12      | none (fixed text)              | 1: Bombossa 12 (of its 16 attacks)                                                                                                                                                                                                                     | 0         |
| Slime (6)             | 3       | 1 ×2, 2 ×1                     | 2: Jelly 2, Madame Voodoo 1                                                                                                                                                                                                                            | 0         |
| ImmediateCurse (7)    | 2       | 1                              | 1: Madame Voodoo                                                                                                                                                                                                                                       | 0         |
| StealPlayerAction (8) | 2       | 1                              | 1: Madame Voodoo (both attacks are `_secret`)                                                                                                                                                                                                          | 0         |
| HealBoss (9)          | 2       | 2, 3                           | 1: Tentacolossus                                                                                                                                                                                                                                       | 0         |
| ColorSplash (10)      | 8       | 2                              | 1: The Eggsecutor (all 8 attacks; 4 are `_nullAttack`)                                                                                                                                                                                                 | 0         |
| Vines (11)            | 1       | 1                              | 1: Monstrosia                                                                                                                                                                                                                                          | 0         |
| DrawCards (12)        | 0       | —                              | —                                                                                                                                                                                                                                                      | —         |
| DropTokens (13)       | 0       | —                              | —                                                                                                                                                                                                                                                      | —         |
| Heal (14)             | 0       | —                              | —                                                                                                                                                                                                                                                      | —         |
| ShotgunPellets (15)   | 8       | formulas only                  | 1: Wood Muncher (all 8 attacks)                                                                                                                                                                                                                        | 0         |

First effect offsets per key, for checking: Poison 107611, Fear 135597, Paralysis 153841, Curse
126160, Fire 373897, Explosion 408433, Slime 485969, ImmediateCurse 505903, StealPlayerAction
506308, HealBoss 199340, ColorSplash 781814, Vines 631323, ShotgunPellets 698800.

**Formula values.** 13 effect values are expressions over `ContextValue` key 40
(`DataKeys.Difficulty`), each wrapped in `TruncateDecimalPrecision` with precision 0 (d = 0.2, 0.7,
1.2 or 1.5, §5.6):

| Boss         | Effect         | Expression (count)                                              | Raw value at d = 0.2 / 0.7 / 1.2 / 1.5          | Effect offsets                            |
| ------------ | -------------- | --------------------------------------------------------------- | ----------------------------------------------- | ----------------------------------------- |
| Crabantula   | Paralysis      | d − 0.7 (1)                                                     | −0.5 / 0 / 0.5 / 0.8                            | 651965                                    |
| Crabantula   | Curse          | d − 0.7 (1)                                                     | −0.5 / 0 / 0.5 / 0.8                            | 652801                                    |
| Crabantula   | Poison         | 1.2 × d − 0.4 (1)                                               | −0.16 / 0.44 / 1.04 / 1.4                       | 652251                                    |
| Wood Muncher | ShotgunPellets | 1.5 × d − 0.8 (2), d (2), 0.7 × d − 0.24 (2), 0.6 × d − 0.4 (2) | e.g. 1.5 × d − 0.8: −0.5 / 0.25 / 1.0 / 1.45    | 698800, 699154, 699374, 699729, 700085, … |
| Lava Phoenix | Fire           | d + 1 (1), d (1)                                                | 1.2 / 1.7 / 2.2 / 2.5 and 0.2 / 0.7 / 1.2 / 1.5 | 732487, 732775                            |

The whole number the app uses depends on the rounding mode of `TruncateDecimalPrecision`, which is
still not decoded (open question 7). The two plain `d` and `d + 1` forms carry the 5-byte tail
`42 b4 16 00 00`; all others carry `42 86 12 00 00`. A plain `d` would be 0 at every difficulty
under truncation or flooring, so those two forms most likely use another mode (inferred). Either
way these effects are small or absent at low difficulty and grow at high difficulty.

**`_hidden`.** Set on 4 effects, all on Crabantula's 4 attacks, which are also its 4 `_secret`
attacks (attack offsets 651868, 652157, 652511, 652708): Paralysis (formula), Poison (formula),
Poison 1 and Curse (formula).

**`_secret`.** 9 attacks: Aether Dragon 1 and Elite Aether Dragon 1 (Fear 1 each), Madame Voodoo 2
(both StealPlayerAction), Crabantula 4 (all its attacks) and Grumpybeard 1 (value 12, no effect).

**`_nullAttack`.** 4 attacks, all The Eggsecutor's (values 7, 9, 10, 12, each ColorSplash 2,
enabled at the start). Its other 4 attacks (values 5–7, also ColorSplash 2) start disabled.

#### What the app does when an attack hits: confirmed

The attack is resolved in `RuntimePlayer.<>c__DisplayClass28_1.<ResolveAttack>b__1` (`0x170b608`):

1. Nothing happens for a dead hero (`RuntimePlayer._dead` at +0x50, tested at `0x170b814`).
2. For each effect of the planned attack whose amount is **not 0** (`0x170b9bc`–`0x170b9c0`), the
   hero's effect processors (`RuntimePlayer._effectProcessors`, +0x48) are asked in turn
   `Handles(effect)`. The first that answers yes is asked for `GetAttackTextComponent`. A text
   component is added to the attack message; if it returns null, its `Handle` runs instead and
   queues a separate action (`0x170ba80`–`0x170bc4c`).
3. For a **Curse** (key 3, not ImmediateCurse) the game context flag `Flag_Has_Curse` is set to the
   current round (`DataKeys.Round`, 18) (`0x170bc5c`–`0x170bcec`). Boss triggers in `GameData`
   read this flag (the string appears first at offset 130110).
4. The message is `Ingame_BossAttackFormat` (attack name above a text). The text is
   `Ingame_PlayerGetsDamage_NULL_Effects_<n>` for a null attack, `…_1_Effects_<n>` when the amount
   is 1, otherwise `…_Effects_<n>`, where _n_ is the number of text components (`0x170c1c4`–
   `0x170c394`). English: _"{hero}, lose {amount} health points and take {A}, {B} and {C}."_
   `MainLoca` has these for n = 0–4; since no attack has two effects, n is 0 or 1 in practice.
5. If the attack amount is at least 1, a further action carries the attack's id, amount, name key,
   the hero's class and race keys, and the first effect's type and amount (`DataKeys` 65, 7, 68,
   82, 83, 94, 95; `0x170c540`–`0x170c874`). That this feeds `BossAttackResolved` triggers is
   inferred.

The four processors:

| Processor (`Handles` address)                           | Handles keys       | Text component                                                                                                                        | `Handle` (separate action)                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BossAttackGeneralProcessor` (`0x1734898`)              | all except 5, 8, 9 | `0x1734c1c`: `Ingame_PlayerGetsDamage_Effects_Component_<Key>_1` or `_n` with the amount; **null for DrawCards, DropTokens and Heal** | `0x173490c`: nothing if the amount is ≤ 0; otherwise an OK message `Ingame_PlayerTake<Key>_1/_n` (prefix built by `BossAttackEffectGeneral.GetIngameLocaKey`, `0x1682950`) with hero name and amount; for Curse sets `Flag_Has_Curse`; adds the amount to the game context counter `Internal_Counter_Effect_<Key>` |
| `BossAttackExplosionProcessor` (`0x173479c`)            | 5                  | none (`0x1734888` returns null)                                                                                                       | `0x17347cc`: OK message `Ingame_Explosion`                                                                                                                                                                                                                                                                         |
| `BossAttackEffectStealActionProcessor` (`0x17344e8`)    | 8                  | none (`0x17345e4` returns null)                                                                                                       | `0x1734518`: `RuntimeGame.ChangePlayerActionsNextRound(hero, −1)`, then message `Ingame_BossAttackEffect_StealAction`                                                                                                                                                                                              |
| `BossAttackEffectHealBossActionProcessor` (`0x17345f4`) | 9                  | none (`0x173478c` returns null)                                                                                                       | `0x1734624`: message `Ingame_BossAttackEffect_HealBoss` with the amount, then `RuntimeBoss.ImmediateDamage(−amount)`                                                                                                                                                                                               |

(String literals were resolved from the GOT slots the code loads, the same way as in §5.6.)

**Effect amount.** `RuntimeBossAttackEffect.Reset` (`0x1730ff0`) stores `(byte)GetAmount(context)`,
so a formula is evaluated with the current context each time the attack is reset, which happens
when it is drawn (§5.6). `get_Amount` (`0x1732c04`) is
`round((value + _dynamicAdd + _staticAdd) × _dynamicMul × _staticMul)` with half to even, like the
attack. The constructor (`0x1732b1c`) sets the multipliers to 1.0, and nothing in difficulty or
enrage touches them: `RuntimeBossAttack.ScaleDifficulty` (`0x1727b34`) writes only the attack's own
`_staticMul` (+0x34), and enrage only adds to the attack's `_dynamicAdd` (§5.6). So **effect
amounts do not scale with difficulty or enrage**; only the 13 formula values above depend on
difficulty. Triggers can still change effects through the `ModifyPlayersBossAttackValue` action
(fields `_modifyEffectValues`, `_changeEffect` + `_newEffect`, `_makeEffectsHidden`,
`_makeEffectsObvious`; how often the data uses them was not counted).

**Each effect at run time.** "App" is confirmed from the code above; "Player" quotes the texts the
app shows (English `MainLoca`); the physical rules behind them are in the rulebook.

| Effect            | App                                                                                              | Player (text shown)                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Poison            | part of the attack sentence                                                                      | "1 Poison token" / "{n} Poison tokens"                                                                                                                     |
| Fear              | part of the attack sentence                                                                      | "Panic token(s)"                                                                                                                                           |
| Paralysis         | part of the attack sentence                                                                      | "Paralysis token(s)"                                                                                                                                       |
| Curse             | part of the attack sentence; sets `Flag_Has_Curse` to the round                                  | "1 Curse" / "{n} Curses"; the separate text (not used on attacks) says to place it face-down next to the Hero card                                         |
| Fire              | part of the attack sentence                                                                      | "Fire token(s)"                                                                                                                                            |
| Explosion         | a **separate message** after the attack sentence; no value, no fields                            | "Explosion: lose 3 health points and discard 1 random hand card" (fixed text)                                                                              |
| Slime             | part of the attack sentence                                                                      | "1 Slime card" / "{n} Slime cards". Scanning a Slime card later shows: return it to the Slime pile and move 2 cards from the Lost pile to the discard pile |
| ImmediateCurse    | part of the attack sentence; does **not** set `Flag_Has_Curse`                                   | "1 Curse that you must resolve immediately"                                                                                                                |
| StealPlayerAction | a separate message; the hero gets **one fewer action next round**, always −1 whatever the amount | "Exhaustion: {hero}, you have one less Action in the next round."                                                                                          |
| HealBoss          | a separate message; the boss **gains life** equal to the amount                                  | "Healing: The Boss gains {n} life."                                                                                                                        |
| ColorSplash       | part of the attack sentence; the app does not pick a token (no random call in the processor)     | "{n} random status tokens" (who picks at random is left to the players: inferred)                                                                          |
| Vines             | part of the attack sentence                                                                      | "Vine token(s)"; in phase 5: "Each Hero loses {n} health points per Vine token" (`Ingame_PlayersResolveVines`)                                             |
| DrawCards         | a separate message; adds to `Internal_Counter_Effect_DrawCards`                                  | "{hero}, you may draw {n} Cards." (unused by any attack)                                                                                                   |
| DropTokens        | a separate message; adds to its counter                                                          | "{hero}, remove {n} of your Status tokens." (unused)                                                                                                       |
| Heal              | a separate message; adds to its counter                                                          | "{hero}, you gain {n} health points." (unused)                                                                                                             |
| ShotgunPellets    | part of the attack sentence                                                                      | "{n} Scrap Bullets"; Wood Muncher's special rules set up a common supply of 4 Scrap Bullets per player                                                     |

So Poison, Fear, Paralysis, Curse, Fire, Slime, ImmediateCurse, ColorSplash, Vines and
ShotgunPellets are only instructions inside the attack sentence: the app does not track hero
tokens (inferred from the absence of any token state in the processors). Only StealPlayerAction and
HealBoss change game state, and Explosion is a fixed extra instruction. DrawCards, DropTokens and
Heal are helpful effects the engine supports but no boss attack uses in 2.0.1213. The counter
`Internal_Counter_Effect_` does not appear by name in `GameData`.

**`_secret` and `_hidden`: confirmed as "number hidden until it hits".** `BossAttackView`'s
`<SetText>` (`0x16f0a94`) and `<Count>` (`0x16f0958`) call `RuntimeBossAttack.get_Secret` and show
`?` instead of the attack value. `BossAttackEffectView`'s `<Count>` and `<CountUp>` (`0x16efd94`,
`0x16efed8`, `0x16eff3c`) do the same with `RuntimeBossAttackEffect.get_Hidden` for the effect's
number. A scan of every `BL`/`B` in the code section finds no other caller of either getter, and
`ResolveAttack` checks neither, so the attack message shows the real numbers when the attack hits.
Both can be overridden at run time (`_overrideSecret` in `RuntimeBossAttack` +0x58 and
`RuntimeBossAttackEffect` +0x44) by `ModifyPlayersBossAttackValue` (`_makeAttackHidden`,
`_makeAttackObvious`, `_makeEffectsHidden`, `_makeEffectsObvious`); `RuntimeBossAttackEffect.Reset`
clears the effect's override (`strh wzr` at `0x1731060`). That the effect icon itself stays visible
is inferred (`BossAttackEffectView` holds a sprite config keyed by effect).

**`_nullAttack`: refuted as "does nothing".** A null attack deals **no damage but still gives its
effects**. `get_NullAttack` is called only from `ResolveAttack` (`0x170c1c4`, by the same `BL`
scan), where it selects the text `Ingame_PlayerGetsDamage_NULL_Effects_1`: _"{hero}, did you really
think the egg could hurt you? You don't lose any health points. Regardless, take {effect}."_ The
effect components are built as for any attack, and the attack amount is still computed and passed
on in step 5. `ModifyPlayersBossAttackValue` can switch it on or off (`_makeNullAttack`,
`_makeNotNullAttack`). In the data this is The Eggsecutor's egg phase: 4 attacks that only give 2
random status tokens.

**Attack kind: no run-time use found.** `RuntimeBossAttack`, the run-time wrapper, has no kind
member; the `BL`/`B` scan finds no call to `BossAttack.get_Kind` (`0x167f3e8`); `BossAttackView`
has no kind field; `BossAttackResolvedTrigger` has no kind filter. At run time attack kinds matter
for player attacks against shields (`BossShield._validAttackKinds`, `IsValid`) and in player-card
triggers (`CardElementExecutedTrigger._kind`, `EnDisableAttackSlotAction._kind`). A direct read of
the field at `BossAttack`+0x20 elsewhere cannot be ruled out by a call scan, so for boss attacks
the kind is most likely an editor label only (inferred).

**How attacks are switched on later.** By the trigger action `EnDisableShieldOrAttack`
(`TriggerActionTypes` 2, type index 75). As written: `"` 2 2, an int32 (2 in all instances), a
list of target ids (each a typed GUID) and the `_enable` byte. `GameData` holds 499 of them: 272
name attacks (133 enable, 139 disable), 225 name only other ids (shields) and 2 name both. Every
one of the 114 attacks that start disabled is named by at least one enabling action. The first, at
109816 in Mr. Puppet's triggers, disables his first attack (id `8EA2DBC0-9AD7-4371-85A8-59AB879D02F9`).
Which trigger conditions fire them was not parsed.

**What this could mean for our app** (ideas only):

- An effect can be a small record: type, amount, hidden. Most types are only an instruction in the
  attack text ("lose 5 health points and take 2 Poison tokens"); the app need not track tokens.
- Only a few effects need the app to act: heal the boss, take one action from a hero next round,
  remember that a curse was handed out. Fixed one-off texts like Explosion fit as an extra message.
- Keep effect amounts independent of difficulty and enrage, as the original does. If an effect
  should depend on difficulty, a value per difficulty level is clearer than a formula.
- Leave out an effect whose amount is 0 instead of showing "take 0 tokens".
- A secret attack or hidden effect can show "?" while planned and the real number when it hits.
- A "no damage, effects only" flag is a cheap way to make harmless phases (like an egg or intro).
- A kind on boss attacks is not needed for play; we can drop it or keep it as a label.
- Attacks can stay switched off until a trigger enables them by id, which matches phase changes.

### 5.9 Campaign unlocks (Loot deck and star levels): confirmed

Question: which cards does the original campaign hand out after each boss, and where is that
decided? Short answer: the app keeps only a **star level**. Every card that is unlocked during the
campaign carries its star level, and the win that brings the group to star level _S_ unlocks the
cards with _S_ stars. The physical order behind each STOP card is not in the data. The full list
(ids, names, stars) is kept locally in `work/cards/loot-unlocks.json` (gitignored, publisher
content); this section gives only structure and counts. Offsets are into `GameData.decompressed.bin`
of 2.0.1213, code addresses are zword addresses in `libil2cpp.so` 2.0.1216.

**Decks.** `GameData._decks` (count 15 at offset 29) holds, in this order: 4 Hero decks and 4 Class
decks of 10 cards each (offsets 33–15917), `Deck_Name_Characters` (45 cards, offset 18741), an
internal test deck (27 cards, offset 54416), `Loot` (71 cards, offset 57407) and the 4 expansion
Hero decks (offsets 87984–103827). A deck is `"` 4 4, its name key, an int32 card count, then the
`DeckCard` records.

**`DeckCard` writer** (`0x165c0d0`) order: `_nameLocaKey`, `_elements`, `_id` (uint32), `_goldPrice`
(uint16), `_hideCardNameRenderer`, `_numberOfCardsInDeck` (byte), the four icon-row booleans,
`_suppressPrice`, then `_allowConsecutiveScans`. So the record ends with 14 fixed bytes, and the
`_id` is the first 4 of them. Read this way, the items `extract_cards.py` could not place (§3.3)
have ids too (see §9, question 5). `_numberOfCardsInDeck` is 1 for almost every card; it is 4 for
one starting item and the three expansion location cards and 16 for the Slime card (the rulebook
says 20 Slime cards).

**Star level per card.** The `BonusCard` element (type index 52) has one field of its own,
`_numberStars` (byte; class field at 0x21, writer `0x1660e78`). It is written after the base
element data as `B*` 52, `"` 1 1, int32 1, byte _stars_. All 96 `BonusCard` elements in the file
sit on 93 cards (three items carry two with the same value): all 71 Loot cards and 22 of the 45
Characters cards. No Hero or Class Action card has one.

**Star level per boss.** `BossVariant` has `_minStars` (byte, 0xB8) and `_numStarsWhenDefeated`
(byte, 0xC8). The writer (`0x1689494`) writes `_numStarsWhenDefeated` and then `_roundCountDownStart`
(int32) between `_strategyTextKey` and `_tipsTextKey`, so the byte sits right after the
`BossAbilities_*` key (e.g. 125859 for The Prince, 542602 for Madame Voodoo).

| Boss (campaign order)      | `_minStars` | `_numStarsWhenDefeated` |
| -------------------------- | ----------- | ----------------------- |
| Mr. Puppet (training)      | 0           | 0                       |
| The Prince … Madame Voodoo | 0, 1, … 9   | 1 each                  |
| Elite variants (5)         | 0           | 0                       |
| Expansion bosses 1–4       | 1, 3, 5, 7  | 2 each                  |
| Lava Phoenix               | 9           | 1                       |
| Event bosses (2)           | 3, 5        | 0                       |

So base boss _N_ (The Prince = 1) needs _N_ − 1 stars and its first win raises the group to _N_.
The expansion bosses give two levels each, which matches their win texts ("take the Loot cards of
star level 2 and 3", MainLoca `Ingame_WinScreen_Text_First_Exp1_*`). The base win texts only say
"turn over the next Stop card" (`Ingame_WinScreen_Text_First`), with three custom ones: after the
training fight (read on in the rulebook), after Soul Huntress (open the silver box) and after
Magmaros (open the gold box). The app has no unlock screen for the base campaign; the only
`UnlockScreen_*` key is the expansion paywall.

**Hero and Class upgrades.** `HeroCardElement` (writer `0x166e744`) ends with `_autoReplaceWith`
(GUID of another hero element) and `_numStarsToAutoReplace` (int32). Every starting Hero card points
to its level-2 card at **3** stars and every starting Class card to its level-2 card at **6** stars
(`HeroGroup.ConditionallyReplaceCharactersWithAdvancedCharactersAndViceVersa`). Those level-2 cards
carry the same star marks (3 and 6).

**Counts per stage, base campaign.** Loot = Loot-deck cards with that star (each star level has
exactly 5 base Loot cards). Other = star-marked items and level-2 cards from the Characters deck,
plus one item that sits in the Loot deck at star 3. Physical extras come from the rulebook (pages
9–15) and are not in the data.

| After    | Star | Loot | Other (data)                   | Physical extras (rulebook)                           |
| -------- | ---- | ---- | ------------------------------ | ---------------------------------------------------- |
| Training | 0    | 0    | —                              | remaining Action cards, 2 starting items, Rule cards |
| Boss 1   | 1    | 5    | 1 item                         | 17 Curse cards                                       |
| Boss 2   | 2    | 5    | 1 item                         | silver box opened                                    |
| Boss 3   | 3    | 5    | 4 Hero level-2 cards, 2 items  | —                                                    |
| Boss 4   | 4    | 5    | —                              | —                                                    |
| Boss 5   | 5    | 5    | —                              | "Heroes level 3: more health" (no card in data)      |
| Boss 6   | 6    | 5    | 4 Class level-2 cards          | —                                                    |
| Boss 7   | 7    | 5    | 1 item                         | gold box opened                                      |
| Boss 8   | 8    | 5    | Slime card (16 copies in data) | rulebook: 20 Slime cards                             |
| Boss 9   | 9    | 5    | —                              | an item for boss 10 only (no star-9 card in data)    |
| Boss 10  | 10   | 5    | —                              | (end of campaign; stars 10 are used by Elite bosses) |

Every row matches the rulebook's "New Rules for Boss _N_ + 1" page: the items and level-ups it
introduces are exactly the star-_N_ cards. The other cards of the 71-card Loot deck are 20 cards
added later (ids 456–475, two per star level, ten of them named after the ten base bosses) and the
Characters deck's 9 expansion cards (1 item at star 1, 2 Hero level-2 cards and 1 item at star 3,
3 location cards at star 5, 2 Class level-2 cards at star 6). Whether ids 456–475 are in the base
box, the expansion or a promotion is not in the data.

**Order.** The Loot deck in the data is sorted by star level and, within a level, alphabetically
by the German name key, with ids 456–475 appended. That is editor order, not the order of the
physical sorted deck.

**What the data does not say.**

- Which 4 of the 10 Action cards in each Hero and Class deck are the "remaining" ones handed out
  after the training fight (the rulebook says each starting deck has 6). No card field marks them.
- What is printed on the STOP and instruction cards, the glyph symbols, and the Curse cards (not
  scanned, so not in the data).
- Which box holds ids 456–475.

To fill these in, the user can read off their physical box: the back of each STOP card in order,
the glyph on each Action card of the starting decks, and the box each 456–475 card came in.

### 5.10 Card effects in our card format: confirmed

Question: how much of each card's effect can be read from the data and written in our card format
(`packages/content/src/schemas.ts`)? The converted file is kept locally as
`work/cards/original.cards.json` (gitignored, publisher content); this section gives only the
mapping and counts.

**Records.** 239 `DeckCard` records outside the internal test deck (27 cards). Two of them are
developer cards (a boss-killer cheat card and an untranslated test item) and are left out, so 237
cards are converted: 12 Hero, 12 Class (starting and level 2), 202 Action and 11 Item cards. The
`_id` is the first of the record's 14 fixed tail bytes (§5.9). Read that way, `extract_cards.py`
gets seven ids wrong: it only finds records whose key starts with `Card_Name_`, so it misses the 5
`Promo_*` records and gives their ids to the card before them, and for the last card of a deck it
can pick up an id from the deck trailer or the next deck. Curse cards are not in the data (§5.9).

**Element layout.** Every element starts with its type (`B*` + index), the `"` v v header and an
int32 `1` (base class). Value slots are `"` int32 2, two bytes, then an `IValue` object. Field order
after the base int:

| Element                  | Fields read                                                           | Our effect                                                           |
| ------------------------ | --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `PlainAttack`            | value slot, `_kind` (int32: 0 melee, 1 ranged, 2 magic)               | `attack`                                                             |
| `SupportAttack`          | value slot, `_kind`                                                   | `support`                                                            |
| `Defense`                | value slot                                                            | `protection`                                                         |
| `Haste`                  | `_value` (int32)                                                      | `haste`                                                              |
| `Heal`                   | `_value`, `_allHeroes` (byte)                                         | `heal` (`all` or `chosen`)                                           |
| `DrawCards`              | `_number`, `_allHeroes`, `_currentHero`, …                            | `draw` (`all`, `self` or `chosen`)                                   |
| `GetDamage`              | `_amount`                                                             | `loseHealth`                                                         |
| `ShieldIgnoringDamage`   | value slot                                                            | `bossLosesLife`                                                      |
| `ApplyWeakeningState`    | value slot, list of `WeakeningStates` (0 Paralysis, 1 Fear, 2 Poison) | `poisonBoss` for Poison, otherwise a note                            |
| `RemoveState`            | `_state`, `_allHeroes`, `_anyState`, `_amount`, `_entirely`           | `cureStatus` (`chosen`); every hero or all tokens: a note            |
| `PushOtherPlayer`        | `_numCards`, which-hero question key, play-cards message key          | with a question: `grantAction`; top card: `playTopCard`; else a note |
| `Taunt`                  | none                                                                  | `takeAttack`                                                         |
| `HeroRace` / `HeroClass` | `_id`, adjective key, `_cardsDrawn`, `_life`                          | `hero` / `class` with `handSize` and `health`                        |

Values: `ConstDecimalValue` gives a number, `RandomDecimalRange` (min slot, max slot, step) gives
`{ random }`, `ContextValue` 0x42 gives `{ round: 1 }` and 0x37 `{ bossAttack: 1 }`. Other value
types (operators, runtime values) are worked out by the original app during the fight.
`TriggerActionEffect` messages (`Ingame_*` keys, English from `MainLoca`) are matched against a few
sentence patterns (heal, lose health, draw, remove Status tokens); a message under a condition on
context value 0x38 (damage dealt by the card) becomes `ifDamage`, a heal message in a buff that
waits for the next card becomes `healByNextAttack`, and an "Attack +n" reminder buff becomes
`boostNextAttack`. Everything else is kept as a `note`. `Effect_Description_*` keys have no text in
`MainLoca`: the printed card text is not in the app.

**Checked against the photographed cards.** Of the 88 cards in the user's own card file, 75 come
out identical. The 13 differences: 5 of the 8 starting Hero and Class cards have a different
`_life` in the data than printed (by 1 to 2 points); the "15 health or more" bonus of three cards is
only a yes/no question in the app, so the bonus itself is not in the data; and five cards differ in
the wording of a note, in a Lightning that is only printed, or in one effect the app handles with a
global rule.

**What could only be described.** Of the 133 Action and Item cards not in the user's file, 46 map
fully and 87 keep at least one note: 34 whose effect is only a message text, 30 whose effect lives
in the app's triggers and buffs (bonuses on later cards, totems, delayed effects), 6 with values the
app works out during the fight, 7 whose effect is only printed, 3 location cards without an effect,
4 shield-destroying cards and 3 with other single elements (repeat a card, remove a boss attack
effect, remove tokens from every hero). Our format has no effect for these; a new one would be
needed for shield destruction, repeating a card and delayed bonuses.

---

## 6. QR scan → game event (inferred from class names)

1. zxing decodes the frame, giving Base64 text, which becomes an int id.
2. The id is looked up in `DeckCard._id` across all decks (hero, class, action, loot, item, curse,
   slime). Repeated scans of the same card are blocked unless `_allowConsecutiveScans` is set.
3. Depending on game state: in setup, a Hero/Class card registers a player. In the Action phase, the
   card is played by the current player.
4. Each `DeckCardElement` runs in order through a matching `…Processor` class
   (`PlainAttackProcessor`, `DefenseProcessor`, …). Some ask the user to tap a target hero
   (`_lastCardTargetedPlayer`, `DefaultTapContext`).
5. Boss triggers listen for events (`CardPlayed`, `CardElementExecuted`, `ShieldAttacked`, …) and can
   modify or deny the card (`DenyCardAction`, `ModifyContextCardValue`). These are the "reaction"
   abilities.

---

## 7. Randomness

| Where                           | Mechanism                                                                                      | Confidence       |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------- |
| Boss attacks per hero (phase 1) | Shuffled deck, no repeats until it runs out (§5.6). The tutorial uses a scripted order         | confirmed (§5.6) |
| Shields (phase 2)               | Drawn from the shield list with the same two-pile pattern (§5.6)                               | confirmed (§5.6) |
| Card values                     | `RandomDecimalRange`, e.g. Meteor Shower 1–3, equal chances (manual p. 11)                     | confirmed        |
| Targets                         | `RandomPlayerDisplay`, `ApplyWeakeningState._randomizeEach/_rng`                               | inferred         |
| Difficulty                      | `_scaleBase + difficulty × _scaleDifficultyFactor` on attacks and shields (e.g. 0.8 + 0.225·d) | confirmed (§5.6) |

Physical randomness (shuffling, Curse pile, Panic random card) is handled by the players, not the app.

---

## 8. Original assets (inventory only, nothing extracted)

From `tools/analysis/list_assets.py` over `assets/bin/Data` (137 MB uncompressed):

| Type                             | Count          | Notes                                                                                                                                                                                             |
| -------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AudioClip                        | 488            | ~22 per boss (`boss_01_drohtext_*` taunts, `schadenwenig/viel_*` hurt sounds, menu, intro), card-scan sounds per hero/class, item sounds, shield hits. Mostly in `sharedassets0.resource` (27 MB) |
| Sprite / Texture2D / SpriteAtlas | 583 / 181 / 20 | UI, boss art and icons, mostly packed into atlases                                                                                                                                                |
| AnimationClip / Animator         | 180 / 341      | Unity Animator, UI tweens, per-boss intros (`StoneGolemIn`, `TentacolusIn`), enrage (`UnEnrage`), win screen                                                                                      |
| ParticleSystem                   | 55             | CFXR effect pack                                                                                                                                                                                  |
| Font                             | 10             | Baloo, Jua, Source Han Sans (CJK), Liberation Sans                                                                                                                                                |
| TextAsset                        | 5              | `GameData`, `MainLoca`, `Version` (= `2.0.1213`), 2 line-breaking tables                                                                                                                          |

---

## 9. Open questions

1. ~~**Native code.**~~ Answered: `libil2cpp.so` of 2.0.1216 was read from a BlueStacks install
   (§5.6).
2. ~~**Type-index drift**~~ Answered: the four extra entries are the type arguments of a generic
   factory, and all 107 type GUIDs are named (§5.2, §5.6,
   [GAMEDATA-TYPES.md](GAMEDATA-TYPES.md)).
3. ~~**Difficulty formula**~~ Answered: boss life scales with player count and difficulty (§5.6).
4. ~~**How attacks are assigned to heroes**~~ Answered: a shuffled deck without repeats (§5.6).
5. ~~Healing Potion id and the 4 cards with no id (§3.3).~~ Answered: read from the `DeckCard`
   `_id` field (§5.9), the potion is 333 and the four cards are 450–452 and 259.
6. ~~**Shield overkill and persistence defaults**~~ Answered: `_discardOverkill` and `_persistent`
   default to false (`BossShield` constructor). In the data 20 of 153 shields discard overkill (4
   bosses) and 27 are persistent (6 bosses); 17 of 23 bosses use neither (§5.7). What the app does
   with overkill at run time was not read.
7. `TruncateDecimalPrecision` rounding mode: 5 bytes per value whose encoding is not understood
   (§5.7). It also decides 13 boss attack effect values that depend on difficulty (§5.8).
8. ~~**What boss attack effects, `_secret` and `_nullAttack` do**~~ Answered (§5.8): most effects
   are only instructions in the attack text; StealPlayerAction, HealBoss and Explosion are handled
   separately; secret and hidden show `?` until the attack hits; a null attack deals no damage but
   still gives its effects.
9. Run-time use of a boss attack's kind: none found by a call scan (§5.8); a direct field read
   elsewhere was not ruled out.
10. Which trigger conditions fire the 499 `EnDisableShieldOrAttack` actions, and how often the data
    uses `ModifyPlayersBossAttackValue` to change, hide or nullify attacks and effects (§5.8). Needs
    a trigger parser.
11. Campaign unlocks (§5.9): which 4 Action cards per starting deck come after the training fight,
    what the STOP cards say, and which box holds Loot ids 456–475. Not in the data; needs the
    physical box.
