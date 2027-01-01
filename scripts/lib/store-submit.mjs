/**
 * What the store submission scripts share: their arguments, the
 * line they print for a package, the run's report, and the wait between
 * two looks at a store's answer. A report line goes to the log and to
 * the job's summary; nothing of a credential is ever handed to it.
 */

import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

/** How long a script waits between two looks, and how many looks it takes. */
export const POLL_MS = Number(process.env.STORE_POLL_MS ?? 5000);
export const POLL_LOOKS = 60;

/**
 * `--zip <file> --version <version> [--notes <file>] [--source <file>] [--changelog <dir>] [--dry-run]`.
 * Exits with the usage line on anything else.
 */
export function parseStoreArgs(script, argv) {
  const args = { dryRun: false };
  for (let index = 0; index < argv.length; index++) {
    const flag = argv[index];
    if (flag === '--dry-run') {
      args.dryRun = true;
    } else if (
      ['--zip', '--version', '--notes', '--source', '--changelog'].includes(flag) &&
      argv[index + 1] !== undefined
    ) {
      args[flag.slice(2)] = argv[++index];
    } else {
      fail(script, `unknown argument ${flag}`);
    }
  }
  if (!args.zip || !args.version) {
    fail(
      script,
      `usage: ${script}.mjs --zip <file> --version <version> [--notes <file>] [--source <file>] [--dry-run]`,
    );
  }
  return args;
}

export function fail(script, message) {
  report(`FAILED: ${message}`);
  console.error(`${script}: ${message}`);
  process.exit(1);
}

/** The named variables, or an exit that names the ones that are missing. */
export function requireEnv(script, names) {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) fail(script, `${missing.join(', ')} must be set`);
  return Object.fromEntries(names.map((name) => [name, process.env[name]]));
}

/** A package as a report names it: the file, its size, its SHA-256. */
export function describeFile(file) {
  const bytes = readFileSync(file);
  return `${path.basename(file)} (${statSync(file).size} bytes, sha256 ${createHash('sha256').update(bytes).digest('hex')})`;
}

/** A notes file's text, held to the store's limit before any call is made. */
export function readNotes(script, file, limit) {
  const text = readFileSync(file, 'utf8').trim();
  if (text.length === 0) fail(script, `${file} is empty`);
  if (text.length > limit) fail(script, `${file} holds ${text.length} characters; the store takes ${limit}`);
  return text;
}

export function heading(title) {
  console.log(title);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${title}\n\n`);
}

export function report(line) {
  console.log(`  ${line}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${line}\n`);
}

/**
 * Asks `look` until it returns something other than `undefined`, at most
 * `looks` times; `undefined` when the store never answered.
 */
export async function poll(look, looks = POLL_LOOKS) {
  for (let attempt = 0; attempt < looks; attempt++) {
    const answer = await look();
    if (answer !== undefined) return answer;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  return undefined;
}

/** A response's body as JSON, or its text under `text` when it is not JSON. */
export async function readBody(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { text };
  }
}
