/**
 * Behavior of `scripts/stores/safari.mjs` — the Mac App Store's side of
 * a Safari release: the check before anything is spent, and after the
 * upload the version, what is new in nine languages, the build and the
 * review. Run as a child process against a stand-in for the App Store
 * Connect API, so each branch is observed as the requests it makes.
 */

import { generateKeyPairSync, type KeyObject, verify } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type Answer,
  calls,
  closeStore,
  runStoreScript,
  type Seen,
  stageFiles,
  startStore,
} from './store-submit-harness';

const VERSION = '2026.12.3';
const BUILD = '20261203.1';
const APP = '6000000001';
const HIGHLIGHTS = ['A rule runs on what a site would answer itself', 'Mocks — an address your own routes answer'];
const LOCALES = ['de', 'es', 'fr', 'ja', 'ko', 'ro', 'ru', 'zh-CN'];
const STORE_LOCALES = ['en-US', 'de-DE', 'es-ES', 'fr-FR', 'ja', 'ko', 'ro', 'ru', 'zh-Hans'];

const VERSIONS = `GET /v1/apps/${APP}/appStoreVersions?filter[platform]=MAC_OS&limit=20&fields[appStoreVersions]=versionString,appVersionState`;
const BUILDS = `GET /v1/builds?filter[app]=${APP}&filter[preReleaseVersion.version]=${VERSION}&filter[preReleaseVersion.platform]=MAC_OS&limit=50&fields[builds]=version,processingState,expired`;
const MAKE_VERSION = 'POST /v1/appStoreVersions';
const LOCALIZATIONS =
  'GET /v1/appStoreVersions/v-new/appStoreVersionLocalizations?limit=50&fields[appStoreVersionLocalizations]=locale';
const ATTACH = 'PATCH /v1/appStoreVersions/v-new/relationships/build';
const OPEN_SUBMISSIONS = `GET /v1/reviewSubmissions?filter[app]=${APP}&filter[platform]=MAC_OS&filter[state]=READY_FOR_REVIEW&include=items,appStoreVersionForReview&limit=10`;
const MAKE_SUBMISSION = 'POST /v1/reviewSubmissions';
const ADD_ITEM = 'POST /v1/reviewSubmissionItems';
const SUBMIT = 'PATCH /v1/reviewSubmissions/s-new';
const setText = (locale: string) => `PATCH /v1/appStoreVersionLocalizations/l-${locale}`;

const version = (id: string, versionString: string, appVersionState: string) => ({
  type: 'appStoreVersions',
  id,
  attributes: { versionString, appVersionState },
});
const build = (number: string, processingState: string, expired = false) => ({
  type: 'builds',
  id: `b-${number}`,
  attributes: { version: number, processingState, expired },
});
const served = version('v-served', '2026.12.2', 'READY_FOR_DISTRIBUTION');
const bodyOf = (seen: Seen) => JSON.parse(seen.body.toString());
const callOf = (seen: Seen) => `${seen.method} ${seen.url}`;

/** The store as it answers by default: 2026.12.2 served, the build processed, every language inherited. */
function store(overrides: (seen: Seen, earlier: Seen[]) => Answer | undefined = () => undefined) {
  return startStore((seen, earlier) => {
    const override = overrides(seen, earlier);
    if (override) return override;
    const call = callOf(seen);
    if (call === VERSIONS) return { body: { data: [served] } };
    if (call === BUILDS) return { body: { data: [build(BUILD, 'VALID')] } };
    if (call === MAKE_VERSION)
      return { status: 201, body: { data: version('v-new', VERSION, 'PREPARE_FOR_SUBMISSION') } };
    if (call === LOCALIZATIONS) {
      return {
        body: {
          data: STORE_LOCALES.map((locale) => ({
            type: 'appStoreVersionLocalizations',
            id: `l-${locale}`,
            attributes: { locale },
          })),
        },
      };
    }
    if (
      call.startsWith('PATCH /v1/appStoreVersionLocalizations/') ||
      call === 'POST /v1/appStoreVersionLocalizations'
    ) {
      return {
        status: seen.method === 'POST' ? 201 : 200,
        body: { data: { attributes: bodyOf(seen).data.attributes } },
      };
    }
    if (call === ATTACH) return { status: 204 };
    if (call === OPEN_SUBMISSIONS) return { body: { data: [] } };
    if (call === MAKE_SUBMISSION) {
      return {
        status: 201,
        body: { data: { type: 'reviewSubmissions', id: 's-new', attributes: { state: 'READY_FOR_REVIEW' } } },
      };
    }
    if (call === ADD_ITEM) return { status: 201, body: { data: { type: 'reviewSubmissionItems', id: 'i-new' } } };
    if (call === SUBMIT) return { body: { data: { id: 's-new', attributes: { state: 'WAITING_FOR_REVIEW' } } } };
    return { status: 404, body: { errors: [{ status: '404', code: 'NOT_FOUND', title: 'Not found', detail: call }] } };
  });
}

let publicKey: KeyObject;

/** The run's files: the key, the entry with its highlights, the translations beside it, a project and its built extension. */
function stage(translations: Record<string, string[]> | null = translated()) {
  const { dir } = stageFiles();
  const pair = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  publicKey = pair.publicKey;
  writeFileSync(path.join(dir, 'AuthKey.p8'), pair.privateKey.export({ type: 'pkcs8', format: 'pem' }));
  const year = path.join(dir, 'changelog/extension/2026');
  mkdirSync(path.join(year, 'highlights'), { recursive: true });
  writeFileSync(
    path.join(year, `${VERSION}.md`),
    `---\nversion: ${VERSION}\ndate: 2027-01-05\nchannel: stable\nseverity: normal\nhighlights:\n${HIGHLIGHTS.map((line) => `  - ${line}`).join('\n')}\n---\n\n## Rules\n`,
  );
  if (translations) writeFileSync(path.join(year, 'highlights', `${VERSION}.json`), JSON.stringify(translations));
  mkdirSync(path.join(dir, 'dist/js'), { recursive: true });
  writeFileSync(path.join(dir, 'dist/manifest.json'), '{}');
  writeFileSync(path.join(dir, 'dist/.DS_Store'), '');
  writeFileSync(path.join(dir, 'project.pbxproj'), '/* manifest.json in Resources */\n/* js in Resources */\n');
  return dir;
}

function translated(): Record<string, string[]> {
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, HIGHLIGHTS.map((_line, index) => `${locale} line ${index + 1}`)]),
  );
}

function run(
  base: string,
  dir: string,
  phase: 'check' | 'send',
  flags: string[] = [],
  env: Record<string, string> = {},
) {
  return runStoreScript(
    'safari',
    [
      phase,
      '--version',
      VERSION,
      '--changelog',
      path.join(dir, 'changelog'),
      '--out',
      path.join(dir, 'out'),
      ...(phase === 'send' ? ['--build', BUILD] : []),
      ...flags,
    ],
    {
      ASC_KEY_PATH: path.join(dir, 'AuthKey.p8'),
      ASC_KEY_ID: 'KEY1234567',
      ASC_ISSUER_ID: 'issuer-1',
      ASC_APP_ID: APP,
      ASC_API_BASE: base,
      ...env,
    },
  );
}

const answered = (dir: string) => readFileSync(path.join(dir, 'out'), 'utf8');

function claimsOf(seen: Seen): { iss: string; iat: number; exp: number; aud: string } {
  const [scheme, jwt] = (seen.headers.authorization ?? '').split(' ');
  const [header, claims, signature] = jwt.split('.');
  expect(scheme).toBe('Bearer');
  expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
    alg: 'ES256',
    kid: 'KEY1234567',
    typ: 'JWT',
  });
  expect(
    verify(
      'sha256',
      Buffer.from(`${header}.${claims}`),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'),
    ),
  ).toBe(true);
  return JSON.parse(Buffer.from(claims, 'base64url').toString());
}

afterEach(closeStore);

describe('stores/safari check', () => {
  it('only reads, with a token the key signed, and says an upload comes next', async () => {
    const { base, requests } = await store((seen) => (callOf(seen) === BUILDS ? { body: { data: [] } } : undefined));
    const dir = stage();
    const { code, stdout } = await run(base, dir, 'check', ['--dry-run']);

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([VERSIONS, BUILDS]);
    const claims = claimsOf(requests[0]);
    expect(claims).toMatchObject({ iss: 'issuer-1', aud: 'appstoreconnect-v1' });
    expect(claims.exp - claims.iat).toBe(300);
    expect(stdout).toContain('what is new: 2 lines in 9 languages');
    expect(stdout).toContain("the store's newest version is 2026.12.2 (READY_FOR_DISTRIBUTION)");
    expect(stdout).toContain(`the store holds no build of ${VERSION}`);
    expect(stdout).toContain(
      'dry run: would upload build ordinal 1, then make the version, set what is new, attach the build and submit it for review',
    );
    expect(answered(dir)).toBe('next=upload\nafter=0\n');
  });

  it('takes up the newest build the store holds, and uploads another only when told', async () => {
    const held = { body: { data: [build('20261203.1', 'INVALID'), build('20261203.2', 'VALID')] } };
    const { base } = await store((seen) => (callOf(seen) === BUILDS ? held : undefined));
    const dir = stage();

    const first = await run(base, dir, 'check');
    expect(first.code).toBe(0);
    expect(first.stdout).toContain('build 20261203.2 is taken up: nothing is uploaded');
    expect(answered(dir)).toBe('next=send\nafter=2\nbuild=20261203.2\n');

    writeFileSync(path.join(dir, 'out'), '');
    const second = await run(base, dir, 'check', ['--new-build']);
    expect(second.stdout).toContain('next: upload build ordinal 3');
    expect(answered(dir)).toBe('next=upload\nafter=2\n');
  });

  it.each([
    ['not valid', build('20261203.2', 'INVALID')],
    ['expired', build('20261203.2', 'VALID', true)],
  ])('uploads the next build when the newest one is %s', async (_state, newest) => {
    const { base } = await store((seen) => (callOf(seen) === BUILDS ? { body: { data: [newest] } } : undefined));
    const dir = stage();
    const { code } = await run(base, dir, 'check');

    expect(code).toBe(0);
    expect(answered(dir)).toBe('next=upload\nafter=2\n');
  });

  it.each(['WAITING_FOR_REVIEW', 'IN_REVIEW', 'PENDING_APPLE_RELEASE', 'READY_FOR_DISTRIBUTION'])(
    'sends nothing to a store that already holds the version (%s)',
    async (state) => {
      const { base, requests } = await store((seen) =>
        callOf(seen) === VERSIONS ? { body: { data: [version('v-mine', VERSION, state), served] } } : undefined,
      );
      const dir = stage();
      const { code, stdout } = await run(base, dir, 'check');

      expect(code).toBe(0);
      expect(calls(requests)).toEqual([VERSIONS]);
      expect(stdout).toContain(`the store already holds ${VERSION} (${state}): nothing sent`);
      expect(answered(dir)).toBe('next=nothing\n');
    },
  );

  it('fails and sends nothing while another version is in review, and only says so in a dry run', async () => {
    const { base, requests } = await store((seen) =>
      callOf(seen) === VERSIONS
        ? { body: { data: [version('v-other', '2026.12.2', 'WAITING_FOR_REVIEW'), served] } }
        : undefined,
    );
    const dir = stage();

    const real = await run(base, dir, 'check');
    expect(real.code).toBe(1);
    expect(real.stderr).toContain(
      '2026.12.2 (WAITING_FOR_REVIEW) is in review: nothing sent; start this store again by hand when the review has ended',
    );
    expect(calls(requests)).toEqual([VERSIONS]);

    const rehearsal = await run(base, dir, 'check', ['--dry-run']);
    expect(rehearsal.code).toBe(0);
    expect(rehearsal.stdout).toContain(
      'dry run: 2026.12.2 (WAITING_FOR_REVIEW) is in review; a run would send nothing and fail: start this store again by hand when the review has ended',
    );
    expect(answered(dir)).toBe('next=nothing\n');
  });

  it('fails while another version is being prepared', async () => {
    const { base } = await store((seen) =>
      callOf(seen) === VERSIONS
        ? { body: { data: [version('v-other', '2026.12.4', 'PREPARE_FOR_SUBMISSION'), served] } }
        : undefined,
    );
    const { code, stderr } = await run(base, stage(), 'check');

    expect(code).toBe(1);
    expect(stderr).toContain('2026.12.4 (PREPARE_FOR_SUBMISSION) is not served yet: nothing sent');
  });

  it('fails on a rejected version, and under --no-submit uploads its next build', async () => {
    const { base } = await store((seen) =>
      callOf(seen) === VERSIONS ? { body: { data: [version('v-mine', VERSION, 'REJECTED'), served] } } : undefined,
    );
    const dir = stage();

    const real = await run(base, dir, 'check');
    expect(real.code).toBe(1);
    expect(real.stderr).toContain(
      `the store rejected ${VERSION} (REJECTED): nothing sent; --no-submit uploads the next build`,
    );

    const prepared = await run(base, dir, 'check', ['--no-submit']);
    expect(prepared.code).toBe(0);
    expect(prepared.stdout).toContain(
      'next: upload build ordinal 2, then take up the version being prepared (REJECTED), set what is new, attach the build',
    );
    expect(answered(dir)).toBe('next=upload\nafter=1\n');
  });

  it('makes no call when the highlights have no translations', async () => {
    const { base, requests } = await store();
    const { code, stderr } = await run(base, stage(null), 'check', ['--dry-run']);

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain(
      `no version is made: changelog/extension/2026/highlights/${VERSION}.json is missing: the highlights in the other languages`,
    );
  });

  it('makes no call when a language does not say every highlight', async () => {
    const { base, requests } = await store();
    const { ro: _ro, ...rest } = translated();
    const { code, stderr } = await run(base, stage({ ...rest, ja: ['ja line 1'] }), 'check');

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain('ja has 1 lines for 2 highlights; ro is missing');
  });

  it('holds the Xcode project against the built extension before any call', async () => {
    const { base, requests } = await store();
    const dir = stage();
    const files = ['--project', path.join(dir, 'project.pbxproj'), '--dist', path.join(dir, 'dist')];

    const whole = await run(base, dir, 'check', [...files, '--dry-run']);
    expect(whole.code).toBe(0);
    expect(whole.stdout).toContain("the Xcode project's Resources carry the built extension's 2 files and folders");

    requests.length = 0;
    writeFileSync(path.join(dir, 'dist/sidepanel.html'), '');
    const short = await run(base, dir, 'check', [...files, '--dry-run']);
    expect(short.code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(short.stderr).toContain("the Xcode project's Resources leave out sidepanel.html");
  });

  it('makes no call without its credentials', async () => {
    const { base, requests } = await store();
    const { code, stderr } = await run(base, stage(), 'check', [], { ASC_KEY_ID: '' });

    expect(code).toBe(1);
    expect(requests).toHaveLength(0);
    expect(stderr).toContain('ASC_KEY_ID must be set');
  });
});

describe('stores/safari send', () => {
  it('makes the version, sets what is new in nine languages, attaches the build and submits', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base, stage(), 'send');

    expect(code).toBe(0);
    expect(calls(requests)).toEqual([
      VERSIONS,
      BUILDS,
      MAKE_VERSION,
      LOCALIZATIONS,
      ...STORE_LOCALES.map(setText),
      ATTACH,
      OPEN_SUBMISSIONS,
      MAKE_SUBMISSION,
      ADD_ITEM,
      SUBMIT,
    ]);
    const sent = (call: string) => bodyOf(requests[calls(requests).indexOf(call)]).data;
    expect(sent(MAKE_VERSION)).toEqual({
      type: 'appStoreVersions',
      attributes: { platform: 'MAC_OS', versionString: VERSION, releaseType: 'AFTER_APPROVAL' },
      relationships: { app: { data: { type: 'apps', id: APP } } },
    });
    expect(sent(setText('en-US'))).toEqual({
      type: 'appStoreVersionLocalizations',
      id: 'l-en-US',
      attributes: { whatsNew: `• ${HIGHLIGHTS[0]}\n• ${HIGHLIGHTS[1]}` },
    });
    expect(sent(setText('de-DE')).attributes.whatsNew).toBe('• de line 1\n• de line 2');
    expect(sent(setText('zh-Hans')).attributes.whatsNew).toBe('• zh-CN line 1\n• zh-CN line 2');
    expect(sent(ATTACH)).toEqual({ type: 'builds', id: `b-${BUILD}` });
    expect(sent(MAKE_SUBMISSION)).toEqual({
      type: 'reviewSubmissions',
      attributes: { platform: 'MAC_OS' },
      relationships: { app: { data: { type: 'apps', id: APP } } },
    });
    expect(sent(ADD_ITEM).relationships).toEqual({
      reviewSubmission: { data: { type: 'reviewSubmissions', id: 's-new' } },
      appStoreVersion: { data: { type: 'appStoreVersions', id: 'v-new' } },
    });
    expect(sent(SUBMIT)).toEqual({ type: 'reviewSubmissions', id: 's-new', attributes: { submitted: true } });
    expect(stdout).toContain(`version ${VERSION} made (PREPARE_FOR_SUBMISSION), released when approved`);
    expect(stdout).toContain('what is new is set in 9 languages');
    expect(stdout).toContain('submitted for review: WAITING_FOR_REVIEW');
  });

  it('signs every request with a token of its own key', async () => {
    const { base, requests } = await store();
    await run(base, stage(), 'send', ['--no-submit']);

    for (const seen of requests) expect(claimsOf(seen).iss).toBe('issuer-1');
  });

  it('looks again while the store processes the build, and again until it lists it', async () => {
    const { base, requests } = await store((seen, earlier) => {
      if (callOf(seen) !== BUILDS) return undefined;
      const looks = calls(earlier).filter((call) => call === BUILDS).length;
      if (looks === 0) return { body: { data: [] } };
      return looks === 1 ? { body: { data: [build(BUILD, 'PROCESSING')] } } : undefined;
    });
    const { code, stdout } = await run(base, stage(), 'send', ['--no-submit']);

    expect(code).toBe(0);
    expect(calls(requests).slice(0, 5)).toEqual([VERSIONS, BUILDS, BUILDS, BUILDS, MAKE_VERSION]);
    expect(stdout).toContain(`build ${BUILD} is processed`);
  });

  it('makes no version from a build the store found not valid', async () => {
    const { base, requests } = await store((seen) =>
      callOf(seen) === BUILDS ? { body: { data: [build(BUILD, 'INVALID')] } } : undefined,
    );
    const { code, stderr } = await run(base, stage(), 'send');

    expect(code).toBe(1);
    expect(calls(requests)).toEqual([VERSIONS, BUILDS]);
    expect(stderr).toContain(
      `the store found build ${BUILD} not usable (INVALID): its number is spent; run again for the next`,
    );
  });

  it('gives up on a build the store never finishes, and says to run again', async () => {
    const { base, requests } = await store((seen) =>
      callOf(seen) === BUILDS ? { body: { data: [build(BUILD, 'PROCESSING')] } } : undefined,
    );
    const { code, stderr } = await run(base, stage(), 'send');

    expect(code).toBe(1);
    expect(calls(requests).filter((call) => call === BUILDS)).toHaveLength(360);
    expect(calls(requests)).not.toContain(MAKE_VERSION);
    expect(stderr).toContain(`the store has not processed build ${BUILD} in time: run again, the build is taken up`);
  });

  it('stops before the review under --no-submit', async () => {
    const { base, requests } = await store();
    const { code, stdout } = await run(base, stage(), 'send', ['--no-submit']);

    expect(code).toBe(0);
    expect(calls(requests).at(-1)).toBe(ATTACH);
    expect(stdout).toContain('not submitted (--no-submit): the version is ready in App Store Connect');
  });

  it('takes the version being prepared and gives it a language the store lacks', async () => {
    const { base, requests } = await store((seen) => {
      const call = callOf(seen);
      if (call === VERSIONS) return { body: { data: [version('v-new', VERSION, 'PREPARE_FOR_SUBMISSION'), served] } };
      if (call === LOCALIZATIONS) {
        return {
          body: {
            data: ['en-US', 'it'].map((locale) => ({ id: `l-${locale}`, attributes: { locale } })),
          },
        };
      }
      return undefined;
    });
    const { code, stdout } = await run(base, stage(), 'send', ['--no-submit']);

    expect(code).toBe(0);
    expect(calls(requests)).not.toContain(MAKE_VERSION);
    expect(calls(requests).filter((call) => call === 'POST /v1/appStoreVersionLocalizations')).toHaveLength(8);
    const made = bodyOf(requests[calls(requests).indexOf('POST /v1/appStoreVersionLocalizations')]).data;
    expect(made).toEqual({
      type: 'appStoreVersionLocalizations',
      attributes: { locale: 'de-DE', whatsNew: '• de line 1\n• de line 2' },
      relationships: { appStoreVersion: { data: { type: 'appStoreVersions', id: 'v-new' } } },
    });
    expect(stdout).toContain('the version is being prepared already (PREPARE_FOR_SUBMISSION)');
    expect(stdout).toContain('the version also has it: its text is left as it was');
  });

  it('fails when the store does not keep a text as it was sent', async () => {
    const { base } = await store((seen) =>
      callOf(seen) === setText('ko') ? { body: { data: { attributes: { whatsNew: 'cut' } } } } : undefined,
    );
    const { code, stderr } = await run(base, stage(), 'send');

    expect(code).toBe(1);
    expect(stderr).toContain('the store did not keep what is new in ko');
  });

  const waiting = (items: string[], forReview: string | undefined) => ({
    body: {
      data: [
        {
          type: 'reviewSubmissions',
          id: 's-new',
          attributes: { state: 'READY_FOR_REVIEW' },
          relationships: {
            items: { data: items.map((id) => ({ type: 'reviewSubmissionItems', id })) },
            appStoreVersionForReview: forReview ? { data: { type: 'appStoreVersions', id: forReview } } : {},
          },
        },
      ],
    },
  });

  it('submits a review submission that already carries the version, adding nothing', async () => {
    const { base, requests } = await store((seen) =>
      callOf(seen) === OPEN_SUBMISSIONS ? waiting(['i-1'], 'v-new') : undefined,
    );
    const { code } = await run(base, stage(), 'send');

    expect(code).toBe(0);
    expect(calls(requests).slice(-2)).toEqual([OPEN_SUBMISSIONS, SUBMIT]);
  });

  it('adds the version to an empty review submission instead of making another', async () => {
    const { base, requests } = await store((seen) =>
      callOf(seen) === OPEN_SUBMISSIONS ? waiting([], undefined) : undefined,
    );
    const { code } = await run(base, stage(), 'send');

    expect(code).toBe(0);
    expect(calls(requests).slice(-3)).toEqual([OPEN_SUBMISSIONS, ADD_ITEM, SUBMIT]);
  });

  it('submits nothing when a waiting review submission carries something else', async () => {
    const { base, requests } = await store((seen) =>
      callOf(seen) === OPEN_SUBMISSIONS ? waiting(['i-1', 'i-2'], 'v-new') : undefined,
    );
    const { code, stderr } = await run(base, stage(), 'send');

    expect(code).toBe(1);
    expect(calls(requests).at(-1)).toBe(OPEN_SUBMISSIONS);
    expect(stderr).toContain('a review submission not yet submitted carries something else: nothing submitted');
  });

  it('fails with the words of the store when a call is refused', async () => {
    const { base } = await store((seen) =>
      callOf(seen) === MAKE_VERSION
        ? {
            status: 409,
            body: {
              errors: [
                {
                  status: '409',
                  code: 'ENTITY_ERROR.RELATIONSHIP.INVALID',
                  title: 'The request entity is not valid',
                  detail: 'You cannot create a new version of the App in the current state.',
                },
              ],
            },
          }
        : undefined,
    );
    const { code, stderr } = await run(base, stage(), 'send');

    expect(code).toBe(1);
    expect(stderr).toContain(
      `${MAKE_VERSION}: HTTP 409 ENTITY_ERROR.RELATIONSHIP.INVALID: You cannot create a new version of the App in the current state.`,
    );
  });
});
