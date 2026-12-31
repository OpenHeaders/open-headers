/**
 * Sends the extension's package to the Chrome Web Store and submits it
 * for review, as the developer dashboard's upload and Submit do: the
 * store's API v2 `upload`, then `publish` with the item's saved
 * settings, then one read of the item's status for the report.
 *
 * The item's status is read first, with the same credential. A store
 * that already serves the version, or holds it in review, is left
 * alone. Under `--dry-run` that read is the whole run: nothing is
 * uploaded and nothing is submitted.
 *
 * A review in progress is never disturbed: reviews take days, and a
 * release that cancelled the one before it would start that wait again.
 * While another version is in review nothing is sent and the run
 * fails; the store is started again by hand once the review has ended.
 *
 * The credential is a service account's JSON key (the account's email
 * is added under Account in the developer dashboard): a token is asked
 * for with an assertion the key signs.
 *
 * Usage: node scripts/stores/chrome.mjs --zip <file> --version <version> [--dry-run]
 *   env: CWS_SERVICE_ACCOUNT_KEY, CWS_PUBLISHER_ID, CWS_ITEM_ID,
 *        CWS_API_BASE and CWS_TOKEN_URL (tests only)
 */

import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  describeFile,
  fail,
  heading,
  parseStoreArgs,
  poll,
  readBody,
  report,
  requireEnv,
} from '../lib/store-submit.mjs';

const SCRIPT = 'chrome';
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
const TOKEN_AUDIENCE = 'https://oauth2.googleapis.com/token';

const args = parseStoreArgs(SCRIPT, process.argv.slice(2));
heading(`Chrome Web Store — ${args.version}${args.dryRun ? ' (dry run)' : ''}`);

const env = requireEnv(SCRIPT, ['CWS_SERVICE_ACCOUNT_KEY', 'CWS_PUBLISHER_ID', 'CWS_ITEM_ID']);
const apiBase = process.env.CWS_API_BASE ?? 'https://chromewebstore.googleapis.com';
const tokenUrl = process.env.CWS_TOKEN_URL ?? TOKEN_AUDIENCE;
const item = `publishers/${env.CWS_PUBLISHER_ID}/items/${env.CWS_ITEM_ID}`;

let key;
try {
  key = JSON.parse(env.CWS_SERVICE_ACCOUNT_KEY);
} catch {
  fail(SCRIPT, 'CWS_SERVICE_ACCOUNT_KEY is not a JSON key file');
}
if (!key.client_email || !key.private_key) fail(SCRIPT, 'CWS_SERVICE_ACCOUNT_KEY names no client_email or private_key');

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

async function accessToken() {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT', ...(key.private_key_id ? { kid: key.private_key_id } : {}) };
  const claims = { iss: key.client_email, scope: SCOPE, aud: TOKEN_AUDIENCE, iat: issuedAt, exp: issuedAt + 600 };
  const signed = `${encode(header)}.${encode(claims)}`;
  const signature = createSign('RSA-SHA256').update(signed).sign(key.private_key).toString('base64url');
  const response = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${signed}.${signature}`,
    }),
  });
  const body = await readBody(response);
  if (!response.ok || !body.access_token) {
    fail(SCRIPT, `no token: HTTP ${response.status} ${body.error ?? ''} ${body.error_description ?? ''}`.trim());
  }
  return body.access_token;
}

const token = await accessToken();

async function api(method, route, body, contentType) {
  const response = await fetch(`${apiBase}${route}`, {
    method,
    headers: { authorization: `Bearer ${token}`, ...(contentType ? { 'content-type': contentType } : {}) },
    body,
  });
  const payload = await readBody(response);
  if (!response.ok) {
    const error = payload.error ?? {};
    fail(
      SCRIPT,
      `${method} ${route}: HTTP ${response.status} ${error.status ?? ''} ${error.message ?? payload.text ?? ''}`.trim(),
    );
  }
  return payload;
}

const versionsOf = (revision) => (revision?.distributionChannels ?? []).map((channel) => channel.crxVersion);

async function readStatus() {
  const status = await api('GET', `/v2/${item}:fetchStatus`);
  const published = versionsOf(status.publishedItemRevisionStatus);
  const submitted = status.submittedItemRevisionStatus;
  report(`the store serves ${published.join(', ') || 'no version'}`);
  if (submitted) report(`submitted: ${versionsOf(submitted).join(', ') || 'no version'} (${submitted.state})`);
  if (status.warned) report('the item carries a policy warning: see the developer dashboard');
  if (status.takenDown) report('the item is taken down: see the developer dashboard');
  return { status, published, submitted };
}

const before = await readStatus();
const inReview = before.submitted && ['PENDING_REVIEW', 'STAGED'].includes(before.submitted.state);
if (before.published.includes(args.version) || (inReview && versionsOf(before.submitted).includes(args.version))) {
  report(`the store already holds ${args.version}: nothing sent`);
  process.exit(0);
}

if (inReview) {
  const waiting = `${versionsOf(before.submitted).join(', ') || 'another version'} is in review (${before.submitted.state})`;
  const next = 'start this store again by hand when the review has ended';
  if (!args.dryRun) fail(SCRIPT, `${waiting}: nothing sent; ${next}`);
  report(`dry run: ${waiting}; a run that submits would send nothing and fail: ${next}`);
  process.exit(0);
}

if (args.dryRun) {
  report(`dry run: would upload ${describeFile(args.zip)} and submit it for review`);
  process.exit(0);
}

const upload = await api('POST', `/upload/v2/${item}:upload`, readFileSync(args.zip), 'application/zip');
report(
  `uploaded ${describeFile(args.zip)}: ${upload.uploadState}${upload.crxVersion ? `, version ${upload.crxVersion}` : ''}`,
);

let uploadState = upload.uploadState;
if (uploadState === 'IN_PROGRESS') {
  uploadState = await poll(async () => {
    const state = (await api('GET', `/v2/${item}:fetchStatus`)).lastAsyncUploadState;
    return state === 'IN_PROGRESS' ? undefined : state;
  });
  report(`the upload ended ${uploadState ?? 'without an answer'}`);
}
if (uploadState !== 'SUCCEEDED')
  fail(SCRIPT, `the upload did not succeed (${uploadState ?? 'no answer'}): nothing submitted`);
if (upload.crxVersion && upload.crxVersion !== args.version) {
  fail(SCRIPT, `the store read version ${upload.crxVersion} from the package, not ${args.version}: nothing submitted`);
}

const published = await api('POST', `/v2/${item}:publish`, '{}', 'application/json');
report(`submitted for review: ${published.state}`);
for (const warning of published.warningInfo?.warnings ?? [])
  report(`warning ${warning.reason}: ${warning.description}`);

await readStatus();
