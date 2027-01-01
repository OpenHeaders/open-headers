/**
 * The Mac App Store's side of a Safari release, through the App Store
 * Connect API, in two phases around the upload Xcode makes:
 *
 *   check — before anything is built or spent. Reads what is new in the
 *     nine languages, the Xcode project's references to the built
 *     extension, and the store: its versions and the builds it holds
 *     of this one. Says what comes next, and writes it to `--out`
 *     (`next=nothing|upload|send`, `after=<the last build ordinal the
 *     store holds>`, `build=<a build taken up>`). Under `--dry-run`
 *     this is the whole run.
 *   send — after the upload. Waits until the build is processed, makes
 *     the version (or takes the one being prepared), sets what is new
 *     in every language, attaches the build and submits the version
 *     for review; `--no-submit` stops before that last step.
 *
 * What is new is the extension's changelog entry's highlights, a bullet
 * each: the entry's own in English, `highlights/<version>.json` beside
 * it in the eight other languages. A new version inherits the texts of
 * the one before it, so all nine are set every time.
 *
 * A store that already holds the version — waiting, in review or
 * served — is left alone. A review in progress is never disturbed:
 * while another version is not yet served nothing is sent and the run
 * fails; the store is started again by hand once that one is. A build
 * the store already holds of this version is taken up, not uploaded
 * again (`--new-build` uploads another): a build number is spent once.
 *
 * The credential is an App Store Connect API key (App Manager): every
 * request carries a token of its own, signed with the key's file.
 *
 * Usage: node scripts/stores/safari.mjs <check|send> --version <version>
 *          [--build <number>] [--project <project.pbxproj> --dist <dir>] [--changelog <dir>]
 *          [--out <file>] [--new-build] [--no-submit] [--dry-run]
 *   env: ASC_KEY_PATH, ASC_KEY_ID, ASC_ISSUER_ID, ASC_APP_ID, ASC_API_BASE (tests only)
 */

import { createPrivateKey, sign } from 'node:crypto';
import { appendFileSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readHighlights } from '../lib/changelog.mjs';
import { fail, heading, poll, readBody, report, requireEnv } from '../lib/store-submit.mjs';

const SCRIPT = 'safari';
const USAGE = 'usage: safari.mjs <check|send> --version <version> [--build <number>] …';
const PLATFORM = 'MAC_OS';
const WHATS_NEW_LIMIT = 4000;
/** The store's name for each language of the app. */
const STORE_LOCALES = {
  en: 'en-US',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  ja: 'ja',
  ko: 'ko',
  ro: 'ro',
  ru: 'ru',
  'zh-CN': 'zh-Hans',
};
/** A version in one of these is served, or was: it stands in no other's way. */
const SERVED = ['READY_FOR_DISTRIBUTION', 'REPLACED_WITH_NEW_VERSION'];
const IN_REVIEW = ['WAITING_FOR_REVIEW', 'IN_REVIEW'];
/** This version in one of these is with the store already. */
const HELD = [
  ...IN_REVIEW,
  'ACCEPTED',
  'PENDING_APPLE_RELEASE',
  'PENDING_DEVELOPER_RELEASE',
  'PROCESSING_FOR_DISTRIBUTION',
];
const BEING_PREPARED = ['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW'];
const REJECTED = ['REJECTED', 'METADATA_REJECTED', 'DEVELOPER_REJECTED', 'INVALID_BINARY'];
/** Half an hour of looks at a build the store is processing. */
const PROCESSING_LOOKS = 360;

function parseArgs(argv) {
  const [phase, ...rest] = argv;
  const args = { phase, dryRun: false, noSubmit: false, newBuild: false };
  const switches = { '--dry-run': 'dryRun', '--no-submit': 'noSubmit', '--new-build': 'newBuild' };
  for (let index = 0; index < rest.length; index++) {
    const flag = rest[index];
    if (switches[flag]) {
      args[switches[flag]] = true;
    } else if (
      ['--version', '--build', '--project', '--dist', '--changelog', '--out'].includes(flag) &&
      rest[index + 1] !== undefined
    ) {
      args[flag.slice(2)] = rest[++index];
    } else {
      fail(SCRIPT, `unknown argument ${flag}`);
    }
  }
  if (!['check', 'send'].includes(phase) || !args.version || (phase === 'send' && !args.build)) fail(SCRIPT, USAGE);
  return args;
}

const args = parseArgs(process.argv.slice(2));
heading(
  args.phase === 'check'
    ? `Mac App Store — ${args.version}${args.dryRun ? ' (dry run)' : ''}`
    : `Mac App Store — ${args.version}, build ${args.build}`,
);

// ── What is new, before any call is made ────────────────────────────

const changelogDir = args.changelog ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../changelog');
const highlights = readHighlights(changelogDir, 'extension', args.version);
if (highlights.reason) fail(SCRIPT, `no version is made: ${highlights.reason}`);
const whatsNew = Object.fromEntries(
  Object.entries(STORE_LOCALES).map(([locale, storeLocale]) => [
    storeLocale,
    highlights.lines[locale].map((line) => `• ${line}`).join('\n'),
  ]),
);
for (const [storeLocale, text] of Object.entries(whatsNew)) {
  if (text.length > WHATS_NEW_LIMIT) {
    fail(SCRIPT, `what is new in ${storeLocale} holds ${text.length} characters; the store takes ${WHATS_NEW_LIMIT}`);
  }
}
report(`what is new: ${highlights.lines.en.length} lines in ${Object.keys(whatsNew).length} languages`);

// ── The project carries every file of the built extension ───────────

if (args.project && args.dist) {
  const project = readFileSync(args.project, 'utf8');
  const built = readdirSync(args.dist).filter((name) => !name.startsWith('.'));
  const unlisted = built.filter((name) => !project.includes(`/* ${name} in Resources */`));
  if (unlisted.length > 0) {
    fail(SCRIPT, `the Xcode project's Resources leave out ${unlisted.join(', ')}: the app would ship without them`);
  }
  report(`the Xcode project's Resources carry the built extension's ${built.length} files and folders`);
}

// ── The store ───────────────────────────────────────────────────────

const env = requireEnv(SCRIPT, ['ASC_KEY_PATH', 'ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_APP_ID']);
const apiBase = process.env.ASC_API_BASE ?? 'https://api.appstoreconnect.apple.com';
const app = { type: 'apps', id: env.ASC_APP_ID };

let key;
try {
  key = createPrivateKey(readFileSync(env.ASC_KEY_PATH));
} catch {
  fail(SCRIPT, 'ASC_KEY_PATH names no private key');
}

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function token() {
  const issuedAt = Math.floor(Date.now() / 1000);
  const claims = { iss: env.ASC_ISSUER_ID, iat: issuedAt, exp: issuedAt + 300, aud: 'appstoreconnect-v1' };
  const signed = `${encode({ alg: 'ES256', kid: env.ASC_KEY_ID, typ: 'JWT' })}.${encode(claims)}`;
  const signature = sign('sha256', Buffer.from(signed), { key, dsaEncoding: 'ieee-p1363' });
  return `${signed}.${signature.toString('base64url')}`;
}

async function api(method, route, body) {
  const response = await fetch(`${apiBase}${route}`, {
    method,
    headers: { authorization: `Bearer ${token()}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await readBody(response);
  if (!response.ok) {
    const said = (payload.errors ?? []).map((error) => `${error.code}: ${error.detail ?? error.title}`).join('; ');
    fail(SCRIPT, `${method} ${route}: HTTP ${response.status} ${said || payload.text || ''}`.trim());
  }
  return payload;
}

const VERSIONS = `/v1/apps/${app.id}/appStoreVersions?filter[platform]=${PLATFORM}&limit=20&fields[appStoreVersions]=versionString,appVersionState`;
const BUILDS = `/v1/builds?filter[app]=${app.id}&filter[preReleaseVersion.version]=${args.version}&filter[preReleaseVersion.platform]=${PLATFORM}&limit=50&fields[builds]=version,processingState,expired`;
const OPEN_SUBMISSIONS = `/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=${PLATFORM}&filter[state]=READY_FOR_REVIEW&include=items,appStoreVersionForReview&limit=10`;

const stateOf = (version) => version.attributes.appVersionState;
const named = (version) => `${version.attributes.versionString} (${stateOf(version)})`;
const ordinalOf = (build) => Number(/\.(\d+)$/.exec(build.attributes.version)?.[1] ?? 0);

/**
 * The store's versions, read and weighed: this release's own, or none
 * yet. Ends the run when the store holds it already; fails it — or,
 * in a dry run, says a run would fail — when something stands in the
 * way.
 */
async function readVersions() {
  const versions = (await api('GET', VERSIONS)).data;
  report(versions.length > 0 ? `the store's newest version is ${named(versions[0])}` : 'the store holds no version');
  const mine = versions.find((version) => version.attributes.versionString === args.version);
  if (mine && [...HELD, ...SERVED].includes(stateOf(mine))) {
    report(`the store already holds ${named(mine)}: nothing sent`);
    conclude('nothing');
  }

  const other = versions.find((version) => version !== mine && !SERVED.includes(stateOf(version)));
  let blocked;
  if (other && IN_REVIEW.includes(stateOf(other))) {
    blocked = `${named(other)} is in review: nothing sent; start this store again by hand when the review has ended`;
  } else if (other) {
    blocked = `${named(other)} is not served yet: nothing sent; start this store again by hand when it is`;
  } else if (mine && REJECTED.includes(stateOf(mine)) && !args.noSubmit) {
    blocked = `the store rejected ${named(mine)}: nothing sent; --no-submit uploads the next build and attaches it, and the version is submitted again in App Store Connect`;
  } else if (mine && ![...BEING_PREPARED, ...REJECTED].includes(stateOf(mine))) {
    blocked = `${named(mine)} is in a state this script does not handle: nothing sent; see App Store Connect`;
  }
  if (blocked) {
    if (!args.dryRun) fail(SCRIPT, blocked);
    report(`dry run: ${blocked.replace(': nothing sent;', '; a run would send nothing and fail:')}`);
    conclude('nothing');
  }
  return mine;
}

/** The run's last word for the command that called it, then its end. */
function conclude(next, facts = {}) {
  if (args.out) {
    const lines = Object.entries({ next, ...facts }).map(([name, value]) => `${name}=${value}`);
    appendFileSync(args.out, `${lines.join('\n')}\n`);
  }
  process.exit(0);
}

const mine = await readVersions();

if (args.phase === 'check') {
  const builds = (await api('GET', BUILDS)).data.sort((one, two) => ordinalOf(two) - ordinalOf(one));
  const describeBuild = (build) => `${build.attributes.version} (${build.attributes.processingState})`;
  report(
    builds.length > 0
      ? `the store holds of ${args.version}: ${builds.map(describeBuild).join(', ')}`
      : `the store holds no build of ${args.version}`,
  );
  const after = builds.length > 0 ? ordinalOf(builds[0]) : 0;
  const rest = `${mine ? `take up the version being prepared (${stateOf(mine)})` : 'make the version'}, set what is new, attach the build${args.noSubmit ? '' : ' and submit it for review'}`;
  const newest = builds[0];
  const usable =
    newest && !newest.attributes.expired && ['PROCESSING', 'VALID'].includes(newest.attributes.processingState);
  if (usable && !args.newBuild && !(mine && REJECTED.includes(stateOf(mine)))) {
    report(`build ${newest.attributes.version} is taken up: nothing is uploaded (--new-build uploads another)`);
    report(`${args.dryRun ? 'dry run: would' : 'next:'} ${rest}`);
    conclude('send', { after, build: newest.attributes.version });
  }
  report(`${args.dryRun ? 'dry run: would' : 'next:'} upload build ordinal ${after + 1}, then ${rest}`);
  conclude('upload', { after });
}

// ── send ────────────────────────────────────────────────────────────

const build = await poll(async () => {
  const found = (await api('GET', BUILDS)).data.find((item) => item.attributes.version === args.build);
  return found && found.attributes.processingState !== 'PROCESSING' ? found : undefined;
}, PROCESSING_LOOKS);
if (!build) {
  fail(SCRIPT, `the store has not processed build ${args.build} in time: run again, the build is taken up`);
}
if (build.attributes.processingState !== 'VALID' || build.attributes.expired) {
  fail(
    SCRIPT,
    `the store found build ${args.build} not usable (${build.attributes.expired ? 'expired' : build.attributes.processingState}): its number is spent; run again for the next`,
  );
}
report(`build ${args.build} is processed`);

let version = mine;
if (version) {
  report(`the version is being prepared already (${stateOf(version)})`);
} else {
  version = (
    await api('POST', '/v1/appStoreVersions', {
      data: {
        type: 'appStoreVersions',
        attributes: { platform: PLATFORM, versionString: args.version, releaseType: 'AFTER_APPROVAL' },
        relationships: { app: { data: app } },
      },
    })
  ).data;
  report(`version ${args.version} made (${stateOf(version)}), released when approved`);
}
const versionRef = { type: 'appStoreVersions', id: version.id };

const localizations = (
  await api(
    'GET',
    `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations?limit=50&fields[appStoreVersionLocalizations]=locale`,
  )
).data;
for (const [storeLocale, text] of Object.entries(whatsNew)) {
  const existing = localizations.find((item) => item.attributes.locale === storeLocale);
  const answer = existing
    ? await api('PATCH', `/v1/appStoreVersionLocalizations/${existing.id}`, {
        data: { type: 'appStoreVersionLocalizations', id: existing.id, attributes: { whatsNew: text } },
      })
    : await api('POST', '/v1/appStoreVersionLocalizations', {
        data: {
          type: 'appStoreVersionLocalizations',
          attributes: { locale: storeLocale, whatsNew: text },
          relationships: { appStoreVersion: { data: versionRef } },
        },
      });
  if (answer.data.attributes.whatsNew !== text) fail(SCRIPT, `the store did not keep what is new in ${storeLocale}`);
}
report(`what is new is set in ${Object.keys(whatsNew).length} languages`);
const strangers = localizations
  .map((item) => item.attributes.locale)
  .filter((locale) => !Object.values(STORE_LOCALES).includes(locale));
if (strangers.length > 0) report(`the version also has ${strangers.join(', ')}: its text is left as it was`);

await api('PATCH', `/v1/appStoreVersions/${version.id}/relationships/build`, {
  data: { type: 'builds', id: build.id },
});
report(`build ${args.build} attached`);

if (args.noSubmit) {
  report('not submitted (--no-submit): the version is ready in App Store Connect');
  process.exit(0);
}

let submission = (await api('GET', OPEN_SUBMISSIONS)).data[0];
const carried = submission?.relationships?.items?.data ?? [];
if (submission && carried.length > 0) {
  const forReview = submission.relationships.appStoreVersionForReview?.data?.id;
  if (carried.length > 1 || forReview !== version.id) {
    fail(
      SCRIPT,
      'a review submission not yet submitted carries something else: nothing submitted; see App Store Connect',
    );
  }
  report('the version is in a review submission already');
} else {
  submission ??= (
    await api('POST', '/v1/reviewSubmissions', {
      data: { type: 'reviewSubmissions', attributes: { platform: PLATFORM }, relationships: { app: { data: app } } },
    })
  ).data;
  await api('POST', '/v1/reviewSubmissionItems', {
    data: {
      type: 'reviewSubmissionItems',
      relationships: {
        reviewSubmission: { data: { type: 'reviewSubmissions', id: submission.id } },
        appStoreVersion: { data: versionRef },
      },
    },
  });
}
const submitted = await api('PATCH', `/v1/reviewSubmissions/${submission.id}`, {
  data: { type: 'reviewSubmissions', id: submission.id, attributes: { submitted: true } },
});
report(`submitted for review: ${submitted.data.attributes.state}`);
