/**
 * Behavior of `scripts/stores/firefox.mjs` — the release step that
 * sends the extension's package to Firefox Add-ons as a new listed
 * version with the notes to the reviewer. Run as a child process
 * against a stand-in for the add-ons API, so each branch is observed as
 * the requests it makes.
 */

import { createHmac } from 'node:crypto';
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
const NOTES = 'QUICK FUNCTIONAL TEST\n1. Click the toolbar icon.';
const SOURCE_BYTES = 'PK a stand-in for the source archive';
const VERSIONS = '/addons/addon/open-headers/versions/';
const LIST = `GET ${VERSIONS}?filter=all_without_unlisted&page_size=10`;
const UPLOAD = 'POST /addons/upload/';
const VALIDATION = 'GET /addons/upload/upload-1/';
const CREATE = `POST ${VERSIONS}`;
const SOURCE = `PATCH ${VERSIONS}7001/`;

const held = (version: string, status: string) => ({ id: 7000, version, file: { status } });
const validation = (fields: Record<string, unknown>) => ({ uuid: 'upload-1', channel: 'listed', ...fields });

/** The store as it answers by default: 2026.12.2 served, the upload valid at the first look. */
function store(overrides: (seen: Seen, earlier: Seen[]) => Answer | undefined = () => undefined) {
  return startStore((seen, earlier) => {
    const override = overrides(seen, earlier);
    if (override) return override;
    const call = `${seen.method} ${seen.url}`;
    if (call === LIST) return { body: { count: 1, results: [held('2026.12.2', 'public')] } };
    if (call === UPLOAD) return { status: 201, body: validation({ processed: false, valid: false }) };
    if (call === VALIDATION) return { body: validation({ processed: true, valid: true, version: VERSION }) };
    if (call === CREATE) {
      return {
        status: 201,
        body: {
          id: 7001,
          version: VERSION,
          file: { status: 'unreviewed' },
          license: { slug: 'all-rights-reserved' },
          edit_url: 'https://addons.openheaders.io/developers/addon/open-headers/versions/7001',
        },
      };
    }
    if (call === SOURCE) return { body: { id: 7001, version: VERSION } };
    return { status: 404, body: { detail: 'Not found.' } };
  });
}

function run(base: string, flags: string[] = [], env: Record<string, string> = {}) {
  const { dir, zip } = stageFiles({ 'notes.txt': `${NOTES}\n`, 'open-headers-source.zip': SOURCE_BYTES });
  const args = flags.map((flag) => (flag === '<source>' ? `${dir}/open-headers-source.zip` : flag));
  return runStoreScript('firefox', ['--zip', zip, '--version', VERSION, '--notes', `${dir}/notes.txt`, ...args], {
    AMO_JWT_ISSUER: 'user:543210:23',
    AMO_JWT_SECRET: 'secret-1',
    AMO_ADDON: 'open-headers',
    AMO_API_BASE: base,
    ...env,
  });
}

function claimsOf(seen: Seen): { iss: string; jti: string; iat: number; exp: number } {
  const [scheme, jwt] = (seen.headers.authorization ?? '').split(' ');
  const [header, claims, signature] = jwt.split('.');
  expect(scheme).toBe('JWT');
  expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({ alg: 'HS256', typ: 'JWT' });
  expect(createHmac('sha256', 'secret-1').update(`${header}.${claims}`).digest('base64url')).toBe(signature);
  return JSON.parse(Buffer.from(claims, 'base64url').toString());
}

afterEach(closeStore);

describe('stores/firefox', () => {
  it('only reads under --dry-run, with a token the secret signed', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base, ['--dry-run']);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([LIST]);
    const claims = claimsOf(requests[0]);
    expect(claims.iss).toBe('user:543210:23');
    expect(claims.exp - claims.iat).toBe(60);
    expect(stdout).toContain("the store's newest version is 2026.12.2 (public)");
    expect(stdout).toContain(`(${PACKAGE_BYTES.length} bytes`);
    expect(stdout).toContain(`as a listed version with ${NOTES.length} characters of notes`);
    expect(stdout).toContain('dry run: no source archive');
  });

  it('uploads the package as listed, waits for its validation and makes the version with the notes', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([LIST, UPLOAD, VALIDATION, CREATE]);
    expect(requests[1].headers['content-type']).toMatch(/^multipart\/form-data; boundary=/);
    const form = requests[1].body.toString('latin1');
    expect(form).toContain('name="upload"; filename="open-headers-store-v2026.12.3.zip"');
    expect(form).toContain(PACKAGE_BYTES.toString('latin1'));
    expect(form).toMatch(/name="channel"\r\n\r\nlisted\r\n/);
    expect(requests[3].headers['content-type']).toBe('application/json');
    expect(JSON.parse(requests[3].body.toString())).toEqual({ upload: 'upload-1', approval_notes: NOTES });
    expect(stdout).toContain(`version ${VERSION} made (unreviewed), license all-rights-reserved`);
    expect(stdout).not.toContain('secret-1');
  });

  it('signs every request with a token of its own', async () => {
    const { base, requests } = await store();
    await run(base);

    const ids = requests.map((seen) => claimsOf(seen).jti);
    expect(new Set(ids).size).toBe(requests.length);
  });

  it('attaches the source archive to the version when one is given', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base, ['--source', '<source>']);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([LIST, UPLOAD, VALIDATION, CREATE, SOURCE]);
    const form = requests[4].body.toString('latin1');
    expect(form).toContain('name="source"; filename="open-headers-source.zip"');
    expect(form).toContain(SOURCE_BYTES);
    expect(stdout).toContain('source attached: open-headers-source.zip');
  });

  it('looks again while the upload is being validated', async () => {
    const { base, requests } = await store((seen, earlier) =>
      `${seen.method} ${seen.url}` === VALIDATION && !calls(earlier).includes(VALIDATION)
        ? { body: validation({ processed: false, valid: false }) }
        : undefined,
    );
    const { code } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([LIST, UPLOAD, VALIDATION, VALIDATION, CREATE]);
  });

  it.each([
    ['serves', 'public'],
    ['holds in review', 'unreviewed'],
  ])('sends nothing to a store that already %s the version', async (_state, status) => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === LIST
        ? { body: { count: 2, results: [held(VERSION, status), held('2026.12.2', 'public')] } }
        : undefined,
    );
    const { code, stdout } = await run(base);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([LIST]);
    expect(stdout).toContain(`the store already holds ${VERSION} (${status}): nothing sent`);
  });

  it('makes no version from a package the store found not valid', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === VALIDATION
        ? {
            body: validation({
              processed: true,
              valid: false,
              validation: { messages: [{ type: 'error', message: 'The manifest is not valid.' }] },
            }),
          }
        : undefined,
    );
    const { code, stdout, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual([LIST, UPLOAD, VALIDATION]);
    expect(stdout).toContain('error: The manifest is not valid.');
    expect(stderr).toContain('the store found the package not valid: no version made');
  });

  it('makes no version when the store read another version from the package', async () => {
    const { base, requests } = await store((seen) =>
      `${seen.method} ${seen.url}` === VALIDATION
        ? { body: validation({ processed: true, valid: true, version: '2026.12.4' }) }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(calls(requests)).toEqual([LIST, UPLOAD, VALIDATION]);
    expect(stderr).toContain(`the store read version 2026.12.4 from the package, not ${VERSION}`);
  });

  it('fails with the words of the store when a call is refused', async () => {
    const { base } = await store((seen) =>
      `${seen.method} ${seen.url}` === CREATE
        ? { status: 400, body: { upload: ['Version 2026.12.3 already exists.'] } }
        : undefined,
    );
    const { code, stderr } = await run(base);

    expect(code).toBe(1);
    expect(stderr).toContain(`${CREATE}: HTTP 400 {"upload":["Version 2026.12.3 already exists."]}`);
  });

  it('makes no call without its credentials', async () => {
    const { base, requests } = await store();
    const { code, stderr } = await run(base, ['--dry-run'], { AMO_JWT_SECRET: '' });

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain('AMO_JWT_SECRET must be set');
  });
});
