/**
 * Build the portable Windows app into `release/BossFight/` (gitignored):
 *
 *   BossFight.exe   the whole app: screens, engine, bosses, fonts, QR reader
 *   cards/          optional card files, read at every start; "Save taught cards" writes here
 *   asset-packs/    optional extra art and sound packs, read at every start
 *   README.txt      how to use it
 *
 * BossFight-data/ appears next to the exe on first start (browser storage: taught cards, chosen
 * camera). Copy the folder to a USB stick and run the exe: no install, no admin rights.
 *
 * Usage: npm run package
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";

const OUT = "release/BossFight";
const EXE = "src-tauri/target/release/bossfight.exe";

const README = `Boss Fight Companion
====================

Start BossFight.exe. Nothing needs installing and no admin rights are needed.
It needs Microsoft Edge WebView2, which is part of Windows 11 (and of most Windows 10 PCs).

Folders next to the exe:

  cards\\           Card files (*.cards.json), read at every start. "Save taught cards"
                   on the setup screen writes cards\\taught.cards.json here.
  asset-packs\\     Your own art and sound: one folder per pack, each with a manifest.json
                   (same format as the app's built-in packs). Read at every start; a pack
                   here wins over the built-in pictures and sounds for what it provides.
  BossFight-data\\  Created on first start: the app's own storage (taught cards, chosen
                   camera). Keep it with the exe to keep what you taught the app.

Copy the whole BossFight folder to move the app, for example to a USB stick.
`;

function run(command: string, args: string[]): void {
  console.log(`> ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { stdio: "inherit", shell: true });
  if (result.status !== 0) {
    console.error(`${command} failed (exit code ${result.status ?? "none"}).`);
    process.exit(1);
  }
}

// --no-bundle: just the exe, no installer. Tauri runs `npm run build` for the screens first.
run("npx", ["tauri", "build", "--no-bundle"]);

if (!existsSync(EXE)) {
  console.error(`Expected ${EXE} after the build, but it isn't there.`);
  process.exit(1);
}
mkdirSync(`${OUT}/cards`, { recursive: true });
mkdirSync(`${OUT}/asset-packs`, { recursive: true });
copyFileSync(EXE, `${OUT}/BossFight.exe`);
writeFileSync(`${OUT}/README.txt`, README.replace(/\n/g, "\r\n"));

const megabytes = (statSync(`${OUT}/BossFight.exe`).size / 1024 / 1024).toFixed(1);
console.log(`\nPortable app ready: ${OUT}/BossFight.exe (${megabytes} MB)`);
