/**
 * Behavior of `scripts/generate-update-feed.mjs` — the release step
 * that stages the updates.openheaders.io pointer layout. Run as a
 * child process against fixture inputs: what lands on the feed is
 * exactly what these rows assert.
 */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(__dirname, '../../../../../scripts/generate-update-feed.mjs');
const DOWNLOAD_BASE = 'https://github.com/OpenHeaders/open-headers/releases/download/v2026.7.2';

const LATEST_MAC_YML = [
  'version: 2026.7.2',
  'files:',
  '  - url: OpenHeaders-2026.7.2-mac-arm64.zip',
  '    sha512: abc==',
  '    size: 123',
  '  - url: OpenHeaders-2026.7.2-mac-arm64.dmg',
  '    sha512: def==',
  '    size: 456',
  'path: OpenHeaders-2026.7.2-mac-arm64.zip',
  'sha512: abc==',
  "releaseDate: '2026-07-17T00:00:00.000Z'",
  '',
].join('\n');

const VERSIONS_JSON = JSON.stringify(
  {
    desktop: { latest: '2026.7.2', tag: 'v2026.7.2', severity: 'normal' },
    daemon: { latest: '2026.7.0', tag: 'v2026.7.2', severity: 'normal' },
    cli: { latest: '2026.7.1', tag: 'v2026.7.2', severity: 'normal' },
  },
  null,
  2,
);

let workDir: string;

/** Live channel manifests as the release job hands them over (`{}` = the channel has none yet). */
type LiveManifests = { stable?: unknown; beta?: unknown };

/** What the legs that signed a package hand over: each one's reading of the signer's subject. */
type PackageInputs = { publishers?: string[]; livePointers?: unknown[] };

function stage(
  tag: string,
  files: Record<string, string>,
  live: LiveManifests = {},
  packageInputs: PackageInputs = {},
): { out: string; run: () => string } {
  workDir = mkdtempSync(path.join(tmpdir(), 'oh-update-feed-'));
  const input = path.join(workDir, 'processed_files');
  const out = path.join(workDir, 'feed');
  mkdirSync(input, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(path.join(input, name), content);
  }
  const flags: string[] = [];
  for (const channel of ['stable', 'beta'] as const) {
    if (live[channel] === undefined) continue;
    const file = path.join(workDir, `live_${channel}.json`);
    writeFileSync(file, JSON.stringify(live[channel]));
    flags.push(`--live-${channel}=${file}`);
  }
  for (const [index, subject] of (packageInputs.publishers ?? []).entries()) {
    const file = path.join(workDir, `package_publisher_${index}.txt`);
    writeFileSync(file, subject);
    flags.push(`--package-publisher=${file}`);
  }
  for (const [index, pointer] of (packageInputs.livePointers ?? []).entries()) {
    const file = path.join(workDir, `live_package_${index}.json`);
    writeFileSync(file, JSON.stringify(pointer));
    flags.push(`--live-package=${file}`);
  }
  const run = () =>
    execFileSync(process.execPath, [SCRIPT, tag, DOWNLOAD_BASE, input, out, ...flags], { encoding: 'utf8' });
  return { out, run };
}

function readJson(file: string): Record<string, Record<string, unknown>> {
  return JSON.parse(readFileSync(file, 'utf8'));
}

const LIVE_BETA_OLDER = {
  desktop: { latest: '2026.7.2-beta.3', tag: 'v2026.7.2-beta.3', severity: 'normal' },
  daemon: { latest: '2026.7.0', tag: 'v2026.7.1', severity: 'normal' },
  cli: { latest: '2026.7.1', tag: 'v2026.7.1', severity: 'normal' },
};

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

describe('generate-update-feed', () => {
  it('stages stable pointers with absolute asset URLs', () => {
    const { out, run } = stage('v2026.7.2', {
      'latest-mac.yml': LATEST_MAC_YML,
      'versions.json': VERSIONS_JSON,
      'install-oh.ps1': '# signed artifact copy',
    });
    run();

    const yml = readFileSync(path.join(out, 'desktop/stable/latest-mac.yml'), 'utf8');
    expect(yml).toContain(`  - url: ${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-mac-arm64.zip`);
    expect(yml).toContain(`  - url: ${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-mac-arm64.dmg`);
    expect(yml).toContain(`path: ${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-mac-arm64.zip`);
    // Hashes, sizes, and dates ride through untouched.
    expect(yml).toContain('sha512: abc==');
    expect(yml).toContain('size: 456');

    expect(JSON.parse(readFileSync(path.join(out, 'versions/stable.json'), 'utf8'))).toEqual(JSON.parse(VERSIONS_JSON));
    expect(existsSync(path.join(out, 'install.sh'))).toBe(true);
    expect(existsSync(path.join(out, 'install.ps1'))).toBe(true);
  });

  it('stages the signed install-oh.ps1 release artifact as the feed copy', () => {
    const { out, run } = stage('v2026.7.2', {
      'latest-mac.yml': LATEST_MAC_YML,
      'versions.json': VERSIONS_JSON,
      'install-oh.ps1': '# signed artifact copy',
    });
    run();

    expect(readFileSync(path.join(out, 'install.ps1'), 'utf8')).toBe('# signed artifact copy');
  });

  it('fails a stable tag without the signed install-oh.ps1 instead of staging the checkout copy', () => {
    const { run } = stage('v2026.7.2', { 'latest-mac.yml': LATEST_MAC_YML, 'versions.json': VERSIONS_JSON });

    expect(run).toThrow(/install-oh\.ps1 .* is missing/);
  });

  it('a beta tag never touches stable paths', () => {
    const { out, run } = stage('v2026.8.0-beta.1', {
      'latest-mac.yml': LATEST_MAC_YML,
      'versions.json': VERSIONS_JSON,
    });
    run();

    expect(readdirSync(path.join(out, 'desktop'))).toEqual(['beta']);
    expect(readdirSync(path.join(out, 'versions'))).toEqual(['beta.json']);
    expect(existsSync(path.join(out, 'desktop/stable'))).toBe(false);
    expect(existsSync(path.join(out, 'install.sh'))).toBe(false);
    expect(existsSync(path.join(out, 'install.ps1'))).toBe(false);
  });

  it('normalizes beta-named channel files to the latest names clients request', () => {
    const { out, run } = stage('v2026.8.0-beta.1', {
      'beta-mac.yml': LATEST_MAC_YML,
      'beta.yml': LATEST_MAC_YML,
      'builder-debug.yml': 'not: a feed file',
      'versions.json': VERSIONS_JSON,
    });
    run();

    expect(readdirSync(path.join(out, 'desktop/beta')).sort()).toEqual(['latest-mac.yml', 'latest.yml']);
    const yml = readFileSync(path.join(out, 'desktop/beta/latest-mac.yml'), 'utf8');
    expect(yml).toContain(`  - url: ${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-mac-arm64.zip`);
  });

  it('fails when both channel spellings of one feed file are present', () => {
    const { run } = stage('v2026.8.0-beta.1', {
      'beta-mac.yml': LATEST_MAC_YML,
      'latest-mac.yml': LATEST_MAC_YML,
      'versions.json': VERSIONS_JSON,
    });
    expect(run).toThrow();
  });

  it('is idempotent over already-absolute URLs', () => {
    const absolute = LATEST_MAC_YML.replaceAll(
      'url: OpenHeaders-2026.7.2-mac-arm64.zip',
      `url: ${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-mac-arm64.zip`,
    );
    const { out, run } = stage('v2026.7.2', {
      'latest-mac.yml': absolute,
      'versions.json': VERSIONS_JSON,
      'install-oh.ps1': '# signed',
    });
    run();

    const yml = readFileSync(path.join(out, 'desktop/stable/latest-mac.yml'), 'utf8');
    expect(yml).not.toContain(`${DOWNLOAD_BASE}/${DOWNLOAD_BASE}`);
    expect(yml).toContain(`  - url: ${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-mac-arm64.zip`);
  });

  it('still stages the severity manifest when no desktop legs produced feed files', () => {
    const { out, run } = stage('v2026.7.2', { 'versions.json': VERSIONS_JSON, 'install-oh.ps1': '# signed' });
    run();

    expect(existsSync(path.join(out, 'desktop'))).toBe(false);
    expect(existsSync(path.join(out, 'versions/stable.json'))).toBe(true);
  });

  it('fails without a versions manifest', () => {
    const { run } = stage('v2026.7.2', { 'latest-mac.yml': LATEST_MAC_YML });
    expect(run).toThrow();
  });

  describe('stable overtakes beta', () => {
    it('stages the stable pointers under desktop/beta and moves the beta entries it is newer than', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { 'latest-mac.yml': LATEST_MAC_YML, 'versions.json': VERSIONS_JSON, 'install-oh.ps1': '# signed' },
        { beta: LIVE_BETA_OLDER },
      );
      run();

      expect(readFileSync(path.join(out, 'desktop/beta/latest-mac.yml'), 'utf8')).toBe(
        readFileSync(path.join(out, 'desktop/stable/latest-mac.yml'), 'utf8'),
      );
      const beta = readJson(path.join(out, 'versions/beta.json'));
      expect(beta.desktop).toEqual({ latest: '2026.7.2', tag: 'v2026.7.2', severity: 'normal' });
      // daemon and cli are not newer on stable: the beta entries stay byte-exact.
      expect(beta.daemon).toEqual(LIVE_BETA_OLDER.daemon);
      expect(beta.cli).toEqual(LIVE_BETA_OLDER.cli);
      expect(beta.extension).toBeUndefined();
      expect(readJson(path.join(out, 'versions/stable.json'))).toEqual(JSON.parse(VERSIONS_JSON));
    });

    it('leaves a newer beta channel untouched', () => {
      const newerBeta = {
        ...LIVE_BETA_OLDER,
        desktop: { latest: '2026.7.3-beta.1', tag: 'v2026.7.3-beta.1', severity: 'normal' },
      };
      const { out, run } = stage(
        'v2026.7.2',
        { 'latest-mac.yml': LATEST_MAC_YML, 'versions.json': VERSIONS_JSON, 'install-oh.ps1': '# signed' },
        { beta: newerBeta },
      );
      run();

      expect(existsSync(path.join(out, 'desktop/beta'))).toBe(false);
      expect(existsSync(path.join(out, 'versions/beta.json'))).toBe(false);
    });

    it('creates the beta channel from the stable when none exists yet', () => {
      const withExtension = JSON.stringify({
        ...JSON.parse(VERSIONS_JSON),
        extension: { latest: '2026.7.2', tag: 'v2026.7.2', severity: 'normal', stores: { chrome: '2026.7.1' } },
      });
      const { out, run } = stage(
        'v2026.7.2',
        { 'latest-mac.yml': LATEST_MAC_YML, 'versions.json': withExtension, 'install-oh.ps1': '# signed' },
        { beta: {} },
      );
      run();

      const beta = readJson(path.join(out, 'versions/beta.json'));
      expect(Object.keys(beta).sort()).toEqual(['cli', 'daemon', 'desktop']);
      expect(beta.desktop).toEqual({ latest: '2026.7.2', tag: 'v2026.7.2', severity: 'normal' });
      expect(existsSync(path.join(out, 'desktop/beta/latest-mac.yml'))).toBe(true);
    });

    it('never moves the beta desktop entry without pointer files to serve it', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { 'versions.json': VERSIONS_JSON, 'install-oh.ps1': '# signed' },
        { beta: { ...LIVE_BETA_OLDER, cli: { latest: '2026.7.0', tag: 'v2026.7.0', severity: 'normal' } } },
      );
      run();

      const beta = readJson(path.join(out, 'versions/beta.json'));
      expect(beta.desktop).toEqual(LIVE_BETA_OLDER.desktop);
      expect(beta.cli).toEqual({ latest: '2026.7.1', tag: 'v2026.7.2', severity: 'normal' });
      expect(existsSync(path.join(out, 'desktop/beta'))).toBe(false);
    });

    it('does nothing without the live beta manifest', () => {
      const { out, run } = stage('v2026.7.2', {
        'latest-mac.yml': LATEST_MAC_YML,
        'versions.json': VERSIONS_JSON,
        'install-oh.ps1': '# signed',
      });
      run();

      expect(existsSync(path.join(out, 'desktop/beta'))).toBe(false);
      expect(existsSync(path.join(out, 'versions/beta.json'))).toBe(false);
    });
  });

  describe('the Windows package pointer', () => {
    const PUBLISHER = 'CN=John Doe SRL, O=John Doe SRL, L=Iasi, S=Iasi, C=RO';
    const X64_BYTES = 'the x64 package';
    const ARM64_BYTES = 'the arm64 package, a little longer';
    const STABLE_INPUT = {
      'latest-mac.yml': LATEST_MAC_YML,
      'versions.json': VERSIONS_JSON,
      'install-oh.ps1': '# signed',
    };
    const STABLE_PACKAGES = {
      'OpenHeaders-2026.7.2-x64.msix': X64_BYTES,
      'OpenHeaders-2026.7.2-arm64.msix': ARM64_BYTES,
    };
    const sha256 = (content: string) => createHash('sha256').update(content).digest('hex');

    it('stages one pointer for both arches when the input holds the packages', () => {
      const { out, run } = stage('v2026.7.2', { ...STABLE_INPUT, ...STABLE_PACKAGES }, {}, { publishers: [PUBLISHER] });
      run();

      expect(JSON.parse(readFileSync(path.join(out, 'desktop/stable/windows-package.json'), 'utf8'))).toEqual({
        version: '2026.7.2',
        packageVersion: '2026.7.2.1000',
        tag: 'v2026.7.2',
        publisher: PUBLISHER,
        packages: {
          x64: {
            url: `${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-x64.msix`,
            size: X64_BYTES.length,
            sha256: sha256(X64_BYTES),
          },
          arm64: {
            url: `${DOWNLOAD_BASE}/OpenHeaders-2026.7.2-arm64.msix`,
            size: ARM64_BYTES.length,
            sha256: sha256(ARM64_BYTES),
          },
        },
        stop: false,
        ramp: { x64: 0, arm64: 0 },
      });
      expect(existsSync(path.join(out, 'desktop/stable/latest-mac.yml'))).toBe(true);
    });

    it('closes the ramp a live pointer had raised: a release moves nobody by itself', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, ...STABLE_PACKAGES },
        {},
        {
          publishers: [PUBLISHER],
          livePointers: [
            { version: '2026.7.1', tag: 'v2026.7.1', publisher: PUBLISHER, ramp: { x64: 25, arm64: 100 } },
          ],
        },
      );
      run();

      expect(readJson(path.join(out, 'desktop/stable/windows-package.json')).ramp).toEqual({ x64: 0, arm64: 0 });
    });

    it('stages no pointer when the input holds no package', () => {
      const { out, run } = stage('v2026.7.2', STABLE_INPUT, {}, { publishers: [PUBLISHER] });
      run();

      expect(readdirSync(path.join(out, 'desktop/stable'))).toEqual(['latest-mac.yml']);
    });

    it("gives a beta's pointer the beta's package version, under the beta channel alone", () => {
      const { out, run } = stage(
        'v2026.8.0-beta.3',
        {
          'beta-mac.yml': LATEST_MAC_YML,
          'versions.json': VERSIONS_JSON,
          'OpenHeaders-2026.8.0-beta.3-x64.msix': X64_BYTES,
          'OpenHeaders-2026.8.0-beta.3-arm64.msix': ARM64_BYTES,
        },
        {},
        { publishers: [PUBLISHER] },
      );
      run();

      const pointer = JSON.parse(readFileSync(path.join(out, 'desktop/beta/windows-package.json'), 'utf8'));
      expect(pointer).toMatchObject({
        version: '2026.8.0-beta.3',
        packageVersion: '2026.8.0.3',
        tag: 'v2026.8.0-beta.3',
      });
      expect(pointer.packages.arm64.url).toBe(`${DOWNLOAD_BASE}/OpenHeaders-2026.8.0-beta.3-arm64.msix`);
      expect(existsSync(path.join(out, 'desktop/stable'))).toBe(false);
    });

    it('takes the publisher as its one line from every leg that signed', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, ...STABLE_PACKAGES },
        {},
        { publishers: [`\uFEFF${PUBLISHER}\r\n`, `${PUBLISHER}\n`] },
      );
      run();

      expect(readJson(path.join(out, 'desktop/stable/windows-package.json')).publisher).toBe(PUBLISHER);
    });

    it('fails with nothing staged when a package is missing for one arch', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, 'OpenHeaders-2026.7.2-x64.msix': X64_BYTES },
        {},
        { publishers: [PUBLISHER] },
      );

      expect(run).toThrow(/a Windows package is missing from the input: OpenHeaders-2026\.7\.2-arm64\.msix/);
      expect(existsSync(out)).toBe(false);
    });

    it("fails on a package that is not this release's", () => {
      const { run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, ...STABLE_PACKAGES, 'OpenHeaders-2026.7.1-x64.msix': X64_BYTES },
        {},
        { publishers: [PUBLISHER] },
      );

      expect(run).toThrow(/not this release's: OpenHeaders-2026\.7\.1-x64\.msix/);
    });

    it('fails on a package no leg named a publisher for', () => {
      const { run } = stage('v2026.7.2', { ...STABLE_INPUT, ...STABLE_PACKAGES });

      expect(run).toThrow(/no --package-publisher names its signer/);
    });

    it('fails when two legs name two publishers', () => {
      const { run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, ...STABLE_PACKAGES },
        {},
        { publishers: [PUBLISHER, 'CN=Jane Doe SRL, O=Jane Doe SRL, L=Iasi, S=Iasi, C=RO'] },
      );

      expect(run).toThrow(/name two publishers: 'CN=John Doe SRL.*' and 'CN=Jane Doe SRL/);
    });

    it('rides with the installer pointers when the stable overtakes the beta channel', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, ...STABLE_PACKAGES },
        { beta: LIVE_BETA_OLDER },
        { publishers: [PUBLISHER] },
      );
      run();

      expect(readFileSync(path.join(out, 'desktop/beta/windows-package.json'), 'utf8')).toBe(
        readFileSync(path.join(out, 'desktop/stable/windows-package.json'), 'utf8'),
      );
    });

    it('stays out of a beta channel that is newer than the stable', () => {
      const newerBeta = {
        ...LIVE_BETA_OLDER,
        desktop: { latest: '2026.7.3-beta.1', tag: 'v2026.7.3-beta.1', severity: 'normal' },
      };
      const { out, run } = stage(
        'v2026.7.2',
        { ...STABLE_INPUT, ...STABLE_PACKAGES },
        { beta: newerBeta },
        { publishers: [PUBLISHER] },
      );
      run();

      expect(existsSync(path.join(out, 'desktop/beta'))).toBe(false);
    });
  });

  describe('the publisher between releases', () => {
    const PUBLISHER = 'CN=John Doe SRL, O=John Doe SRL, L=Iasi, S=Iasi, C=RO';
    const OTHER_PUBLISHER = 'CN=Jane Doe SRL, O=Jane Doe SRL, L=Iasi, S=Iasi, C=RO';
    const INPUT = {
      'latest-mac.yml': LATEST_MAC_YML,
      'versions.json': VERSIONS_JSON,
      'install-oh.ps1': '# signed',
    };
    const PACKAGES = {
      'OpenHeaders-2026.7.2-x64.msix': 'the x64 package',
      'OpenHeaders-2026.7.2-arm64.msix': 'the arm64 package',
    };
    const livePointer = (publisher: string) => ({ version: '2026.7.1', tag: 'v2026.7.1', publisher });

    it('stages a release signed by the publisher every live pointer names', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...INPUT, ...PACKAGES },
        {},
        { publishers: [PUBLISHER], livePointers: [livePointer(PUBLISHER), livePointer(PUBLISHER)] },
      );
      run();

      expect(existsSync(path.join(out, 'desktop/stable/windows-package.json'))).toBe(true);
    });

    it('stages the first pointer of a channel that has none yet', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...INPUT, ...PACKAGES },
        {},
        { publishers: [PUBLISHER], livePointers: [{}] },
      );
      run();

      expect(existsSync(path.join(out, 'desktop/stable/windows-package.json'))).toBe(true);
    });

    it('fails with nothing staged when a live pointer names another publisher, naming both', () => {
      const { out, run } = stage(
        'v2026.7.2',
        { ...INPUT, ...PACKAGES },
        {},
        { publishers: [PUBLISHER], livePointers: [livePointer(PUBLISHER), livePointer(OTHER_PUBLISHER)] },
      );

      expect(run).toThrow(
        /signed by 'CN=John Doe SRL.*', the live pointer live_package_1\.json names 'CN=Jane Doe SRL/,
      );
      expect(existsSync(out)).toBe(false);
    });

    it('fails on a live pointer that names no publisher', () => {
      const { run } = stage(
        'v2026.7.2',
        { ...INPUT, ...PACKAGES },
        {},
        { publishers: [PUBLISHER], livePointers: [{ version: '2026.7.1', tag: 'v2026.7.1' }] },
      );

      expect(run).toThrow(/the live package pointer names no publisher/);
    });

    it('holds a release without packages to no publisher', () => {
      const { out, run } = stage('v2026.7.2', INPUT, {}, { livePointers: [livePointer(OTHER_PUBLISHER)] });
      run();

      expect(readdirSync(path.join(out, 'desktop/stable'))).toEqual(['latest-mac.yml']);
    });
  });

  describe('beta never behind stable', () => {
    const betaVersions = JSON.stringify({
      desktop: { latest: '2026.7.1-beta.2', tag: 'v2026.7.1-beta.2', severity: 'normal' },
    });

    it('fails a beta tag older than the live stable', () => {
      const { run } = stage(
        'v2026.7.1-beta.2',
        { 'beta-mac.yml': LATEST_MAC_YML, 'versions.json': betaVersions },
        { stable: { desktop: { latest: '2026.7.2', tag: 'v2026.7.2', severity: 'normal' } } },
      );
      expect(run).toThrow(/older than the live stable 2026.7.2/);
    });

    it('stages a beta newer than the live stable', () => {
      const { out, run } = stage(
        'v2026.7.1-beta.2',
        { 'beta-mac.yml': LATEST_MAC_YML, 'versions.json': betaVersions },
        { stable: { desktop: { latest: '2026.7.0', tag: 'v2026.7.0', severity: 'normal' } } },
      );
      run();
      expect(existsSync(path.join(out, 'desktop/beta/latest-mac.yml'))).toBe(true);
    });
  });
});
