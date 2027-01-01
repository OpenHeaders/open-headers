/**
 * The Safari release, whole, in one command (the Safari distribution
 * plan §4 F7): build the extension, ask the store what it holds, derive
 * the app's versions with the next upload ordinal, archive the
 * containing app with Xcode, export and upload it with an API key, then
 * make the store's version, set what is new in its nine languages,
 * attach the build and submit it for review. Runs on a Mac with Xcode.
 *
 * The store's side is `scripts/stores/safari.mjs`, which this command
 * calls before the upload and after it. It reads first and stops the
 * run before anything is spent: a version the store already holds, a
 * version in review, a release with no highlights to send. A build the
 * store already holds of this version is taken up in place of a new
 * upload, so a run that stopped midway is simply run again.
 *
 * Environment:
 *   APPLE_TEAM_ID     the developer team that signs the archive
 *   ASC_KEY_PATH      the App Store Connect API key (.p8)
 *   ASC_KEY_ID        its key id
 *   ASC_ISSUER_ID     its issuer id
 *
 * The key authenticates the export, the upload and the store's calls;
 * an App Manager key is enough for all of them. It cannot create the
 * Mac App Store provisioning profile, so the first export on a Mac that
 * has never signed this app runs with `--xcode-account`: the three ASC
 * variables are not read, Xcode's signed-in account provisions and
 * uploads, and the store's side is left to the next run with the key,
 * which takes that build up.
 *
 * Usage:
 *   pnpm run release:safari                    # the whole release, submitted for review
 *   pnpm run release:safari -- --dry-run       # read the store and say what a run would do
 *   pnpm run release:safari -- --no-submit     # stop with the version ready and the build attached
 *   pnpm run release:safari -- --new-build     # upload another build where the store holds one
 *   pnpm run release:safari -- --skip-build    # archive the existing dist/safari
 *   pnpm run release:safari -- --no-upload     # export a signed .pkg locally; the store is not asked
 *   pnpm run release:safari -- --xcode-account # provision and upload as Xcode's account
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const SAFARI = path.join(ROOT, 'safari');
const DIST = path.join(ROOT, 'dist/safari');
const PROJECT = path.join(SAFARI, 'OpenHeaders for Safari.xcodeproj');
const PROJECT_FILE = path.join(PROJECT, 'project.pbxproj');
const SCHEME = 'OpenHeaders for Safari';
const ARCHIVE_DIR = path.join(SAFARI, 'archive');
const ARCHIVE = path.join(ARCHIVE_DIR, 'OpenHeaders for Safari.xcarchive');
const EXPORT_DIR = path.join(ARCHIVE_DIR, 'export');
const STORE_SCRIPT = path.resolve(ROOT, '../../scripts/stores/safari.mjs');
/** The app's record at the store: the id in its public store address. */
const STORE_APP_ID = '6828553178';

const flag = (name: string): boolean => process.argv.includes(name);
const dryRun = flag('--dry-run');
const skipBuild = flag('--skip-build');
const upload = !flag('--no-upload');
const xcodeAccount = flag('--xcode-account');
/** The store's side runs with the key, around a real upload. */
const withStore = dryRun || (upload && !xcodeAccount);

function env(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`\n  ${name} is not set.\n`);
    process.exit(1);
  }
  return value;
}

function run(file: string, args: string[], cwd = ROOT): void {
  execFileSync(file, args, { cwd, stdio: 'inherit', env: { ...process.env, NODE_ENV: 'production' } });
}

const version: string = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

/** One phase of the store's side; its own last line is the run's when it fails. */
function store(phase: 'check' | 'send', args: string[]): void {
  try {
    execFileSync(process.execPath, [STORE_SCRIPT, phase, '--version', version, ...args], {
      stdio: 'inherit',
      env: { ...process.env, ASC_APP_ID: process.env.ASC_APP_ID ?? STORE_APP_ID },
    });
  } catch {
    process.exit(1);
  }
}

const authentication =
  xcodeAccount && !dryRun
    ? ['-allowProvisioningUpdates']
    : [
        '-authenticationKeyPath',
        env('ASC_KEY_PATH'),
        '-authenticationKeyID',
        env('ASC_KEY_ID'),
        '-authenticationKeyIssuerID',
        env('ASC_ISSUER_ID'),
        '-allowProvisioningUpdates',
      ];

// ── Build ───────────────────────────────────────────────────────────

if (dryRun || skipBuild) {
  console.log(`  Skipping build (${dryRun ? '--dry-run' : '--skip-build'})\n`);
} else {
  console.log('  Building the Safari extension...\n');
  run('pnpm', ['run', 'build:safari']);
}

// ── The store, before anything is spent ─────────────────────────────

let storeHolds = 0;
let takenUp: string | undefined;
if (withStore) {
  const answers = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'oh-safari-release-')), 'check');
  const built = fs.existsSync(DIST) ? ['--project', PROJECT_FILE, '--dist', DIST] : [];
  if (built.length === 0) console.log('  dist/safari is not built: the Xcode project is not held against it\n');
  const passed = ['--dry-run', '--no-submit', '--new-build'].filter(flag);
  store('check', [...built, '--out', answers, ...passed]);
  const answer = Object.fromEntries(
    fs
      .readFileSync(answers, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line): [string, string] => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );
  fs.rmSync(path.dirname(answers), { recursive: true, force: true });
  if (dryRun || answer.next === 'nothing') process.exit(0);
  storeHolds = Number(answer.after);
  takenUp = answer.next === 'send' ? answer.build : undefined;
}

if (!takenUp) {
  const teamId = env('APPLE_TEAM_ID');

  // ── Version (the ordinal burns on every attempt, uploaded or not) ───

  run('pnpm', ['run', 'version:safari', '--', '--bump', `--after=${storeHolds}`]);

  // ── Archive ─────────────────────────────────────────────────────────

  fs.rmSync(ARCHIVE_DIR, { recursive: true, force: true });
  fs.mkdirSync(ARCHIVE_DIR, { recursive: true });

  console.log('\n  Archiving the containing app...\n');
  run('xcodebuild', [
    '-project',
    PROJECT,
    '-scheme',
    SCHEME,
    '-configuration',
    'Release',
    '-archivePath',
    ARCHIVE,
    `DEVELOPMENT_TEAM=${teamId}`,
    '-allowProvisioningUpdates',
    'archive',
  ]);

  // ── Export + upload ─────────────────────────────────────────────────

  const exportOptions = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key>
	<string>app-store-connect</string>
	<key>destination</key>
	<string>${upload ? 'upload' : 'export'}</string>
	<key>teamID</key>
	<string>${teamId}</string>
	<key>signingStyle</key>
	<string>automatic</string>
	<key>uploadSymbols</key>
	<true/>
</dict>
</plist>
`;
  const exportOptionsPath = path.join(ARCHIVE_DIR, 'ExportOptions.plist');
  fs.writeFileSync(exportOptionsPath, exportOptions);

  console.log(`\n  ${upload ? 'Uploading to App Store Connect' : 'Exporting the signed package'}...\n`);
  run('xcodebuild', [
    '-exportArchive',
    '-archivePath',
    ARCHIVE,
    '-exportOptionsPlist',
    exportOptionsPath,
    '-exportPath',
    EXPORT_DIR,
    ...authentication,
  ]);

  if (!upload) {
    console.log(`\n  Exported to ${EXPORT_DIR}. The ordinal was burned for this attempt either way.\n`);
    process.exit(0);
  }
  console.log('\n  Uploaded. Commit safari/upload-ordinal.json with the release.\n');
  if (!withStore) {
    console.log('  Run again without --xcode-account: the store takes this build up and the version is made.\n');
    process.exit(0);
  }
}

// ── The store: the version, what is new, the build, the review ──────

const uploaded = /CURRENT_PROJECT_VERSION = ([^;]+);/.exec(fs.readFileSync(PROJECT_FILE, 'utf8'))?.[1];
const build = takenUp ?? uploaded;
if (!build) {
  console.error('\n  The Xcode project names no build number.\n');
  process.exit(1);
}
store('send', ['--build', build, ...['--no-submit'].filter(flag)]);
