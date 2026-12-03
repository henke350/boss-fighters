import { afterEach, describe, expect, it } from "vitest";
import { addExternalPacks, bossArt, bossSounds } from "./packs";

afterEach(() => addExternalPacks([]));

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
    expect(bossSounds("training-golem").bossHurt).toBe("asset://mine/ow.mp3");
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
