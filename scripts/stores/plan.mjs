/**
 * Decides what a store run does, for each of the three stores: `submit`
 * (the package is sent and submitted), `dry-run` (the store is read and
 * what would be sent is printed) or `skip`.
 *
 * Only a stable release whose extension has a changelog entry reaches a
 * store: the tag is a bare stable one, the extension's version is the
 * tag's, and `changelog/extension/<year>/<version>.md` reads
 * `channel: stable`. Anything else plans `go=false` and says why.
 *
 * A run a release started submits to the stores `--submit` lists (the
 * repository's switch) and rehearses the others. A run started by hand
 * runs the store it names, or all three, as a dry run unless it says
 * otherwise; only such a run may ask for Firefox's source archive.
 *
 * Prints `key=value` lines for the job's outputs — each store's mode,
 * and `stores`, the ones that run, which is all the build builds; the
 * reasons go to the log as notices.
 *
 * Usage: node scripts/stores/plan.mjs --tag <tag> --event <release|manual>
 *          [--submit <chrome,edge,firefox>] [--store <all|chrome|edge|firefox>]
 *          [--dry-run <true|false>] [--firefox-source <true|false>] [--root <dir>]
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseFrontmatter } from '../lib/changelog.mjs';

const STORES = ['chrome', 'edge', 'firefox'];

function fail(message) {
  console.error(`plan: ${message}`);
  process.exit(1);
}

const options = {};
const argv = process.argv.slice(2);
for (let index = 0; index < argv.length; index += 2) {
  const flag = argv[index];
  if (!flag.startsWith('--') || argv[index + 1] === undefined) fail(`unknown argument ${flag}`);
  options[flag.slice(2)] = argv[index + 1];
}

const { tag, event } = options;
if (!tag || !['release', 'manual'].includes(event)) fail('usage: plan.mjs --tag <tag> --event <release|manual> …');
const root = options.root ?? process.cwd();
const store = options.store || 'all';
if (store !== 'all' && !STORES.includes(store)) fail(`--store names no store: ${store}`);
const listed = (options.submit ?? '')
  .split(',')
  .map((name) => name.trim().toLowerCase())
  .filter(Boolean);
const strangers = listed.filter((name) => !STORES.includes(name));
if (strangers.length > 0) fail(`--submit names no store: ${strangers.join(', ')}`);

function plan(go, version, modes, source) {
  console.log(`go=${go}`);
  console.log(`version=${version}`);
  for (const name of STORES) console.log(`${name}=${modes[name] ?? 'skip'}`);
  console.log(`stores=${STORES.filter((name) => modes[name] !== undefined).join(',')}`);
  console.log(`firefox_source=${source}`);
  process.exit(0);
}

function nothing(version, reason) {
  console.error(`::notice::no store run for ${tag}: ${reason}`);
  plan(false, version, {}, false);
}

const version = JSON.parse(readFileSync(path.join(root, 'apps/extension/package.json'), 'utf8')).version;

if (!/^v[1-9]\d{3}\.[1-9]\d?\.(0|[1-9]\d*)$/.test(tag)) nothing(version, 'not a stable release tag');
if (tag !== `v${version}`) fail(`the extension is ${version} at ${tag}: a store takes the release's own version`);

const entryFile = path.join(root, 'changelog/extension', version.split('.')[0], `${version}.md`);
if (!existsSync(entryFile)) nothing(version, `the extension has no changelog entry for ${version}`);
const channel = parseFrontmatter(readFileSync(entryFile, 'utf8')).fields?.channel;
if (channel !== 'stable') nothing(version, `the extension's entry for ${version} reads channel ${channel ?? 'none'}`);

const modes = {};
for (const name of STORES) {
  if (event === 'release') modes[name] = listed.includes(name) ? 'submit' : 'dry-run';
  else if (store === 'all' || store === name) modes[name] = options['dry-run'] === 'false' ? 'submit' : 'dry-run';
}
plan(true, version, modes, event === 'manual' && options['firefox-source'] === 'true' && modes.firefox !== undefined);
