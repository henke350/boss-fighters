import { afterEach, describe, expect, it } from "vitest";
import { addExternalPacks, bossArt, bossAttackSounds, bossSounds } from "./packs";

afterEach(() => addExternalPacks([]));

describe("attack card sounds", () => {
  it("come from the boss's own attacks map, and a later pack replaces only the cards it names", () => {
    const builtIn = bossAttackSounds("succubus");
    expect(builtIn["Velvet Slap"]).toBeDefined();
    addExternalPacks([
      {
        label: "asset-packs/mine/",
        order: "mine",
        manifest: { bosses: { succubus: { attacks: { "Velvet Slap": "slap.mp3" } } } },
        url: (file) => `asset://mine/${file}`,
      },
    ]);
    const mine = bossAttackSounds("succubus");
    expect(mine["Velvet Slap"]).toBe("asset://mine/slap.mp3");
    expect(mine.Heartbreaker).toBe(builtIn.Heartbreaker);
  });
});

describe("asset packs next to the exe", () => {
  it("replace only what they provide", () => {
    const builtIn = bossArt("training-golem");
    expect(builtIn?.poses.idle).toBeDefined();

    addExternalPacks([
      {
        label: "asset-packs/mine/",
        order: "mine",
        manifest: {
          bosses: { "training-golem": { background: "yard.jpg", sounds: { bossHurt: "ow.mp3" } } },
        },
        url: (file) => `asset://mine/${file}`,
      },
    ]);

    const art = bossArt("training-golem");
    expect(art?.background).toBe("asset://mine/yard.jpg");
    expect(art?.poses).toEqual(builtIn?.poses);
    expect(bossSounds("training-golem").bossHurt).toEqual(["asset://mine/ow.mp3"]);
  });

  it("a cue can name several sound files; the ones that are missing are left out", () => {
    addExternalPacks([
      {
        label: "asset-packs/mine/",
        order: "mine",
        manifest: { sounds: { hitFire: ["a.mp3", "gone.mp3", "b.mp3"], hitBow: ["gone.mp3"] } },
        url: (file) => (file === "gone.mp3" ? undefined : `asset://mine/${file}`),
      },
    ]);
    const sounds = bossSounds("training-golem");
    expect(sounds.hitFire).toEqual(["asset://mine/a.mp3", "asset://mine/b.mp3"]);
    expect(sounds.hitBow?.every((url) => !url.includes("gone"))).not.toBe(false);
  });

  it("give a boss its guard pictures, and keep the earlier ones when a pack has none", () => {
    addExternalPacks([
      {
        label: "asset-packs/a/",
        order: "a",
        manifest: { bosses: { cthulhu: { guards: ["one.png", "gone.png", "two.png"] } } },
        url: (file) => (file === "gone.png" ? undefined : `asset://a/${file}`),
      },
      {
        label: "asset-packs/b/",
        order: "b",
        manifest: { bosses: { cthulhu: { background: "sea.jpg" } } },
        url: (file) => `asset://b/${file}`,
      },
    ]);
    const art = bossArt("cthulhu");
    expect(art?.guards).toEqual(["asset://a/one.png", "asset://a/two.png"]);
    expect(art?.background).toBe("asset://b/sea.jpg");
  });

  it("skip files that aren't in the pack, and paths that leave it", () => {
    addExternalPacks([
      {
        label: "asset-packs/mine/",
        order: "mine",
        manifest: {
          bosses: { cthulhu: { background: "../../secret.jpg", poses: { idle: "x.png" } } },
        },
        url: (file) => (file === "x.png" ? undefined : `asset://mine/${file}`),
      },
    ]);
    const before = bossArt("cthulhu");
    expect(before?.background).not.toContain("secret");
    expect(before?.poses.idle).not.toBe("asset://mine/x.png");
  });
});
