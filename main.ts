// Ember Clash — the entrypoint that hands the game in (Node 22, standard library only).
//
// The game itself lives in game/ beside this file: plain static files a desktop
// browser opens offline, no network requests. This program's whole job is to
// assemble the hand-in: copy game/ and screenshots/ into the output directory
// and write dossier.json there, the summary the judge reads, built by the
// vendored make.fun library. Run it locally with an output directory of your
// choosing:
//
//   mkdir -p out; MAKEFUN_OUTPUT_DIR=out node main.ts
//
// With no MAKEFUN_OUTPUT_DIR set it writes to /output, which is where the
// grader expects the hand-in.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// The folder this file sits in, worked out from its own location so the
// program behaves the same no matter which directory it is launched from.
const entryDir = dirname(decodeURIComponent(new URL(import.meta.url).pathname));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's limits, taken from the competition's gate. Only the text
// budget shapes the dossier's bytes; the rest are the limits the scorer
// would refuse an entry over, so this program fails the same way locally
// instead of handing in something the scorer would reject.
const TEXT_BUDGET_BYTES = 160 * 1024;
const MAX_SHOTS = 4;
const MAX_SHOT_BYTES = 256 * 1024;
const MAX_GAME_ENTRIES = 993;
const MAX_GAME_BYTES = 48 * 1024 * 1024;
const MAX_PATH_BYTES = 1000;
const MAX_PAGE_BYTES = 1024 * 1024;

const dossierCaps: DossierCaps = {
  text_max_bytes: TEXT_BUDGET_BYTES,
  screenshots: { max: MAX_SHOTS, max_bytes: MAX_SHOT_BYTES },
  game_max_files: MAX_GAME_ENTRIES,
  game_max_bytes: MAX_GAME_BYTES,
  game_path_max_bytes: MAX_PATH_BYTES,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (caught) {
  if (!(caught instanceof DossierError)) throw caught;
  // buildDossier stops at its first refusal; the walk below names every
  // problem it could have met, so a failed local run says what is wrong.
  for (const line of findRefusals(outputDir)) console.error(`  ${line}`);
  console.error(`main.ts: no dossier.json written: ${caught.message}`);
  process.exit(1);
}

// A walk of the assembled output that lists, in plain words, every reason
// buildDossier could have refused it. It reads only directory listings,
// file sizes and the first bytes of each screenshot — nothing else. The
// limits it checks are the same constants the caps above are built from,
// so the report and the dossier can never disagree about a cap.
function findRefusals(outDir: string): string[] {
  const problems: string[] = [];
  const fmt = (n: number): string => n.toLocaleString('en-US');

  const gameDir = join(outDir, 'game');
  let gameStat;
  try {
    gameStat = statSync(gameDir);
  } catch {
    gameStat = undefined;
  }
  if (gameStat === undefined || !gameStat.isDirectory()) {
    problems.push('game/ is missing or is not a directory');
  } else {
    let entryCount = 0;
    let bytes = 0;
    let pageFound = false;
    let pageBytes = 0;
    const queue: string[] = [''];
    while (queue.length > 0) {
      const rel = queue.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        problems.push(`game/${rel === '' ? '' : `${rel}/`} cannot be read`);
        continue;
      }
      for (const item of listing) {
        const relPath = rel === '' ? item.name : `${rel}/${item.name}`;
        entryCount += 1;
        const full = join(gameDir, relPath);
        let st;
        try {
          st = statSync(full);
        } catch {
          problems.push(`game/${relPath} cannot be read`);
          continue;
        }
        if (st.isDirectory()) queue.push(relPath);
        else if (st.isFile()) {
          bytes += st.size;
          if (relPath === 'index.html') {
            pageFound = true;
            pageBytes = st.size;
          }
        } else {
          problems.push(`game/${relPath} is a link or special file, not a plain file`);
        }
      }
    }
    if (entryCount > MAX_GAME_ENTRIES) problems.push(`game/ holds ${fmt(entryCount)} files and directories (max ${fmt(MAX_GAME_ENTRIES)})`);
    if (bytes > MAX_GAME_BYTES) problems.push(`game/'s files come to ${fmt(bytes)} bytes (max ${fmt(MAX_GAME_BYTES)})`);
    if (!pageFound) problems.push('game/index.html is missing');
    else if (pageBytes > MAX_PAGE_BYTES) problems.push(`game/index.html is ${fmt(pageBytes)} bytes (max ${fmt(MAX_PAGE_BYTES)})`);
  }

  const shotsDir = join(outDir, 'screenshots');
  let shotsStat;
  try {
    shotsStat = statSync(shotsDir);
  } catch {
    shotsStat = undefined;
  }
  if (shotsStat === undefined || !shotsStat.isDirectory()) {
    problems.push('screenshots/ is missing or is not a directory');
  } else {
    const names = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    names.sort();
    if (names.length === 0) problems.push('screenshots/ holds no image');
    if (names.length > MAX_SHOTS) problems.push(`screenshots/ holds ${names.length} images (max ${MAX_SHOTS})`);
    for (const name of names) {
      const full = join(shotsDir, name);
      const size = statSync(full).size;
      if (size > MAX_SHOT_BYTES) problems.push(`screenshots/${name} is ${fmt(size)} bytes (max ${fmt(MAX_SHOT_BYTES)})`);
      const head = readFileSync(full).subarray(0, 3);
      const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e;
      const jpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!png && !jpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}
