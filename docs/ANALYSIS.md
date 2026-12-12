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
- Attack effects (`BossAttackEffectGeneral`, `BossAttackEffectExplosion`) were counted but not read
  field by field, and nothing after `_enrageRound` (triggers, stars, texts, event dates) was parsed.
- Three Mr. Puppet shields hold the constant 0; whether a trigger sets them later was not checked.
- Why The Eggsecutor has 1 life point for one player at difficulty 0.7 (−11 + 12 = 1): the data
  says so; whether the app allows one player for this event boss was not checked.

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
5. Healing Potion id and the 4 cards with no id (§3.3).
6. ~~**Shield overkill and persistence defaults**~~ Answered: `_discardOverkill` and `_persistent`
   default to false (`BossShield` constructor). In the data 20 of 153 shields discard overkill (4
   bosses) and 27 are persistent (6 bosses); 17 of 23 bosses use neither (§5.7). What the app does
   with overkill at run time was not read.
7. `TruncateDecimalPrecision` rounding mode: 5 bytes per value whose encoding is not understood
   (§5.7).
