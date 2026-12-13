/**
 * The app: one Session (engine + log) at a time, a card library, and the scan/pick/teach flow.
 * Every card, scanned or picked by hand, goes through `handleCard`.
 */
import { BUILT_IN_BOSSES, BUILT_IN_CAMPAIGNS, PRACTICE_CARDS } from "@bfc/content";
import {
  type BossDefinition,
  type CardDefinition,
  CHALLENGES,
  DEFAULT_RULES,
  type Challenge,
  type DifficultyLevel,
  type FightRules,
  type GameState,
} from "@bfc/engine";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  buildLibrary,
  cardLabel,
  learnCard,
  learnedFile,
  type CardLibrary,
  type KeyValueStore,
} from "./cards/library";
import { bossAttackSounds, bossSounds, bossVoice, diceArt } from "./assets/packs";
import { bossForm } from "./stage/form";
import {
  freshSave,
  isWon,
  readSave,
  recordWin,
  writeSave,
  type CampaignSave,
  type SavedHero,
} from "./campaign/progress";
import { localCardFiles, localCardNames } from "./cards/local";
import { saveCardsFile, type ExternalCards } from "./platform";
import { CameraPanel } from "./scan/CameraPanel";
import { CampaignPanel } from "./screens/CampaignPanel";
import { FightScreen } from "./screens/FightScreen";
import { LOCAL_LOOT } from "./campaign/lootlist";
import { RewardScreen } from "./screens/RewardScreen";
import { EMPTY_DRAFT, SetupScreen, type HeroDraft, type PlayMode } from "./screens/SetupScreen";
import { reachNote } from "./session/describe";
import { routeScan, Session } from "./session/session";
import { cardInPlay, cuesFor } from "./sound/cues";
import { musicLevelFrom } from "./sound/musicLevel";
import { SoundPlayer } from "./sound/player";
import { voiceLinesFor } from "./sound/voice";
import { CardPicker, type CardKind } from "./ui/CardPicker";
import { SoundToggle } from "./ui/SoundToggle";
import { TeachCard, type TeachRequest } from "./ui/TeachCard";

function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function randomSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

/** A new session for `boss`, with the same heroes (if any) already seated. */
function newSession(
  boss: BossDefinition,
  cards: GameState["cards"],
  heroesFrom?: GameState,
): Session {
  const session = new Session(boss, cards, randomSeed());
  for (const hero of heroesFrom?.heroes ?? []) {
    session.send({
      type: "addHero",
      name: hero.name,
      heroCardId: hero.heroCardId,
      classCardId: hero.classCardId,
    });
  }
  return session;
}

/**
 * A new session for `boss` with a remembered campaign group. Heroes whose cards the app knows are
 * seated; a hero who has a new Hero card to scan (after a level-up) waits in `pending`. A hero
 * whose cards are no longer known is left out.
 */
function seatGroup(
  boss: BossDefinition,
  cards: GameState["cards"],
  group: readonly SavedHero[],
  nameOf: (heroCardId: number, classCardId: number) => string,
): { session: Session; pending: readonly SavedHero[] } {
  const session = new Session(boss, cards, randomSeed());
  const pending: SavedHero[] = [];
  for (const hero of group) {
    if (!cards[hero.classCardId]) continue;
    if (hero.heroCardId === null) {
      pending.push(hero);
    } else if (cards[hero.heroCardId]) {
      session.send({
        type: "addHero",
        name: hero.name || nameOf(hero.heroCardId, hero.classCardId),
        heroCardId: hero.heroCardId,
        classCardId: hero.classCardId,
      });
    }
  }
  return { session, pending };
}

/** The one built-in campaign (our rule). */
const CAMPAIGN = BUILT_IN_CAMPAIGNS[0]!;

function bossOf(id: string): BossDefinition {
  return BUILT_IN_BOSSES.find((boss) => boss.id === id) ?? BUILT_IN_BOSSES[0]!;
}

/** The stage a campaign fights next; after the last win it stays on the last one. */
function stageOf(save: CampaignSave) {
  const index = Math.min(save.next, CAMPAIGN.stages.length - 1);
  return { index, stage: CAMPAIGN.stages[index]! };
}

interface PickerRequest {
  readonly title: string;
  readonly kinds: readonly CardKind[];
}

const store = browserStore();
const FLASH_MS = 2500;
const DIFFICULTY_KEY = "bfc.difficulty";
const RULES_KEY = "bfc.rules";
const SOUND_KEY = "bfc.sound";
const MUSIC_KEY = "bfc.music";
const MODE_KEY = "bfc.mode";

/** Single fight or campaign, as the group played last time. */
function savedMode(): PlayMode {
  return store?.getItem(MODE_KEY) === "campaign" ? "campaign" : "single";
}

/** Sound is on unless the players turned it off last time. */
function savedSoundOn(): boolean {
  return store?.getItem(SOUND_KEY) !== "off";
}

/** The last difficulty the group played, so the next fight starts on it. */
function savedDifficulty(): DifficultyLevel {
  const level = Number(store?.getItem(DIFFICULTY_KEY));
  return level === 1 || level === 2 || level === 3 ? level : 0;
}

/** The extra rules the group picked last time (our rules), so the next fight starts with them. */
function savedRules(): FightRules {
  try {
    const saved = JSON.parse(store?.getItem(RULES_KEY) ?? "{}") as Partial<FightRules>;
    return {
      teamCombos: saved.teamCombos === true,
      arenaEvents: saved.arenaEvents === true,
      trackHealth: saved.trackHealth === true,
      challenge: CHALLENGES.includes(saved.challenge as Challenge)
        ? (saved.challenge as Challenge)
        : DEFAULT_RULES.challenge,
    };
  } catch {
    return DEFAULT_RULES;
  }
}

interface AppProps {
  /** Card files next to the exe (empty in the browser). They win over bundled files. */
  readonly exeCards: ExternalCards;
}

export function App({ exeCards }: AppProps) {
  const [library, setLibrary] = useState<CardLibrary>(() =>
    buildLibrary({
      practice: PRACTICE_CARDS,
      localFiles: { ...localCardFiles, ...exeCards.files },
      names: { ...localCardNames, ...exeCards.names },
      store,
      problems: exeCards.problems,
    }),
  );
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(savedDifficulty);
  const chooseDifficulty = (level: DifficultyLevel) => {
    setDifficulty(level);
    try {
      store?.setItem(DIFFICULTY_KEY, String(level));
    } catch {
      // Storage full or blocked: the choice still applies to this fight.
    }
  };
  const [rules, setRules] = useState<FightRules>(savedRules);
  const chooseRules = (next: FightRules) => {
    setRules(next);
    try {
      store?.setItem(RULES_KEY, JSON.stringify(next));
    } catch {
      // Storage full or blocked: the choice still applies to this fight.
    }
  };
  const [mode, setMode] = useState<PlayMode>(savedMode);
  const [save, setSave] = useState<CampaignSave>(
    () => readSave(store, BUILT_IN_CAMPAIGNS) ?? freshSave(CAMPAIGN),
  );
  const updateSave = (next: CampaignSave) => {
    setSave(next);
    writeSave(store, next);
  };
  const { stage } = stageOf(save);
  const [bossId, setBossId] = useState(
    mode === "campaign" ? stage.bossId : (BUILT_IN_BOSSES[0]?.id ?? ""),
  );
  const boss = bossOf(bossId);
  /** The name the app gives a hero whose player typed none: its two cards. */
  const cardName = (heroCardId: number, classCardId: number) =>
    `${cardLabel(library, heroCardId)} ${cardLabel(library, classCardId)}`;
  const [seated] = useState(() =>
    mode === "campaign"
      ? seatGroup(boss, library.cards, save.group, cardName)
      : { session: newSession(boss, library.cards), pending: [] },
  );
  const [session, setSession] = useState(seated.session);
  /** Campaign heroes who levelled up and have a new Hero card to scan. */
  const [pending, setPending] = useState<readonly SavedHero[]>(seated.pending);
  /** The campaign stage being fought; null in a single fight. Only such a fight can advance it. */
  const [fightStage, setFightStage] = useState<number | null>(null);
  /** The stage just won, until its reward has been shown. */
  const [rewardFor, setRewardFor] = useState<number | null>(null);
  const [showReward, setShowReward] = useState(false);
  const [, setVersion] = useState(0);
  const [draft, setDraft] = useState<HeroDraft>(EMPTY_DRAFT);
  const [picker, setPicker] = useState<PickerRequest | null>(null);
  const [teach, setTeach] = useState<TeachRequest | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => session.subscribe(() => setVersion((v) => v + 1)), [session]);
  // While developing: the running fight is reachable from the browser console as `bfcSession`,
  // so a fight can be scripted with `bfcSession.send({ ... })` instead of scanning cards.
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { bfcSession: session });
  }, [session]);
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const game = session.game;

  /** The seated heroes as a campaign remembers them: a name only if a player chose one. */
  const rememberedGroup = () =>
    game.heroes.map(({ name, heroCardId, classCardId }) => ({
      name: name === cardName(heroCardId, classCardId) ? "" : name,
      heroCardId,
      classCardId,
    }));

  /** Show the campaign's next boss on the setup screen, with its group seated. */
  const openCampaign = (from: CampaignSave) => {
    const next = bossOf(stageOf(from).stage.bossId);
    // A campaign without a group yet starts with whoever is seated now.
    const group = from.group.length > 0 || game.status !== "setup" ? from.group : rememberedGroup();
    const now = seatGroup(next, library.cards, group, cardName);
    setBossId(next.id);
    setSession(now.session);
    setPending(now.pending);
    setDraft(EMPTY_DRAFT);
  };
  const chooseMode = (next: PlayMode) => {
    if (next === mode) return;
    setMode(next);
    try {
      store?.setItem(MODE_KEY, next);
    } catch {
      // Storage blocked: the choice still applies until the app closes.
    }
    if (next === "campaign") {
      openCampaign(save);
    } else {
      setPending([]);
      setDraft(EMPTY_DRAFT);
      setSession(newSession(boss, library.cards, game));
    }
  };

  // A campaign fight is won: unlock the reward at once, so closing the app cannot lose it.
  useEffect(() => {
    if (fightStage === null || game.status !== "won") return;
    updateSave(recordWin(save, CAMPAIGN, rememberedGroup(), game.difficulty));
    setRewardFor(fightStage);
    setFightStage(null);
    // Only the end of the fight matters here; `save` is read as it is at that moment.
  }, [game.status, fightStage]);

  // The campaign remembers the group as it sits on the setup screen, so new Hero cards scanned
  // after a level-up (and players who joined or left) survive a reload or a change of mode.
  useEffect(() => {
    if (mode !== "campaign" || game.status !== "setup") return;
    const group: SavedHero[] = [...rememberedGroup(), ...pending];
    if (JSON.stringify(group) !== JSON.stringify(save.group)) updateSave({ ...save, group });
    // Runs when the seated heroes or the waiting ones change; `save` is read as it is then.
  }, [mode, game.status, game.heroes, pending]);

  // After a level-up: offer the next waiting hero's name and Class card, ready for the new Hero card.
  useEffect(() => {
    const first = pending[0];
    if (!first || game.status !== "setup") return;
    if (draft.name === "" && draft.heroCardId === null && draft.classCardId === null) {
      setDraft({ name: first.name, heroCardId: null, classCardId: first.classCardId });
    }
  }, [pending, draft, game.status]);

  // Sound: one player for the whole app; each boss brings its own sounds and background.
  const [musicLevel, setMusicLevel] = useState(() => musicLevelFrom(store?.getItem(MUSIC_KEY)));
  const [player] = useState(() => new SoundPlayer(savedSoundOn(), musicLevel));
  const [soundOn, setSoundOn] = useState(player.enabled);
  useEffect(() => {
    const unlock = () => player.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      player.dispose();
    };
  }, [player]);
  // The boss's sounds, lines and music follow the form it is in (see stage/form.ts).
  const form = bossForm(session.game.boss);
  useEffect(() => player.setSounds(bossSounds(bossId, form)), [player, bossId, form]);
  useEffect(() => player.setVoice(bossVoice(bossId, form)), [player, bossId, form]);
  useEffect(() => player.setAttackSounds(bossAttackSounds(bossId, form)), [player, bossId, form]);
  // The card being played, so its hits sound like its weapon or spell even after a choice.
  const cardSounding = useRef<number | null>(null);
  const libraryNow = useRef(library);
  libraryNow.current = library;
  useEffect(() => {
    const cards = {
      nameOf: (cardId: number) => cardLabel(libraryNow.current, cardId),
      inPlay: cardSounding.current,
    };
    player.play(cuesFor(session.lastEvents, cards));
    cardSounding.current = cardInPlay(session.lastEvents, cardSounding.current);
    player.speak(voiceLinesFor(session.lastEvents));
  }, [player, session.lastEvents]);
  useEffect(() => player.setAmbience(game.status === "fighting"), [player, game.status]);
  useEffect(() => player.setEnraged(game.boss.enraged), [player, game.boss.enraged]);
  const toggleSound = () => {
    const on = !soundOn;
    setSoundOn(on);
    player.setEnabled(on);
    try {
      store?.setItem(SOUND_KEY, on ? "on" : "off");
    } catch {
      // Storage blocked: the choice still applies until the app closes.
    }
  };
  const changeMusicLevel = (level: number) => {
    setMusicLevel(level);
    player.setMusicLevel(level);
    try {
      store?.setItem(MUSIC_KEY, String(level));
    } catch {
      // Storage blocked: the choice still applies until the app closes.
    }
  };
  const soundToggle = (
    <SoundToggle
      on={soundOn}
      onToggle={toggleSound}
      musicLevel={musicLevel}
      onMusicLevel={changeMusicLevel}
    />
  );

  /** Add the hero once both cards are known. */
  const updateDraft = (next: HeroDraft) => {
    if (next.heroCardId !== null && next.classCardId !== null) {
      const name = next.name.trim() || cardName(next.heroCardId, next.classCardId);
      const events = session.send({
        type: "addHero",
        name,
        heroCardId: next.heroCardId,
        classCardId: next.classCardId,
      });
      if (events[0]?.type === "heroAdded") {
        setPending((waiting) => waiting.filter((hero) => hero.classCardId !== next.classCardId));
        setDraft(EMPTY_DRAFT);
        return;
      }
    }
    setDraft(next);
  };

  const handleCard = (cardId: number) => {
    if (teach) return; // finish describing the current card first
    const outcome = routeScan(session.game, cardId);
    setFlash(cardLabel(library, cardId));
    switch (outcome.kind) {
      case "setupHero":
        return updateDraft({ ...draft, heroCardId: cardId });
      case "setupClass":
        return updateDraft({ ...draft, classCardId: cardId });
      case "play":
        session.send({ type: "playCard", cardId });
        return;
      case "teach":
        setTeach({ cardId, expect: outcome.expect, nameHint: library.names[cardId] });
        return;
      case "ignore":
        session.say({ text: outcome.reason, tone: "warn" });
        return;
    }
  };
  const handleCardRef = useRef(handleCard);
  handleCardRef.current = handleCard;
  const onScan = useRef((id: number) => handleCardRef.current(id)).current;

  const saveTaughtCard = (card: CardDefinition) => {
    setLibrary(learnCard(library, card, store));
    session.define(card);
    setTeach(null);
    // Carry on with what the scan was for: fill the hero slot or play the card.
    window.setTimeout(() => handleCardRef.current(card.id));
  };

  const saveTaughtCardsFile = () => {
    const json = `${JSON.stringify(learnedFile(library.learned), null, 2)}\n`;
    saveCardsFile(json).then(
      (path) =>
        setSaveNotice(path ? `Saved to ${path}` : "Saved as taught.cards.json in Downloads."),
      (error: unknown) => setSaveNotice(`Not saved: ${String(error)}`),
    );
  };

  const camera = (
    <CameraPanel enabled={cameraOn} onToggle={setCameraOn} onCard={onScan} lastCard={flash} />
  );

  const inCampaign = mode === "campaign";
  const campaignWon = isWon(save, CAMPAIGN);
  const wonStage = rewardFor === null ? undefined : CAMPAIGN.stages[rewardFor];

  return (
    <>
      {showReward && wonStage ? (
        <RewardScreen
          bossName={bossOf(wonStage.bossId).name}
          reward={wonStage.reward}
          loot={LOCAL_LOOT}
          nextBossName={campaignWon ? undefined : bossOf(stage.bossId).name}
          onBack={() => {
            setShowReward(false);
            setRewardFor(null);
            openCampaign(save);
          }}
        />
      ) : game.status === "setup" ? (
        <SetupScreen
          mode={mode}
          onMode={chooseMode}
          campaign={
            inCampaign ? (
              <CampaignPanel
                campaign={CAMPAIGN}
                save={save}
                bosses={BUILT_IN_BOSSES}
                onStartOver={() => {
                  const fresh = freshSave(CAMPAIGN, save);
                  updateSave(fresh);
                  openCampaign(fresh);
                }}
              />
            ) : undefined
          }
          startLabel={inCampaign && !campaignWon ? `Fight ${boss.name}` : undefined}
          heroNote={
            pending.length > 0
              ? `Each player scans the Hero card they play now: ${pending.length} to go.`
              : undefined
          }
          onSkipWaiting={() => {
            setPending([]);
            setDraft(EMPTY_DRAFT);
          }}
          canStart={!(inCampaign && campaignWon)}
          bosses={BUILT_IN_BOSSES}
          bossId={bossId}
          onBoss={(id) => {
            const next = BUILT_IN_BOSSES.find((b) => b.id === id);
            if (!next) return;
            setBossId(id);
            setSession(newSession(next, library.cards, game));
          }}
          game={game}
          library={library}
          draft={draft}
          onDraft={updateDraft}
          onPick={(kind) =>
            setPicker({
              title: kind === "hero" ? "Pick a Hero card" : "Pick a Class card",
              kinds: [kind],
            })
          }
          difficulty={inCampaign ? save.difficulty : difficulty}
          onDifficulty={
            inCampaign ? (level) => updateSave({ ...save, difficulty: level }) : chooseDifficulty
          }
          rules={inCampaign ? save.rules : rules}
          onRules={inCampaign ? (next) => updateSave({ ...save, rules: next }) : chooseRules}
          onRemoveHero={(heroId) => session.send({ type: "removeHero", heroId })}
          onStart={() => {
            if (!inCampaign) {
              session.send({ type: "startFight", difficulty, rules });
              return;
            }
            session.send({
              type: "startFight",
              difficulty: save.difficulty,
              rules: save.rules,
              bossStrength: stage.strength,
            });
            if (session.game.status === "fighting") setFightStage(save.next);
          }}
          onSaveTaughtCards={saveTaughtCardsFile}
          saveNotice={saveNotice}
          lastLine={session.log.at(-1)}
          camera={camera}
          soundToggle={soundToggle}
        />
      ) : (
        <FightScreen
          game={game}
          library={library}
          log={session.log}
          events={session.lastEvents}
          onChooseHero={(heroId) =>
            session.send(
              game.prompt.kind === "chooseHero"
                ? { type: "chooseHero", heroId }
                : { type: "chooseStartingHero", heroId },
            )
          }
          onChooseShield={(damageType) => session.send({ type: "chooseShield", damageType })}
          onPickCard={() =>
            setPicker({ title: "Pick the card or item to use", kinds: ["action", "item"] })
          }
          onPass={() => session.send({ type: "pass" })}
          onRollDice={() => session.send({ type: "rollDice" })}
          onCashInDice={() => session.send({ type: "cashInDice" })}
          onRollLastDie={() => session.send({ type: "rollLastDie" })}
          onAim={(half) => session.send({ type: "aimAt", half })}
          diceArt={diceArt()}
          onContinue={() => session.send({ type: "confirm" })}
          onGiveUp={() => session.send({ type: "giveUp" })}
          onAdjustStatus={(heroId, status, change) =>
            session.send({ type: "adjustStatus", heroId, status, change })
          }
          onAdjustHealth={(heroId, change) =>
            session.send({ type: "adjustHealth", heroId, change })
          }
          onNewFight={() => {
            if (rewardFor !== null) {
              setShowReward(true);
              return;
            }
            // A campaign fight that was lost: the same boss is next, nothing is unlocked.
            setFightStage(null);
            setSession(newSession(boss, library.cards, game));
          }}
          endLabel={
            rewardFor !== null
              ? wonStage?.reward
                ? "See your reward"
                : "Finish the campaign"
              : inCampaign && game.status === "lost"
                ? "Try again"
                : undefined
          }
          camera={camera}
          soundToggle={soundToggle}
        />
      )}

      {picker && (
        <CardPicker
          title={picker.title}
          kinds={picker.kinds}
          cards={library.cards}
          onPick={handleCard}
          onClose={() => setPicker(null)}
          note={(card) => reachNote(game, card)}
        />
      )}
      {teach && <TeachCard {...teach} onSave={saveTaughtCard} onClose={() => setTeach(null)} />}
    </>
  );
}
