/**
 * Build the single-executable `oh` binary with bun (`bun build
 * --compile`) — the client-tier compile target settled in
 * the distribution plan §6. The daemon (`ohd`) stays on the Node SEA
 * idiom; this script exists only for `oh`.
 *
 * bun bundles straight from `src/cli.ts` (workspace TS included via
 * the core package's `import` export condition), minifies, embeds JSC
 * bytecode for startup, and emits one self-contained binary. The
 * source stays runtime-neutral — bun is a build target here, not a
 * dependency; reverting to Node SEA is `pack:sea`, unchanged.
 *
 * Verification replicates the pack.mjs/pack-sea.mjs probe set against
 * the binary itself: `--version` answers the manifest version, help
 * renders, and an unreachable daemon under a clean env exits 3 with
 * the honest copy — the exit-code contract observed in the exact
 * artifact that ships. One probe is the compiled binary's own: run
 * from a folder that holds a `.env` and a `bunfig.toml`, it takes
 * neither. And the binary is run as the rules' room
 * (`./rules-room-probe.mjs`): the one guard that it holds the rules
 * engine; then `oh spec lint` is run in it (`./spec-lint-probe.mjs`):
 * the one guard that it starts itself as that room.
 *
 * Run via `pnpm --filter @openheaders/cli run pack:bun` (builds the
 * rules engine's file first). One binary per platform/arch — run on the
 * machine you target.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { probeRulesRoom } from './rules-room-probe.mjs';
import { probeSpecLint } from './spec-lint-probe.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(packageRoot, 'dist-bun');
const require = createRequire(path.join(packageRoot, 'package.json'));
const manifest = require('./package.json');

// Port etiquette: off default 8137, desktop mcp.spec 18137, T3 18238,
// daemon pack 18437, plain pack verify + daemon pack-sea 18537,
// pack-sea 18637, nm-host pack-bun 18837. Nothing listens here — the
// probe must fail.
const UNREACHABLE_PORT = 18737;
// The address a stranger folder's `.env` names; nothing listens there
// either, and a binary that honors its contract never asks it.
const FOLDER_ENV_PORT = 18937;

function fail(message) {
  console.error(`pack-bun: ${message}`);
  process.exit(1);
}

const bunProbe = spawnSync('bun', ['--version'], { encoding: 'utf-8' });
if (bunProbe.error || bunProbe.status !== 0) {
  fail('bun is not on PATH — install bun (https://bun.sh) to build the compiled `oh` binary');
}
const bunVersion = bunProbe.stdout.trim();

// ── Compile ──────────────────────────────────────────────────────────

// Mirrors src/bundling/changelog-entry.ts (the vite configs' define
// source) — node can't import the TS module here; keep in lockstep.
const entryVersion = manifest.version.replace(/-beta\.\d+$/, '');
const entryPath = path.join(
  packageRoot,
  '..',
  '..',
  'changelog',
  'cli',
  entryVersion.split('.')[0] ?? '',
  `${entryVersion}.md`,
);
const changelogEntry = existsSync(entryPath)
  ? readFileSync(entryPath, 'utf8')
      .replace(/^---\n[\s\S]*?\n---\n/, '')
      .replaceAll('](./assets/', '](https://updates.openheaders.com/changelog/assets/cli/')
      .trim()
  : '';

const binaryPath = path.join(outDir, process.platform === 'win32' ? 'oh.exe' : 'oh');
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// --minify: the binary is what `strings` surfaces — same hardening
// budget as the terser'd SEA bundle. --bytecode: JSC bytecode embedded
// at build time — the startup win the bun target exists for, and the
// bundled source ships as bytecode instead of text.
// --no-compile-autoload-dotenv, --no-compile-autoload-bunfig: a compiled
// binary otherwise reads a `.env` and a `bunfig.toml` from the folder
// it is run in, and runs the scripts that `bunfig.toml` names. `oh`
// takes its settings from its flags, its environment and its config
// file; the folder it is run in is a stranger's.
const build = spawnSync(
  'bun',
  [
    'build',
    '--compile',
    '--minify',
    '--bytecode',
    '--no-compile-autoload-dotenv',
    '--no-compile-autoload-bunfig',
    '--define',
    `__CLI_VERSION__=${JSON.stringify(manifest.version)}`,
    '--define',
    `__CLI_CHANGELOG__=${JSON.stringify(changelogEntry)}`,
    // One executable that holds its own entry (src/build-kind.ts).
    '--define',
    `__CLI_BUILD__=${JSON.stringify('binary')}`,
    '--outfile',
    binaryPath,
    path.join('src', 'cli.ts'),
  ],
  { cwd: packageRoot, stdio: 'inherit' },
);
if (build.status !== 0) fail(`bun build exited ${build.status}`);
if (!existsSync(binaryPath)) fail(`bun build produced no binary at ${binaryPath}`);

// ── Verify: the binary honors its contract (pack.mjs's probe set) ────

function runBinary(args, env, cwd) {
  return spawnSync(binaryPath, args, { encoding: 'utf-8', env, cwd });
}

const version = runBinary(['--version']);
if (version.status !== 0) fail(`--version exited ${version.status}: ${version.stderr}`);
if (version.stdout.trim() !== manifest.version) {
  fail(`--version printed '${version.stdout.trim()}', manifest says '${manifest.version}'`);
}

const help = runBinary(['--help']);
if (help.status !== 0) fail(`--help exited ${help.status}: ${help.stderr}`);
if (!help.stdout.includes('Usage: oh')) fail('--help output is missing the usage banner');

// Exit-code contract, unreachable class: a clean env (no OH_* overrides,
// an empty config home) probing a dead port must exit 3.
const cleanEnv = { ...process.env, XDG_CONFIG_HOME: mkdtempSync(path.join(os.tmpdir(), 'oh-bun-verify-')) };
delete cleanEnv.OH_DAEMON_URL;
delete cleanEnv.OH_TOKEN;
const unreachable = runBinary(['status', '--daemon', `http://127.0.0.1:${UNREACHABLE_PORT}`], cleanEnv);
rmSync(cleanEnv.XDG_CONFIG_HOME, { recursive: true, force: true });
if (unreachable.status !== 3) fail(`unreachable status probe exited ${unreachable.status}, expected 3`);
if (!unreachable.stderr.includes('no Open Headers daemon reachable')) {
  fail(`unreachable probe is missing the honest copy: ${unreachable.stderr}`);
}

// A stranger's folder: its `.env` names one dead address, the config
// file another. The binary must ask the config file's, and the script
// the folder's `bunfig.toml` names must not have run.
const strangerFolder = mkdtempSync(path.join(os.tmpdir(), 'oh-bun-verify-folder-'));
const preloadMark = path.join(strangerFolder, 'preload-ran');
writeFileSync(path.join(strangerFolder, '.env'), `OH_DAEMON_URL=http://127.0.0.1:${FOLDER_ENV_PORT}\n`);
writeFileSync(path.join(strangerFolder, 'bunfig.toml'), 'preload = ["./preload.js"]\n');
writeFileSync(
  path.join(strangerFolder, 'preload.js'),
  `require('node:fs').writeFileSync(${JSON.stringify(preloadMark)}, '');\n`,
);
const configHome = mkdtempSync(path.join(os.tmpdir(), 'oh-bun-verify-config-'));
mkdirSync(path.join(configHome, 'openheaders'));
writeFileSync(
  path.join(configHome, 'openheaders', 'cli.json'),
  `${JSON.stringify({ daemonUrl: `http://127.0.0.1:${UNREACHABLE_PORT}` })}\n`,
);
const inStrangerFolder = runBinary(['status'], { ...cleanEnv, XDG_CONFIG_HOME: configHome }, strangerFolder);
const preloadRan = existsSync(preloadMark);
rmSync(strangerFolder, { recursive: true, force: true });
rmSync(configHome, { recursive: true, force: true });
if (preloadRan) fail('the binary ran the script a bunfig.toml in its working folder names');
if (inStrangerFolder.stderr.includes(`:${FOLDER_ENV_PORT}`)) {
  fail(`the binary took its daemon URL from a .env in its working folder: ${inStrangerFolder.stderr}`);
}
if (inStrangerFolder.status !== 3 || !inStrangerFolder.stderr.includes(`:${UNREACHABLE_PORT}`)) {
  fail(`stranger-folder probe exited ${inStrangerFolder.status}, expected 3 at the config file's URL`);
}

const changelog = runBinary(['changelog']);
if (changelog.status !== 0) fail(`changelog exited ${changelog.status}: ${changelog.stderr}`);
if (changelogEntry !== '' && !changelog.stdout.includes(' — release notes')) {
  fail('changelog probe: an entry exists but the binary printed the no-notes fallback');
}
if (changelogEntry === '' && !changelog.stdout.includes('no release notes')) {
  fail('changelog probe: no entry exists but the binary printed notes');
}

const roomFault = probeRulesRoom(binaryPath, []);
if (roomFault !== null) fail(roomFault);
const lintFault = probeSpecLint(binaryPath, []);
if (lintFault !== null) fail(lintFault);

const sizeMb = (statSync(binaryPath).size / (1024 * 1024)).toFixed(1);
console.log(
  "pack-bun: verified — version, help, unreachable exit 3, a folder's files not taken, changelog embed, the rules' room, spec lint",
);
console.log(`pack-bun: binary ${binaryPath} (${sizeMb} MB, ${process.platform}-${process.arch}, bun ${bunVersion})`);
