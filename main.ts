/**
 * Deterministic entry exporter for Sunward Terraces (make.fun program/v1).
 * Copies static game/ and screenshots/ assets to /output (or MAKEFUN_OUTPUT_DIR)
 * and builds /output/dossier.json using the vendored makefun-game library.
 */
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function exportStaticEntry(sourceRoot: string, targetRoot: string): void {
  mkdirSync(targetRoot, { recursive: true });
  const gameTarget = join(targetRoot, 'game');
  const shotsTarget = join(targetRoot, 'screenshots');

  rmSync(gameTarget, { recursive: true, force: true });
  rmSync(shotsTarget, { recursive: true, force: true });

  cpSync(join(sourceRoot, 'game'), gameTarget, { recursive: true });
  mkdirSync(shotsTarget, { recursive: true });
  const shotsSource = join(sourceRoot, 'screenshots');
  if (existsSync(shotsSource)) {
    cpSync(shotsSource, shotsTarget, { recursive: true });
  }
}

exportStaticEntry(REPO_ROOT, OUTPUT_DIR);

try {
  const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
} catch (error) {
  if (error instanceof DossierError) {
    console.error(`Dossier gate error [${error.limit ?? 'input'}]: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
