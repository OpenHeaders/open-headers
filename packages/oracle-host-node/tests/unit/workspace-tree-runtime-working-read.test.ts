/**
 * The real runtime's two reads of a working file a caller names — the
 * Commit window's diff and Jump to Source — on a bound folder that is a
 * real repository: git's own files are no side of a diff, a link is
 * shown as the link a commit would record and never read through, a
 * path beneath a link reads as git reads it, and a manifest that is a
 * link or lies through one names no entity. A link is a symbolic link
 * here.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openRuntimeHarness, type RuntimeHarness } from './_runtime-harness';

const OUTSIDE_TEXT = 'token: 5f2c9a1e-john-doe\n';
const ENVIRONMENT = 'schemaVersion: 5\nuid: env00001\nname: dev\n';

let harness: RuntimeHarness;
let outside: string;

const inTree = (relative: string): string => path.join(harness.rootDir, ...relative.split('/'));

async function write(relative: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(inTree(relative)), { recursive: true });
  await fs.writeFile(inTree(relative), content, 'utf-8');
}

const diffOf = (relative: string) => harness.runtime.workingFileDiff(harness.workspaceId, relative);
const entityAt = (relative: string) => harness.runtime.entityAtPath(harness.workspaceId, relative);

beforeEach(async () => {
  harness = await openRuntimeHarness();
  outside = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-working-read-outside-')));
  await fs.writeFile(path.join(outside, 'kept.yaml'), OUTSIDE_TEXT, 'utf-8');
  await fs.writeFile(path.join(outside, 'dev.yaml'), ENVIRONMENT, 'utf-8');
}, 30_000);

afterEach(async () => {
  await harness.dispose();
  await fs.rm(outside, { recursive: true, force: true });
});

describe('the diff of a working file', () => {
  it('still shows a changed file’s two sides', { timeout: 30_000 }, async () => {
    await write('notes/readme.md', 'first\n');
    await harness.git('add', 'notes/readme.md');
    await harness.git('commit', '-m', 'seed');
    await write('notes/readme.md', 'second\n');

    expect(await diffOf('notes/readme.md')).toMatchObject({
      ok: true,
      diff: { oldContent: 'first\n', newContent: 'second\n', binary: false, tooLarge: false },
    });
  });

  it('is refused for a file of git’s own directory, which stands and holds text', { timeout: 30_000 }, async () => {
    expect((await fs.readFile(inTree('.git/config'), 'utf-8')).length).toBeGreaterThan(0);
    expect(await diffOf('.git/config')).toEqual({ ok: false, reason: 'unknown-path', detail: expect.any(String) });
  });

  it('is refused for a secret file on disk', { timeout: 30_000 }, async () => {
    await write('environments/dev-env00001.secret.yaml', OUTSIDE_TEXT);
    expect(await diffOf('environments/dev-env00001.secret.yaml')).toEqual({
      ok: false,
      reason: 'unknown-path',
      detail: expect.any(String),
    });
  });

  it('shows a link as where it points, not as what stands there', { timeout: 30_000 }, async () => {
    const target = path.join(outside, 'kept.yaml');
    await fs.symlink(target, inTree('leak.yaml'));

    const read = await diffOf('leak.yaml');
    expect(read).toMatchObject({ ok: true, diff: { oldContent: null, newContent: target } });
    expect(JSON.stringify(read)).not.toContain('5f2c9a1e');
  });

  it('reads a committed file beneath a link as git does — gone — and nothing through the link', {
    timeout: 30_000,
  }, async () => {
    await write('docs/kept.yaml', 'committed\n');
    await harness.git('add', 'docs/kept.yaml');
    await harness.git('commit', '-m', 'seed');
    await fs.rm(inTree('docs'), { recursive: true });
    await fs.symlink(outside, inTree('docs'));

    expect(await diffOf('docs/kept.yaml')).toMatchObject({
      ok: true,
      diff: { oldContent: 'committed\n', newContent: null, newSize: null },
    });
  });

  it('knows no path beneath a link that no commit holds', { timeout: 30_000 }, async () => {
    await fs.symlink(outside, inTree('vendor'));
    expect(await diffOf('vendor/kept.yaml')).toEqual({ ok: false, reason: 'unknown-path' });
  });
});

describe('Jump to Source', () => {
  it('names the entity of a manifest that is a file of the tree', { timeout: 30_000 }, async () => {
    await write('environments/dev.yaml', ENVIRONMENT);
    expect(await entityAt('environments/dev.yaml')).toEqual({
      ok: true,
      entity: { kind: 'environment', tree: null, uid: 'env00001', name: 'dev' },
    });
  });

  it('names none for a manifest that is a link', { timeout: 30_000 }, async () => {
    await fs.mkdir(inTree('environments'), { recursive: true });
    await fs.symlink(path.join(outside, 'dev.yaml'), inTree('environments/dev.yaml'));
    expect(await entityAt('environments/dev.yaml')).toEqual({ ok: false, reason: 'not-an-entity' });
  });

  it('names none for a manifest that lies through a link', { timeout: 30_000 }, async () => {
    await fs.rm(inTree('environments'), { recursive: true, force: true });
    await fs.symlink(outside, inTree('environments'));
    expect(await entityAt('environments/dev.yaml')).toEqual({ ok: false, reason: 'not-an-entity' });
  });
});
