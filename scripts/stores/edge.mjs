/**
 * Sends the extension's package to Microsoft Edge Add-ons and publishes
 * the submission with the notes for certification, as Partner Center's
 * upload and Publish do: the Add-ons API v1.1 package upload and its
 * operation, then the publish and its operation.
 *
 * The API has no read call, so the version the store serves is read
 * first from the store's public product details. A store that already
 * serves the version is left alone. Under `--dry-run` that read is the
 * whole run: the credentials are checked for presence and never sent.
 *
 * A publish the store refuses because a submission is in review
 * (`InProgressSubmission`) is reported and fails the run; it is never
 * made again here, and the review is left to end: the store is started
 * again by hand after it.
 *
 * Usage: node scripts/stores/edge.mjs --zip <file> --version <version> --notes <file> [--dry-run]
 *   env: EDGE_CLIENT_ID, EDGE_API_KEY, EDGE_PRODUCT_ID, EDGE_EXT_ID,
 *        EDGE_API_BASE and EDGE_STORE_BASE (tests only)
 */

import { readFileSync } from 'node:fs';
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

const SCRIPT = 'edge';
const NOTES_LIMIT = 2000;

const args = parseStoreArgs(SCRIPT, process.argv.slice(2));
heading(`Microsoft Edge Add-ons — ${args.version}${args.dryRun ? ' (dry run)' : ''}`);
if (!args.notes) fail(SCRIPT, '--notes <file> is required: the notes for certification');

const env = requireEnv(SCRIPT, ['EDGE_CLIENT_ID', 'EDGE_API_KEY', 'EDGE_PRODUCT_ID', 'EDGE_EXT_ID']);
const apiBase = process.env.EDGE_API_BASE ?? 'https://api.addons.microsoftedge.microsoft.com';
const storeBase = process.env.EDGE_STORE_BASE ?? 'https://microsoftedge.microsoft.com';
const notes = readNotes(SCRIPT, args.notes, NOTES_LIMIT);
const submissions = `/v1/products/${env.EDGE_PRODUCT_ID}/submissions`;

async function servedVersion() {
  try {
    const response = await fetch(`${storeBase}/addons/getproductdetailsbycrxid/${env.EDGE_EXT_ID}`);
    if (!response.ok) return undefined;
    return (await readBody(response)).version;
  } catch {
    return undefined;
  }
}

const served = await servedVersion();
report(served ? `the store serves ${served}` : 'the version the store serves could not be read');
if (served === args.version) {
  report(`the store already holds ${args.version}: nothing sent`);
  process.exit(0);
}

if (args.dryRun) {
  report(`dry run: would upload ${describeFile(args.zip)} and publish it with ${notes.length} characters of notes`);
  process.exit(0);
}

async function api(method, route, body, contentType) {
  const response = await fetch(`${apiBase}${route}`, {
    method,
    headers: {
      authorization: `ApiKey ${env.EDGE_API_KEY}`,
      'x-clientid': env.EDGE_CLIENT_ID,
      ...(contentType ? { 'content-type': contentType } : {}),
    },
    body,
  });
  const payload = await readBody(response);
  if (!response.ok) {
    fail(SCRIPT, `${method} ${route}: HTTP ${response.status} ${payload.message ?? payload.text ?? ''}`.trim());
  }
  return { payload, location: response.headers.get('location') };
}

/** Starts an operation and waits for its end; the `Location` header carries its id. */
async function operation(what, route, body, contentType, statusRoute) {
  const { location } = await api('POST', route, body, contentType);
  const id = location?.split('/').pop();
  if (!id) fail(SCRIPT, `${what}: the store named no operation`);
  const ended = await poll(async () => {
    const { payload } = await api('GET', `${statusRoute}/${id}`);
    return payload.status === 'InProgress' ? undefined : payload;
  });
  if (!ended) fail(SCRIPT, `${what}: operation ${id} did not end; read its state in Partner Center`);
  if (ended.status !== 'Succeeded') {
    const errors = (ended.errors ?? []).map((error) => (typeof error === 'string' ? error : error.message)).join('; ');
    const next =
      ended.errorCode === 'InProgressSubmission' ? ' — start this store again by hand when the review has ended' : '';
    const said = `${ended.status} ${ended.errorCode ?? ''} ${ended.message ?? ''} ${errors}`
      .replace(/\s+/g, ' ')
      .trim();
    fail(SCRIPT, `${what}: ${said}${next}`);
  }
  report(`${what}: ${ended.message ?? ended.status}`);
}

await operation(
  `upload of ${describeFile(args.zip)}`,
  `${submissions}/draft/package`,
  readFileSync(args.zip),
  'application/zip',
  `${submissions}/draft/package/operations`,
);
await operation('publish', submissions, JSON.stringify({ notes }), 'application/json', `${submissions}/operations`);
