/**
 * Behavior of `scripts/stores/edge.mjs` — the release step that sends
 * the extension's package to Microsoft Edge Add-ons and publishes the
 * submission with the notes for certification. Run as a child process
 * against a stand-in for the store's public product details and its
 * API, so each branch is observed as the requests it makes.
 */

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
const NOTES = 'QUICK VERIFICATION\n1. Click the toolbar icon.';
const DETAILS = 'GET /addons/getproductdetailsbycrxid/crx-1';
const SUBMISSIONS = '/v1/products/product-1/submissions';
const UPLOAD = `POST ${SUBMISSIONS}/draft/package`;
const UPLOAD_STATE = `GET ${SUBMISSIONS}/draft/package/operations/upload-op`;
const PUBLISH = `POST ${SUBMISSIONS}`;
const PUBLISH_STATE = `GET ${SUBMISSIONS}/operations/publish-op`;

const succeeded = (message: string) => ({ id: 'op', status: 'Succeeded', message, errorCode: '', errors: null });

/** The store as it answers by default: 2026.12.2 served, both operations done at the first look. */
function store(overrides: (seen: Seen, earlier: Seen[]) => Answer | undefined = () => undefined) {
  return startStore((seen, earlier) => {
    const override = overrides(seen, earlier);
    if (override) return override;
    const call = `${seen.method} ${seen.url}`;
    if (call === DETAILS) return { body: { version: '2026.12.2' } };
    if (call === UPLOAD) return { status: 202, headers: { location: 'upload-op' } };
    if (call === UPLOAD_STATE) return { body: succeeded('Successfully updated package to open-headers.zip') };
    if (call === PUBLISH) return { status: 202, headers: { location: 'publish-op' } };
    if (call === PUBLISH_STATE) return { body: succeeded('Successfully created submission with ID submission-1') };
    return { status: 404, body: { message: 'not found' } };
  });
}

function run(base: string, flags: string[] = [], env: Record<string, string> = {}, notes = NOTES) {
  const { dir, zip } = stageFiles({ 'notes.txt': `${notes}\n` });
  return runStoreScript('edge', ['--zip', zip, '--version', VERSION, '--notes', `${dir}/notes.txt`, ...flags], {
    EDGE_CLIENT_ID: 'client-1',
    EDGE_API_KEY: 'api-key-1',
    EDGE_PRODUCT_ID: 'product-1',
    EDGE_EXT_ID: 'crx-1',
    EDGE_API_BASE: base,
    EDGE_STORE_BASE: base,
    ...env,
  });
}

afterEach(closeStore);

describe('stores/edge', () => {
  it('reads the public version alone under --dry-run and sends no credential', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base, ['--dry-run']);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([DETAILS]);
    expect(requests[0].headers.authorization).toBeUndefined();
    expect(requests[0].headers['x-clientid']).toBeUndefined();
    expect(stdout).toContain('the store serves 2026.12.2');
    expect(stdout).toContain(`(${PACKAGE_BYTES.length} bytes`);
    expect(stdout).toContain(`publish it with ${NOTES.length} characters of notes`);
  });

  it('uploads the package, waits for it, then publishes with the notes and waits again', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([DETAILS, UPLOAD, UPLOAD_STATE, PUBLISH, PUBLISH_STATE]);
    expect(requests[1].body.equals(PACKAGE_BYTES)).toBe(true);
    expect(requests[1].headers).toMatchObject({
      authorization: 'ApiKey api-key-1',
      'x-clientid': 'client-1',
      'content-type': 'application/zip',
    });
    expect(requests[3].headers['content-type']).toBe('application/json');
    expect(JSON.parse(requests[3].body.toString())).toEqual({ notes: NOTES });
    expect(stdout).toContain('publish: Successfully created submission with ID submission-1');
    expect(stdout).not.toContain('api-key-1');
  });

  it('reads the operation from a Location that is a whole link', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === UPLOAD
        ? {
            status: 202,
            headers: { location: `https://api.openheaders.io${SUBMISSIONS}/draft/package/operations/upload-op` },
          }
        : undefined,
    );
    const { code } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toContain(UPLOAD_STATE);
  });

  it('looks again while an operation is in progress', async () => {
    const { base, requests } = await store((seen, earlier) =>
      `${seen.method} ${seen.url}` === UPLOAD_STATE && !calls(earlier).includes(UPLOAD_STATE)
        ? { body: { id: 'upload-op', status: 'InProgress', message: null, errorCode: null, errors: null } }
        : undefined,
    );
    const { code } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([DETAILS, UPLOAD, UPLOAD_STATE, UPLOAD_STATE, PUBLISH, PUBLISH_STATE]);
  });

  it('sends nothing to a store that already serves the version', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === DETAILS ? { body: { version: VERSION } } : undefined,
    );
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([DETAILS]);
    expect(stdout).toContain(`the store already holds ${VERSION}: nothing sent`);
  });

  it('goes on when the public version cannot be read', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === DETAILS ? { status: 503, body: {} } : undefined,
    );
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toHaveLength(5);
    expect(stdout).toContain('the version the store serves could not be read');
  });

  it('publishes nothing when the package is refused', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === UPLOAD_STATE
        ? {
            body: {
              id: 'upload-op',
              status: 'Failed',
              message: 'Error Message.',
              errorCode: 'InvalidPackage',
              errors: ['the manifest is not valid'],
            },
          }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual([DETAILS, UPLOAD, UPLOAD_STATE]);
    expect(stderr).toContain('Failed InvalidPackage Error Message. the manifest is not valid');
  });

  it('reports a submission in review and does not publish again', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === PUBLISH_STATE
        ? {
            body: {
              id: 'publish-op',
              status: 'Failed',
              message: "Can't publish extension as your extension submission is in progress. Please try again later.",
              errorCode: 'InProgressSubmission',
              errors: null,
            },
          }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests).filter((call) => call === PUBLISH)).toHaveLength(1);
    expect(stderr).toContain('publish: Failed InProgressSubmission');
    expect(stderr).toContain('start this store again by hand when the review has ended');
  });

  it('fails when the store names no operation', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === UPLOAD ? { status: 202 } : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual([DETAILS, UPLOAD]);
    expect(stderr).toContain('the store named no operation');
  });

  it('fails with the words of the store when the key is refused', async () => {
    const { base } = await store((seen) =>
      `${seen.method} ${seen.url}` === UPLOAD ? { status: 401, body: { message: 'Unauthorized' } } : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(stderr).toContain(`${UPLOAD}: HTTP 401 Unauthorized`);
  });

  it('makes no call with notes over the limit of the store', async () => {
    const { base, requests } = await store();
    const { code, stderr } = await run(base, [], {}, 'x'.repeat(2001));

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain('holds 2001 characters; the store takes 2000');
  });

  it('makes no call without its credentials', async () => {
    const { base, requests } = await store();
    const { code, stderr } = await run(base, ['--dry-run'], { EDGE_API_KEY: '' });

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain('EDGE_API_KEY must be set');
  });
});
