import { BUILT_IN_BOSSES, PRACTICE_CARDS } from "@bfc/content";
import { describe, expect, it } from "vitest";
import { routeScan, Session } from "./session";

const golem = BUILT_IN_BOSSES[0]!;
const ORC = 9001;
const GNOME = 9002;
const GUARDIAN = 9011;
const SORCERER = 9012;
const IRON_CLUB = 9101;
const TOWER_SHIELD = 9107;

function twoHeroFight(): Session {
  const session = new Session(golem, PRACTICE_CARDS, "app-test");
  session.send({ type: "addHero", name: "Ana", heroCardId: ORC, classCardId: GUARDIAN });
  session.send({ type: "addHero", name: "Ben", heroCardId: GNOME, classCardId: SORCERER });
  session.send({ type: "startFight" });
  return session;
}

describe("routeScan: what a scanned card does", () => {
  it("in setup, Hero and Class cards fill the new hero; action cards are ignored", () => {
    const { game } = new Session(golem, PRACTICE_CARDS, 1);
    expect(routeScan(game, ORC).kind).toBe("setupHero");
    expect(routeScan(game, GUARDIAN).kind).toBe("setupClass");
    expect(routeScan(game, IRON_CLUB)).toMatchObject({ kind: "ignore" });
    expect(routeScan(game, 123)).toEqual({ kind: "teach", cardId: 123, expect: "heroOrClass" });
  });

  it("in the Action phase, action cards are played and unknown cards are taught", () => {
    const session = twoHeroFight();
    expect(routeScan(session.game, IRON_CLUB).kind).toBe("ignore"); // starting hero not chosen yet
    session.send({ type: "chooseStartingHero", heroId: "hero-1" });
    expect(routeScan(session.game, IRON_CLUB)).toEqual({ kind: "play", cardId: IRON_CLUB });
    expect(routeScan(session.game, ORC).kind).toBe("ignore");
    expect(routeScan(session.game, 123)).toEqual({ kind: "teach", cardId: 123, expect: "action" });
  });

  it("while a Protection waits for its target, scans are ignored", () => {
    const session = twoHeroFight();
    session.send({ type: "chooseStartingHero", heroId: "hero-1" });
    session.send({ type: "playCard", cardId: TOWER_SHIELD });
    expect(session.game.prompt.kind).toBe("chooseHero");
    expect(routeScan(session.game, IRON_CLUB).kind).toBe("ignore");
  });
});

describe("Session", () => {
  it("writes the fight into the log in plain English", () => {
    const session = twoHeroFight();
    const texts = session.log.map((l) => l.text);
    expect(texts.some((t) => /^Ana joins: \d+ health, hand of \d+\.$/.test(t))).toBe(true);
    expect(texts).toContain("The fight begins on Beginners. Training Golem has 41 life.");
    expect(texts.some((t) => /^Training Golem aims .+ at Ana\.$/.test(t))).toBe(true);
  });

  it("explains refused commands", () => {
    const session = new Session(golem, PRACTICE_CARDS, 1);
    session.send({ type: "startFight" });
    expect(session.log.at(-1)).toMatchObject({
      text: "Add at least 2 heroes to start.",
      tone: "warn",
    });
  });

  it("a taught card can be played straight away", () => {
    const session = twoHeroFight();
    session.send({ type: "chooseStartingHero", heroId: "hero-1" });
    session.define({
      id: 500,
      name: "Big Rock",
      kind: "action",
      effects: [{ kind: "attack", damageType: "melee", amount: 5 }],
    });
    session.send({ type: "playCard", cardId: 500 });
    // 41 life on Beginners (48 written × 0.85), minus the 5-damage Big Rock.
    expect(session.game.boss.life).toBe(36);
    expect(session.log.map((l) => l.text)).toContain("Ana plays Big Rock.");
  });

  it("with health in the app, logs corrections by hand and a hero at 0", () => {
    const session = new Session(golem, PRACTICE_CARDS, "app-test");
    session.send({ type: "addHero", name: "Ana", heroCardId: ORC, classCardId: GUARDIAN });
    session.send({ type: "addHero", name: "Ben", heroCardId: GNOME, classCardId: SORCERER });
    session.send({ type: "startFight", rules: { trackHealth: true } });
    session.send({ type: "adjustHealth", heroId: "hero-1", change: -2 });
    expect(session.log.at(-1)?.text).toBe("Ana's health changed by hand: −2, now 24.");
    // A heal of choice names who got it: Healing Herbs (3) on Ana, who is 2 down.
    session.send({ type: "chooseStartingHero", heroId: "hero-1" });
    session.send({ type: "playCard", cardId: 9109 });
    session.send({ type: "chooseHero", heroId: "hero-1" });
    expect(session.log.at(-1)?.text).toBe("Ana regains 2 health, now 26.");
    session.send({ type: "adjustHealth", heroId: "hero-2", change: -19 });
    expect(session.log.at(-1)).toMatchObject({ text: "Ben is at 0 health!", tone: "bad" });
    expect(session.game.status).toBe("fighting");
  });

  it("notifies subscribers after every change", () => {
    const session = new Session(golem, PRACTICE_CARDS, 1);
    let calls = 0;
    const stop = session.subscribe(() => calls++);
    session.say({ text: "hello", tone: "info" });
    stop();
    session.say({ text: "again", tone: "info" });
    expect(calls).toBe(1);
  });
});
