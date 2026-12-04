import { afterEach, describe, expect, it } from "vitest";
import { addExternalPacks, bossArt, bossAttackSounds, bossSounds, bossVoice } from "./packs";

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

describe("a boss that changes late in the fight", () => {
  it("takes the files its form names and keeps the rest", () => {
    addExternalPacks([
      {
        label: "asset-packs/mine/",
        order: "mine",
        manifest: {
          bosses: {
            "training-golem": {
              background: "yard.jpg",
              poses: { idle: "idle.png", hurt: "hurt.png" },
              sounds: { music: "calm.mp3", bossHurt: "ow.mp3" },
              voice: { defeated: "end.mp3", "taunt 1": "ha.mp3" },
              attacks: { "Stone Fist": "fist.mp3" },
              forms: {
                broken: {
                  background: "rubble.jpg",
                  poses: { idle: "broken.png" },
                  sounds: { music: "wild.mp3" },
                  voice: { defeated: "broken-end.mp3" },
                  attacks: { "Stone Fist": "crumble.mp3" },
                },
              },
            },
          },
        },
        url: (file) => `asset://mine/${file}`,
      },
    ]);
    const art = bossArt("training-golem", "broken");
    expect(art?.background).toBe("asset://mine/rubble.jpg");
    expect(art?.poses.idle).toBe("asset://mine/broken.png");
    expect(art?.poses.hurt).toBe("asset://mine/hurt.png");
    const sounds = bossSounds("training-golem", "broken");
    expect(sounds.music).toEqual(["asset://mine/wild.mp3"]);
    expect(sounds.bossHurt).toEqual(["asset://mine/ow.mp3"]);
    const voice = bossVoice("training-golem", "broken");
    expect(voice.defeated).toBe("asset://mine/broken-end.mp3");
    expect(voice["taunt 1"]).toBe("asset://mine/ha.mp3");
    expect(bossAttackSounds("training-golem", "broken")["Stone Fist"]).toBe(
      "asset://mine/crumble.mp3",
    );
    // Without the form, or with one the pack doesn't know, nothing changes.
    expect(bossArt("training-golem")?.background).toBe("asset://mine/yard.jpg");
    expect(bossSounds("training-golem", "other").music).toEqual(["asset://mine/calm.mp3"]);
  });
});
