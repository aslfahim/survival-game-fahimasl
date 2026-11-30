// Cinderwild — hand-in program for the make.fun best survival game bounty.
// Node 22, standard library only. Copies game/ and screenshots/ from beside this
// file into the output directory (MAKEFUN_OUTPUT_DIR, default /output) and writes
// /output/dossier.json with buildDossier from the vendored make.fun library.
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program is deterministic: two runs over the same repository write the same
// dossier.json bytes, which the grader checks.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty (see the kit's RULES.txt): the dossier text is
// capped at 160 KiB, at most 4 screenshots of at most 256 KiB each, game/ holds at
// most 993 entries and 48 MiB, and no path under game/ is over 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function countTree(root: string): { entries: number; bytes: number } {
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      entries += 1;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) bytes += lstatSync(path).size;
    }
  };
  walk(root);
  return { entries, bytes };
}

function main(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }

  // Quick pre-flight so a local run names the problem plainly instead of failing
  // silently inside buildDossier: game/ present, index.html present and small,
  // screenshots present and within their caps.
  const gameDir = join(out, 'game');
  const game = countTree(gameDir);
  const problems: string[] = [];
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  else if (lstatSync(join(gameDir, 'index.html')).size > 1048576) problems.push('game/index.html is over 1 MiB');
  if (game.entries > 993) problems.push(`game/ has ${game.entries} entries (max 993)`);
  if (game.bytes > 50331648) problems.push(`game/ is ${game.bytes} bytes (max 48 MiB)`);
  const shotsDir = join(out, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      if (name.startsWith('.')) continue;
      const path = join(shotsDir, name);
      if (!lstatSync(path).isFile()) continue;
      if (lstatSync(path).size > 262144) problems.push(`screenshots/${name} is over 256 KiB`);
      const head = readFileSync(path).subarray(0, 3);
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  } else {
    problems.push('screenshots/ is missing');
  }
  if (problems.length > 0) {
    for (const problem of problems) console.error(`main.ts: ${problem}`);
    process.exitCode = 1;
    return;
  }

  try {
    const first = buildDossier(out, caps);
    // The grader runs this program twice and compares the bytes: build the
    // dossier a second time in memory and refuse to hand in a result that
    // would differ between runs.
    const second = buildDossier(out, caps);
    // buildDossier returns a Uint8Array: compare the bytes, not the objects.
    if (!Buffer.from(first).equals(Buffer.from(second))) {
      console.error('main.ts: dossier.json is not deterministic across builds');
      process.exitCode = 1;
      return;
    }
    writeFileSync(join(out, 'dossier.json'), first);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (game: ${game.entries} entries, ${game.bytes} bytes)`);
}

main();
