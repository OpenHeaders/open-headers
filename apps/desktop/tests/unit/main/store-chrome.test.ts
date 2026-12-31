/**
 * Behavior of `scripts/stores/chrome.mjs` — the release step that sends
 * the extension's package to the Chrome Web Store and submits it for
 * review. Run as a child process against a stand-in for the token
 * endpoint and the store's API, so each branch is observed as the
 * requests it makes.
 */

import { createVerify, generateKeyPairSync } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type Answer,
  calls,
  closeStore,
  PACKAGE_BYTES,
  runStoreScript,
  type Seen,
  stageFiles,
  startStore,
} from './store-submit-harness';

const VERSION = '2026.12.3';
const ITEM = 'publishers/publisher-1/items/item-1';
const STATUS = `GET /v2/${ITEM}:fetchStatus`;
const UPLOAD = `POST /upload/v2/${ITEM}:upload`;
const PUBLISH = `POST /v2/${ITEM}:publish`;

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const SERVICE_ACCOUNT_KEY = JSON.stringify({
  client_email: 'john.doe@openheaders-io.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  private_key_id: 'key-1',
});

type Status = { published?: string; submitted?: { version: string; state: string }; lastAsyncUploadState?: string };

function statusBody(status: Status) {
  return {
    name: ITEM,
    itemId: 'item-1',
    ...(status.published
      ? {
          publishedItemRevisionStatus: { state: 'PUBLISHED', distributionChannels: [{ crxVersion: status.published }] },
        }
      : {}),
    ...(status.submitted
      ? {
          submittedItemRevisionStatus: {
            state: status.submitted.state,
            distributionChannels: [{ crxVersion: status.submitted.version }],
          },
        }
      : {}),
    ...(status.lastAsyncUploadState ? { lastAsyncUploadState: status.lastAsyncUploadState } : {}),
  };
}

/** The store as it answers by default: 2026.12.2 served, an upload taken at once, a submission in review. */
function store(overrides: (seen: Seen, earlier: Seen[]) => Answer | undefined = () => undefined) {
  return startStore((seen, earlier) => {
    const override = overrides(seen, earlier);
    if (override) return override;
    if (seen.url === '/token') return { body: { access_token: 'token-1', token_type: 'Bearer', expires_in: 3600 } };
    if (seen.url.endsWith(':fetchStatus')) return { body: statusBody({ published: '2026.12.2' }) };
    if (seen.url.endsWith(':upload')) return { body: { name: ITEM, uploadState: 'SUCCEEDED', crxVersion: VERSION } };
    if (seen.url.endsWith(':publish')) return { body: { name: ITEM, state: 'PENDING_REVIEW' } };
    return { status: 404, body: { error: { code: 404, status: 'NOT_FOUND', message: 'no such method' } } };
  });
}

function run(base: string, flags: string[] = [], env: Record<string, string> = {}) {
  const { zip } = stageFiles();
  return runStoreScript('chrome', ['--zip', zip, '--version', VERSION, ...flags], {
    CWS_SERVICE_ACCOUNT_KEY: SERVICE_ACCOUNT_KEY,
    CWS_PUBLISHER_ID: 'publisher-1',
    CWS_ITEM_ID: 'item-1',
    CWS_API_BASE: base,
    CWS_TOKEN_URL: `${base}/token`,
    ...env,
  });
}

afterEach(closeStore);

describe('stores/chrome', () => {
  it('asks for a token with an assertion the service account key signed', async () => {
    const { base, requests } = await store();
    await run(base, ['--dry-run']);

    const form = new URLSearchParams(requests[0].body.toString());
    expect(requests[0].headers['content-type']).toBe('application/x-www-form-urlencoded');
    expect(form.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer');
    const [header, claims, signature] = (form.get('assertion') ?? '').split('.');
    expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({ alg: 'RS256', typ: 'JWT', kid: 'key-1' });
    const claimSet = JSON.parse(Buffer.from(claims, 'base64url').toString());
    expect(claimSet).toMatchObject({
      iss: 'john.doe@openheaders-io.iam.gserviceaccount.com',
      scope: 'https://www.googleapis.com/auth/chromewebstore',
      aud: 'https://oauth2.googleapis.com/token',
    });
    expect(claimSet.exp - claimSet.iat).toBe(600);
    expect(createVerify('RSA-SHA256').update(`${header}.${claims}`).verify(publicKey, signature, 'base64url')).toBe(
      true,
    );
  });

  it('only reads under --dry-run', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base, ['--dry-run']);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS]);
    expect(requests[1].headers.authorization).toBe('Bearer token-1');
    expect(stdout).toContain('the store serves 2026.12.2');
    expect(stdout).toContain(`dry run: would upload open-headers-store-v${VERSION}.zip (${PACKAGE_BYTES.length} bytes`);
  });

  it('uploads the package, submits it for review and reads the status once more', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS, UPLOAD, PUBLISH, STATUS]);
    expect(requests[2].body.equals(PACKAGE_BYTES)).toBe(true);
    expect(requests[2].headers['content-type']).toBe('application/zip');
    expect(requests[3].body.toString()).toBe('{}');
    expect(stdout).toContain(`SUCCEEDED, version ${VERSION}`);
    expect(stdout).toContain('submitted for review: PENDING_REVIEW');
  });

  it('sends nothing to a store that already serves the version', async () => {
    const { base, requests } = await store((seen) =>
      seen.url.endsWith(':fetchStatus') ? { body: statusBody({ published: VERSION }) } : undefined,
    );
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS]);
    expect(stdout).toContain(`the store already holds ${VERSION}: nothing sent`);
  });

  it('sends nothing to a store that holds the version in review', async () => {
    const { base, requests } = await store((seen) =>
      seen.url.endsWith(':fetchStatus')
        ? { body: statusBody({ published: '2026.12.2', submitted: { version: VERSION, state: 'PENDING_REVIEW' } }) }
        : undefined,
    );
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS]);
    expect(stdout).toContain(`submitted: ${VERSION} (PENDING_REVIEW)`);
  });

  it.each(['PENDING_REVIEW', 'STAGED'])('sends nothing and fails while another version is %s', async (state) => {
    const { base, requests } = await store((seen) =>
      seen.url.endsWith(':fetchStatus')
        ? { body: statusBody({ published: '2026.12.1', submitted: { version: '2026.12.2', state } }) }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual(['POST /token', STATUS]);
    expect(stderr).toContain(`2026.12.2 is in review (${state}): nothing sent`);
    expect(stderr).toContain('start this store again by hand when the review has ended');
  });

  it('says under --dry-run that a run would fail while another version is in review', async () => {
    const { base, requests } = await store((seen) =>
      seen.url.endsWith(':fetchStatus')
        ? { body: statusBody({ published: '2026.12.1', submitted: { version: '2026.12.2', state: 'PENDING_REVIEW' } }) }
        : undefined,
    );
    const { code, stdout } = await run(base, ['--dry-run']);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS]);
    expect(stdout).toContain('dry run: 2026.12.2 is in review (PENDING_REVIEW)');
    expect(stdout).toContain('a run that submits would send nothing and fail');
    expect(stdout).not.toContain('would upload');
  });

  it('sends the version again after the store rejected it', async () => {
    const { base, requests } = await store((seen, earlier) =>
      seen.url.endsWith(':fetchStatus') && earlier.length === 1
        ? { body: statusBody({ published: '2026.12.2', submitted: { version: VERSION, state: 'REJECTED' } }) }
        : undefined,
    );
    const { code } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS, UPLOAD, PUBLISH, STATUS]);
  });

  it('waits for an upload the store is still processing', async () => {
    const { base, requests } = await store((seen, earlier) => {
      if (seen.url.endsWith(':upload')) return { body: { name: ITEM, uploadState: 'IN_PROGRESS' } };
      if (!seen.url.endsWith(':fetchStatus')) return undefined;
      const looks = earlier.filter((request) => request.url.endsWith(':fetchStatus')).length;
      if (looks === 1) return { body: statusBody({ published: '2026.12.2', lastAsyncUploadState: 'IN_PROGRESS' }) };
      if (looks === 2) return { body: statusBody({ published: '2026.12.2', lastAsyncUploadState: 'SUCCEEDED' }) };
      return undefined;
    });
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual(['POST /token', STATUS, UPLOAD, STATUS, STATUS, PUBLISH, STATUS]);
    expect(stdout).toContain('the upload ended SUCCEEDED');
  });

  it('submits nothing when the upload failed', async () => {
    const { base, requests } = await store((seen) =>
      seen.url.endsWith(':upload') ? { body: { name: ITEM, uploadState: 'FAILED' } } : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual(['POST /token', STATUS, UPLOAD]);
    expect(stderr).toContain('the upload did not succeed (FAILED): nothing submitted');
  });

  it('submits nothing when the store read another version from the package', async () => {
    const { base, requests } = await store((seen) =>
      seen.url.endsWith(':upload')
        ? { body: { name: ITEM, uploadState: 'SUCCEEDED', crxVersion: '2026.12.4' } }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual(['POST /token', STATUS, UPLOAD]);
    expect(stderr).toContain(`the store read version 2026.12.4 from the package, not ${VERSION}`);
  });

  it('fails with the words of the store when a call is refused', async () => {
    const { base } = await store((seen) =>
      seen.url.endsWith(':publish')
        ? { status: 400, body: { error: { code: 400, status: 'FAILED_PRECONDITION', message: 'item is in review' } } }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(stderr).toContain(`POST /v2/${ITEM}:publish: HTTP 400 FAILED_PRECONDITION item is in review`);
  });

  it('fails with the reason of the token endpoint when the key is refused', async () => {
    const { base, requests } = await store((seen) =>
      seen.url === '/token'
        ? { status: 400, body: { error: 'invalid_grant', error_description: 'Invalid JWT Signature.' } }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(requests).toHaveLength(1);
    expect(stderr).toContain('no token: HTTP 400 invalid_grant Invalid JWT Signature.');
  });

  it('makes no call without its credentials', async () => {
    const { base, requests } = await store();
    const { code, stderr } = await run(base, [], { CWS_SERVICE_ACCOUNT_KEY: '' });

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain('CWS_SERVICE_ACCOUNT_KEY must be set');
  });

  it('writes its report to the job summary and nothing of the key', async () => {
    const { base } = await store();
    const { dir } = stageFiles();
    const summary = path.join(dir, 'summary.md');
    writeFileSync(summary, '');
    const { stdout, stderr } = await run(base, ['--dry-run'], { GITHUB_STEP_SUMMARY: summary });

    const written = readFileSync(summary, 'utf8');
    expect(written).toContain(`### Chrome Web Store — ${VERSION} (dry run)`);
    expect(written).toContain('- the store serves 2026.12.2');
    for (const text of [written, stdout, stderr]) {
      expect(text).not.toContain('token-1');
      expect(text).not.toContain('PRIVATE KEY');
    }
  });
});
