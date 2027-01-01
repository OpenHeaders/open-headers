/**
 * Sends the extension's package to Firefox Add-ons as a new listed
 * version with the notes to the reviewer, as the Developer Hub's
 * "Submit a New Version" does: the add-ons API v5 upload, its
 * validation, then the version made from it. The version inherits the
 * license of the one before it.
 *
 * Its release notes are the extension's changelog entry's highlights, a
 * list item each: the entry's own in English, `highlights/<version>.json`
 * beside it in the eight other languages. A release without them is
 * sent all the same, with no release notes.
 *
 * The add-on's newest versions are read first, with the same
 * credential. A store that already holds the version, served or in
 * review, is left alone. Under `--dry-run` that read is the whole run.
 *
 * `--source <file>` attaches the source archive to the version once it
 * exists; without it none is sent.
 *
 * The credential is the account's JWT issuer and secret: every request
 * carries a token of its own, signed with the secret and good for a
 * minute.
 *
 * Usage: node scripts/stores/firefox.mjs --zip <file> --version <version> --notes <file> [--source <file>]
 *          [--changelog <dir>] [--dry-run]
 *   env: AMO_JWT_ISSUER, AMO_JWT_SECRET, AMO_ADDON, AMO_API_BASE (tests only)
 */

import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readHighlights } from '../lib/changelog.mjs';
import {
  describeFile,
  fail,
  heading,
  parseStoreArgs,
  poll,
  readBody,
  readNotes,
  report,
  requireEnv,
} from '../lib/store-submit.mjs';

const SCRIPT = 'firefox';
const NOTES_LIMIT = 3000;
const RELEASE_NOTES_LIMIT = 3000;
/** The store's name for each language of the app. */
const STORE_LOCALES = {
  en: 'en-US',
  de: 'de',
  es: 'es-ES',
  fr: 'fr',
  ja: 'ja',
  ko: 'ko',
  ro: 'ro',
  ru: 'ru',
  'zh-CN': 'zh-CN',
};

const args = parseStoreArgs(SCRIPT, process.argv.slice(2));
heading(`Firefox Add-ons — ${args.version}${args.dryRun ? ' (dry run)' : ''}`);
if (!args.notes) fail(SCRIPT, '--notes <file> is required: the notes to the reviewer');

const env = requireEnv(SCRIPT, ['AMO_JWT_ISSUER', 'AMO_JWT_SECRET', 'AMO_ADDON']);
const apiBase = process.env.AMO_API_BASE ?? 'https://addons.mozilla.org/api/v5';
const notes = readNotes(SCRIPT, args.notes, NOTES_LIMIT);
const versions = `/addons/addon/${env.AMO_ADDON}/versions/`;

const changelogDir = args.changelog ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../changelog');
const highlights = readHighlights(changelogDir, 'extension', args.version);
const releaseNotes = highlights.lines
  ? Object.fromEntries(
      Object.entries(STORE_LOCALES).map(([locale, storeLocale]) => [
        storeLocale,
        highlights.lines[locale].map((line) => `- ${line}`).join('\n'),
      ]),
    )
  : undefined;
for (const [storeLocale, text] of Object.entries(releaseNotes ?? {})) {
  if (text.length > RELEASE_NOTES_LIMIT) {
    fail(
      SCRIPT,
      `the release notes in ${storeLocale} hold ${text.length} characters; the store takes ${RELEASE_NOTES_LIMIT}`,
    );
  }
}
report(
  releaseNotes
    ? `release notes: ${highlights.lines.en.length} lines in ${Object.keys(releaseNotes).length} languages`
    : `no release notes: ${highlights.reason}`,
);

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function token() {
  const issuedAt = Math.floor(Date.now() / 1000);
  const claims = { iss: env.AMO_JWT_ISSUER, jti: randomUUID(), iat: issuedAt, exp: issuedAt + 60 };
  const signed = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(claims)}`;
  return `${signed}.${createHmac('sha256', env.AMO_JWT_SECRET).update(signed).digest('base64url')}`;
}

async function api(method, route, body, contentType) {
  const response = await fetch(`${apiBase}${route}`, {
    method,
    headers: { authorization: `JWT ${token()}`, ...(contentType ? { 'content-type': contentType } : {}) },
    body,
  });
  const payload = await readBody(response);
  if (!response.ok) {
    fail(SCRIPT, `${method} ${route}: HTTP ${response.status} ${payload.text ?? JSON.stringify(payload)}`);
  }
  return payload;
}

const fileField = (file) => [new Blob([readFileSync(file)]), path.basename(file)];

const held = (await api('GET', `${versions}?filter=all_without_unlisted&page_size=10`)).results ?? [];
report(
  held.length > 0
    ? `the store's newest version is ${held[0].version} (${held[0].file?.status ?? 'no state'})`
    : 'the store holds no listed version',
);
const same = held.find((version) => version.version === args.version);
if (same) {
  report(`the store already holds ${args.version} (${same.file?.status ?? 'no state'}): nothing sent`);
  process.exit(0);
}

if (args.dryRun) {
  report(
    `dry run: would upload ${describeFile(args.zip)} as a listed version with ${notes.length} characters of notes`,
  );
  report(
    args.source ? `dry run: would attach ${describeFile(args.source)} as its source` : 'dry run: no source archive',
  );
  process.exit(0);
}

const form = new FormData();
form.set('upload', ...fileField(args.zip));
form.set('channel', 'listed');
const upload = await api('POST', '/addons/upload/', form);
report(`uploaded ${describeFile(args.zip)}: ${upload.uuid}`);

const validated = await poll(async () => {
  const detail = await api('GET', `/addons/upload/${upload.uuid}/`);
  return detail.processed ? detail : undefined;
});
if (!validated) fail(SCRIPT, `upload ${upload.uuid} was not validated in time: no version made`);
if (!validated.valid) {
  for (const message of validated.validation?.messages ?? []) report(`${message.type}: ${message.message}`);
  fail(SCRIPT, 'the store found the package not valid: no version made');
}
if (validated.version !== args.version) {
  fail(SCRIPT, `the store read version ${validated.version} from the package, not ${args.version}: no version made`);
}

const version = await api(
  'POST',
  versions,
  JSON.stringify({
    upload: upload.uuid,
    approval_notes: notes,
    ...(releaseNotes ? { release_notes: releaseNotes } : {}),
  }),
  'application/json',
);
report(
  `version ${version.version} made (${version.file?.status ?? 'no state'}), license ${version.license?.slug ?? 'not named'}`,
);
if (version.edit_url) report(`its page: ${version.edit_url}`);

if (args.source) {
  const source = new FormData();
  source.set('source', ...fileField(args.source));
  await api('PATCH', `${versions}${version.id}/`, source);
  report(`source attached: ${describeFile(args.source)}`);
}
