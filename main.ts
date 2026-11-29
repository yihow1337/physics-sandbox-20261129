// GIRDERFALL hand-in program (Node 22, standard library only; no install, no build).
// It copies the playable game (game/) and its screenshots (screenshots/) to /output
// and writes /output/dossier.json with the vendored make.fun library, which is the
// summary the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Then `node serve.ts` serves game/ at http://localhost:8080 to play it in Chrome.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (its gate.json). Only text_max_bytes shapes the dossier
// bytes; the rest make this program refuse anything the scorer itself would refuse,
// so a local run tells me before I submit.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy a directory tree from the repository into /output. */
function handIn(name: string): void {
  const from = join(here, name);
  if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
  cpSync(from, join(out, name), { recursive: true });
}

mkdirSync(out, { recursive: true });
handIn('game');
handIn('screenshots');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; surface it with a little context so a
  // local run is where I read it, since the grader keeps a run's output from me.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(describeOutput(out));
  process.exitCode = 1;
}

/** A short inventory of what landed in /output, to read a refusal against. */
function describeOutput(dir: string): string {
  const lines: string[] = [];
  for (const top of ['game', 'screenshots']) {
    const path = join(dir, top);
    if (!existsSync(path)) {
      lines.push(`  ${top}/ is missing`);
      continue;
    }
    const entries = readdirSync(path, { withFileTypes: true });
    const files = entries.filter((e) => e.isFile()).length;
    const dirs = entries.filter((e) => e.isDirectory()).length;
    lines.push(`  ${top}/ has ${files} files and ${dirs} directories at its root`);
    if (top === 'screenshots') {
      for (const e of entries) {
        if (e.isFile()) lines.push(`    ${e.name}: ${lstatSync(join(path, e.name)).size} bytes`);
      }
    }
  }
  return lines.join('\n');
}
