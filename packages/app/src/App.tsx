/**
 * The app: one Session (engine + log) at a time, a card library, and the scan/pick/teach flow.
 * Every card, scanned or picked by hand, goes through `handleCard`.
 */
import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "@bfc/content";
import type { BossDefinition, CardDefinition, GameState } from "@bfc/engine";
import { useEffect, useRef, useState } from "preact/hooks";
import {
  buildLibrary,
  cardLabel,
  learnCard,
  learnedFile,
  type CardLibrary,
  type KeyValueStore,
} from "./cards/library";
import { localCardFiles, localCardNames } from "./cards/local";
import { saveCardsFile, type ExternalCards } from "./platform";
import { CameraPanel } from "./scan/CameraPanel";
import { FightScreen } from "./screens/FightScreen";
import { EMPTY_DRAFT, SetupScreen, type HeroDraft } from "./screens/SetupScreen";
import { routeScan, Session } from "./session/session";
import { CardPicker, type CardKind } from "./ui/CardPicker";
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

interface PickerRequest {
  readonly title: string;
  readonly kinds: readonly CardKind[];
}

const store = browserStore();
const FLASH_MS = 2500;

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
  const [bossId, setBossId] = useState(BUILT_IN_BOSSES[0]?.id ?? "");
  const boss = BUILT_IN_BOSSES.find((b) => b.id === bossId) ?? BUILT_IN_BOSSES[0]!;
  const [session, setSession] = useState(() => newSession(boss, library.cards));
  const [, setVersion] = useState(0);
  const [draft, setDraft] = useState<HeroDraft>(EMPTY_DRAFT);
  const [picker, setPicker] = useState<PickerRequest | null>(null);
  const [teach, setTeach] = useState<TeachRequest | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => session.subscribe(() => setVersion((v) => v + 1)), [session]);
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => setFlash(null), FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const game = session.game;

  /** Add the hero once both cards are known. */
  const updateDraft = (next: HeroDraft) => {
    if (next.heroCardId !== null && next.classCardId !== null) {
      const name =
        next.name.trim() ||
        `${cardLabel(library, next.heroCardId)} ${cardLabel(library, next.classCardId)}`;
      const events = session.send({
        type: "addHero",
        name,
        heroCardId: next.heroCardId,
        classCardId: next.classCardId,
      });
      if (events[0]?.type === "heroAdded") {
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

  return (
    <>
      {game.status === "setup" ? (
        <SetupScreen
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
          onRemoveHero={(heroId) => session.send({ type: "removeHero", heroId })}
          onStart={() => session.send({ type: "startFight" })}
          onSaveTaughtCards={saveTaughtCardsFile}
          saveNotice={saveNotice}
          lastLine={session.log.at(-1)}
          camera={camera}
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
          onPickCard={() => setPicker({ title: "Pick the card to play", kinds: ["action"] })}
          onPass={() => session.send({ type: "pass" })}
          onContinue={() => session.send({ type: "confirm" })}
          onGiveUp={() => session.send({ type: "giveUp" })}
          onNewFight={() => setSession(newSession(boss, library.cards, game))}
          camera={camera}
        />
      )}

      {picker && (
        <CardPicker
          title={picker.title}
          kinds={picker.kinds}
          cards={library.cards}
          onPick={handleCard}
          onClose={() => setPicker(null)}
        />
      )}
      {teach && <TeachCard {...teach} onSave={saveTaughtCard} onClose={() => setTeach(null)} />}
    </>
  );
}
