/**
 * Behavior of `scripts/set-package-ramp.mjs` — the one act that lets
 * classic installs move to the Windows package by themselves. Run as a
 * child process on a copy of a live pointer: what it writes is what is
 * uploaded in the pointer's place.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(__dirname, '../../../../../scripts/set-package-ramp.mjs');
const WORKFLOW = path.resolve(__dirname, '../../../../../.github/workflows/package-ramp.yml');
const RELEASE_WORKFLOW = path.resolve(__dirname, '../../../../../.github/workflows/release.yml');

const BASE = 'https://updates.openheaders.io/dl/v2026.11.3-beta.14';
const LIVE_POINTER = {
  version: '2026.11.3-beta.14',
  packageVersion: '2026.11.3.14',
  tag: 'v2026.11.3-beta.14',
  publisher: 'CN=John Doe SRL, O=John Doe SRL, L=Iasi, S=Iasi, C=RO',
  packages: {
    x64: { url: `${BASE}/OpenHeaders-2026.11.3-beta.14-x64.msix`, size: 256, sha256: 'a'.repeat(64) },
    arm64: { url: `${BASE}/OpenHeaders-2026.11.3-beta.14-arm64.msix`, size: 252, sha256: 'b'.repeat(64) },
  },
  stop: false,
  ramp: { x64: 0, arm64: 0 },
};

let workDir: string;

function setRamp(
  live: unknown,
  flags: string[],
): { status: number | null; stdout: string; stderr: string; out: string } {
  workDir = mkdtempSync(path.join(tmpdir(), 'oh-package-ramp-'));
  const liveFile = path.join(workDir, 'live.json');
  const out = path.join(workDir, 'next.json');
  writeFileSync(liveFile, typeof live === 'string' ? live : JSON.stringify(live));
  const ran = spawnSync(process.execPath, [SCRIPT, liveFile, out, ...flags], { encoding: 'utf8' });
  return { status: ran.status, stdout: ran.stdout, stderr: ran.stderr, out };
}

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true });
});

describe('set-package-ramp', () => {
  it('raises one arch and leaves every other field of the pointer as it was', () => {
    const { status, stdout, out } = setRamp(LIVE_POINTER, ['--arm64=10', '--x64=0']);

    expect(status).toBe(0);
    expect(JSON.parse(readFileSync(out, 'utf8'))).toEqual({ ...LIVE_POINTER, ramp: { x64: 0, arm64: 10 } });
    expect(readFileSync(out, 'utf8').endsWith('}\n')).toBe(true);
    expect(stdout).toContain('arm64 0 -> 10');
    expect(stdout).toContain('x64 0 -> 0');
  });

  it('closes a raised ramp: both arches back to 0', () => {
    const { status, out } = setRamp({ ...LIVE_POINTER, ramp: { x64: 25, arm64: 100 } }, ['--arm64=0', '--x64=0']);

    expect(status).toBe(0);
    expect(JSON.parse(readFileSync(out, 'utf8')).ramp).toEqual({ x64: 0, arm64: 0 });
  });

  it('writes the two shares over the single number older pointers carry', () => {
    const { status, stdout, out } = setRamp({ ...LIVE_POINTER, ramp: 100 }, ['--arm64=1', '--x64=0']);

    expect(status).toBe(0);
    expect(JSON.parse(readFileSync(out, 'utf8')).ramp).toEqual({ x64: 0, arm64: 1 });
    expect(stdout).toContain('arm64 0 -> 1');
  });

  it.each([
    ['one arch is not named', ['--arm64=10'], 'names no share for x64'],
    ['a share is above 100', ['--arm64=101', '--x64=0'], 'whole number from 0 to 100'],
    ['a share is not a whole number', ['--arm64=2.5', '--x64=0'], 'whole number from 0 to 100'],
    ['a share is empty', ['--arm64=', '--x64=0'], 'whole number from 0 to 100'],
    ['a share is negative', ['--arm64=-1', '--x64=0'], 'whole number from 0 to 100'],
    ['an option is unknown', ['--arm64=1', '--x64=0', '--ia32=5'], "unknown option '--ia32=5'"],
  ])('writes nothing when %s', (_case, flags, why) => {
    const { status, stderr, out } = setRamp(LIVE_POINTER, flags);

    expect(status).toBe(1);
    expect(stderr).toContain(why);
    expect(existsSync(out)).toBe(false);
  });

  it.each([
    ['the channel has no pointer yet', {}, 'names no release'],
    ['the pointer is not JSON', 'not json', 'cannot read the live package pointer'],
    ['the pointer is a list', [], 'not an object'],
  ])('writes nothing when %s', (_case, live, why) => {
    const { status, stderr, out } = setRamp(live, ['--arm64=10', '--x64=0']);

    expect(status).toBe(1);
    expect(stderr).toContain(why);
    expect(existsSync(out)).toBe(false);
  });

  it('refuses to move an arch the pointer has no package for', () => {
    const { x64: _x64, ...armOnly } = LIVE_POINTER.packages;
    const { status, stderr, out } = setRamp({ ...LIVE_POINTER, packages: armOnly }, ['--arm64=10', '--x64=5']);

    expect(status).toBe(1);
    expect(stderr).toContain('names no x64 package');
    expect(existsSync(out)).toBe(false);
  });
});

describe('the Package Ramp workflow', () => {
  const workflow = readFileSync(WORKFLOW, 'utf8');

  it('writes the Beta pointer alone', () => {
    expect(workflow).toContain('POINTER_KEY: desktop/beta/windows-package.json');
    expect(workflow).not.toContain('desktop/stable');
  });

  it('plans by default, and never interleaves with a release', () => {
    expect(workflow).toMatch(/dry_run:\n(?: {8}.*\n)*? {8}default: true/);
    expect(workflow).toContain('group: release-feed');
  });

  it('uploads the pointer as a release does', () => {
    const release = readFileSync(RELEASE_WORKFLOW, 'utf8');
    const cache = 'public, max-age=300, must-revalidate';
    expect(release).toContain(`cache="${cache}"`);
    expect(workflow).toContain(`--cache-control "${cache}"`);
    expect(workflow).toContain('--content-type "application/json"');
  });
});
