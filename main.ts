// main.ts — hand-in program for When the Mountain Calls (program/v1).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with buildDossier from the kit library. Node 22 stdlib only.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const root = new URL('.', import.meta.url).pathname;
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(root, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
// Stages the finished game and its screenshots into the output folder,
// then asks the kit helper to assemble and validate dossier.json from them.
  const bytes = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(out, 'dossier.json'), bytes);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(err.message);
    process.exit(1);
  }
  throw err;
}
