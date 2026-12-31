/**
 * Behavior of `scripts/stores/plan.mjs` — the step that decides, for
 * each store, whether a run submits, rehearses or stays away. Run as a
 * child process against a tree that holds the extension's version and
 * its changelog entry.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(__dirname, '../../../../../scripts/stores/plan.mjs');

let root: string;

function tree(version: string, entryChannel?: string): void {
  root = mkdtempSync(path.join(tmpdir(), 'oh-store-plan-'));
  mkdirSync(path.join(root, 'apps/extension'), { recursive: true });
  writeFileSync(path.join(root, 'apps/extension/package.json'), JSON.stringify({ version }));
  if (entryChannel) {
    const year = path.join(root, 'changelog/extension', version.split('.')[0]);
    mkdirSync(year, { recursive: true });
    writeFileSync(
      path.join(year, `${version}.md`),
      `---\nversion: ${version}\ndate: 2026-12-31\nchannel: ${entryChannel}\nseverity: normal\n---\n\nNotes.\n`,
    );
  }
}

function plan(args: string[]): { code: number | null; outputs: Record<string, string>; stderr: string } {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], {
    encoding: 'utf8',
  });
  const outputs = Object.fromEntries(
    stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => line.split('=')),
  );
  return { code: status, outputs, stderr };
}

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('stores/plan', () => {
  it('rehearses every store on a release while the switch names none', () => {
    tree('2026.12.3', 'stable');
    const { code, outputs } = plan(['--tag', 'v2026.12.3', '--event', 'release', '--submit', '']);

    expect(code).toBe(0);
    expect(outputs).toEqual({
      go: 'true',
      version: '2026.12.3',
      chrome: 'dry-run',
      edge: 'dry-run',
      firefox: 'dry-run',
      stores: 'chrome,edge,firefox',
      firefox_source: 'false',
    });
  });

  it('submits on a release to the stores the switch names and rehearses the others', () => {
    tree('2026.12.3', 'stable');
    const { outputs } = plan(['--tag', 'v2026.12.3', '--event', 'release', '--submit', 'Chrome, firefox']);

    expect(outputs).toMatchObject({ go: 'true', chrome: 'submit', edge: 'dry-run', firefox: 'submit' });
  });

  it('never sends the source archive on a release', () => {
    tree('2026.12.3', 'stable');
    const { outputs } = plan([
      '--tag',
      'v2026.12.3',
      '--event',
      'release',
      '--submit',
      'firefox',
      '--firefox-source',
      'true',
    ]);

    expect(outputs.firefox_source).toBe('false');
  });

  it('runs a hand start as a dry run unless it says otherwise, whatever the switch names', () => {
    tree('2026.12.3', 'stable');
    const args = ['--tag', 'v2026.12.3', '--event', 'manual', '--submit', 'chrome,edge,firefox'];

    expect(plan(args).outputs).toMatchObject({ chrome: 'dry-run', edge: 'dry-run', firefox: 'dry-run' });
    expect(plan([...args, '--dry-run', 'true']).outputs).toMatchObject({ chrome: 'dry-run' });
    expect(plan([...args, '--dry-run', 'false']).outputs).toMatchObject({
      chrome: 'submit',
      edge: 'submit',
      firefox: 'submit',
    });
  });

  it('runs one store alone on a hand start that names it', () => {
    tree('2026.12.3', 'stable');
    const { outputs } = plan([
      '--tag',
      'v2026.12.3',
      '--event',
      'manual',
      '--store',
      'firefox',
      '--dry-run',
      'false',
      '--firefox-source',
      'true',
    ]);

    expect(outputs).toMatchObject({
      chrome: 'skip',
      edge: 'skip',
      firefox: 'submit',
      stores: 'firefox',
      firefox_source: 'true',
    });
  });

  it('sends no source archive when the hand start leaves Firefox out', () => {
    tree('2026.12.3', 'stable');
    const { outputs } = plan([
      '--tag',
      'v2026.12.3',
      '--event',
      'manual',
      '--store',
      'chrome',
      '--firefox-source',
      'true',
    ]);

    expect(outputs).toMatchObject({ chrome: 'dry-run', firefox: 'skip', firefox_source: 'false' });
  });

  it.each(['v2026.12.3-beta.1', 'v2026.12.3-ext', 'v2026.12.3-cli', 'main'])('plans nothing for %s', (tag) => {
    tree('2026.12.3', 'stable');
    const { code, outputs, stderr } = plan(['--tag', tag, '--event', 'release', '--submit', 'chrome,edge,firefox']);

    expect(code).toBe(0);
    expect(outputs).toMatchObject({ go: 'false', chrome: 'skip', edge: 'skip', firefox: 'skip', stores: '' });
    expect(stderr).toContain('not a stable release tag');
  });

  it('plans nothing for a release whose extension has no entry', () => {
    tree('2026.12.3');
    const { code, outputs, stderr } = plan(['--tag', 'v2026.12.3', '--event', 'release', '--submit', 'chrome']);

    expect(code).toBe(0);
    expect(outputs).toMatchObject({ go: 'false', chrome: 'skip' });
    expect(stderr).toContain('the extension has no changelog entry for 2026.12.3');
  });

  it('plans nothing while the entry is still a beta one', () => {
    tree('2026.12.3', 'beta');
    const { outputs, stderr } = plan(['--tag', 'v2026.12.3', '--event', 'release', '--submit', 'chrome']);

    expect(outputs).toMatchObject({ go: 'false', chrome: 'skip' });
    expect(stderr).toContain('reads channel beta');
  });

  it('fails when the extension is not the version of the tag', () => {
    tree('2026.12.2', 'stable');
    const { code, stderr } = plan(['--tag', 'v2026.12.3', '--event', 'manual']);

    expect(code).toBe(1);
    expect(stderr).toContain('the extension is 2026.12.2 at v2026.12.3');
  });

  it('fails on a switch that names no store', () => {
    tree('2026.12.3', 'stable');
    const { code, stderr } = plan(['--tag', 'v2026.12.3', '--event', 'release', '--submit', 'chrome,safari']);

    expect(code).toBe(1);
    expect(stderr).toContain('--submit names no store: safari');
  });
});
