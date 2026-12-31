/**
 * The working side of a diff, on a real folder with real links: a path
 * a caller names is read only as a commit of it would record it. A file
 * reads as its text; git's directory, the sidecar and a secret are
 * refused with the disk not asked; a link at the file's own name is the
 * link's own text and what it points at is not read; a path through a
 * link or a file is no file of the tree. A link is a symbolic link here.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readWorkingFile } from '../../src/git/working-file';

const LIMIT = 1024;
const OUTSIDE_TEXT = 'token: 5f2c9a1e-john-doe\n';

let scratch: string;
let rootDir: string;
let outside: string;

const inTree = (relative: string): string => path.join(rootDir, ...relative.split('/'));

async function write(relative: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(inTree(relative)), { recursive: true });
  await fs.writeFile(inTree(relative), content, 'utf-8');
}

beforeEach(async () => {
  scratch = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-working-file-')));
  rootDir = path.join(scratch, 'bound');
  outside = path.join(scratch, 'outside');
  await fs.mkdir(rootDir);
  await fs.mkdir(outside);
  await fs.writeFile(path.join(outside, 'kept.yaml'), OUTSIDE_TEXT, 'utf-8');
});

afterEach(async () => {
  await fs.rm(scratch, { recursive: true, force: true });
});

describe('a file of the tree', () => {
  it('reads as its text, with its size in bytes', async () => {
    await write('requests/orders/request.yaml', 'name: Töst\n');
    expect(await readWorkingFile(rootDir, 'requests/orders/request.yaml', LIMIT)).toEqual({
      kind: 'text',
      size: 12,
      text: 'name: Töst\n',
    });
  });

  it('over the limit is measured and not read', async () => {
    await write('big.yaml', 'x'.repeat(LIMIT + 1));
    expect(await readWorkingFile(rootDir, 'big.yaml', LIMIT)).toEqual({ kind: 'too-large', size: LIMIT + 1 });
  });

  it('is absent where nothing stands, where its directory is not there, and where a directory stands', async () => {
    await fs.mkdir(inTree('rules'));
    expect(await readWorkingFile(rootDir, 'gone.yaml', LIMIT)).toEqual({ kind: 'absent' });
    expect(await readWorkingFile(rootDir, 'no-such/gone.yaml', LIMIT)).toEqual({ kind: 'absent' });
    expect(await readWorkingFile(rootDir, 'rules', LIMIT)).toEqual({ kind: 'absent' });
  });
});

describe('a path no commit can hold', () => {
  it.each([
    ['.git/config', 'git’s directory'],
    ['.GIT/config', 'git’s directory in another case'],
    ['requests/.git/config', 'a git directory deeper in the folder'],
    ['.oh/lock', 'the sidecar'],
    ['workspace-vars.secret.yaml', 'the vault'],
    ['environments/dev-env00001.secret.yaml', 'an environment’s secret file'],
    ['environments/DEV.SECRET.YAML', 'a secret file in another case'],
  ])('%s (%s) is refused though a file stands there', async (relative) => {
    await write(relative, OUTSIDE_TEXT);
    const read = await readWorkingFile(rootDir, relative, LIMIT);
    expect(read).toEqual({ kind: 'refused', detail: expect.any(String) });
  });

  it('a name with a backslash is refused', async () => {
    expect(await readWorkingFile(rootDir, 'requests\\..\\..\\outside\\kept.yaml', LIMIT)).toMatchObject({
      kind: 'refused',
    });
  });
});

describe('a link', () => {
  it('at the file’s own name is the link’s own text: what it points at is not read', async () => {
    const target = path.join(outside, 'kept.yaml');
    await fs.symlink(target, inTree('leak.yaml'));
    expect(await readWorkingFile(rootDir, 'leak.yaml', LIMIT)).toEqual({
      kind: 'text',
      size: Buffer.byteLength(target, 'utf-8'),
      text: target,
    });
  });

  it('to a directory, at the name, is the link’s own text too', async () => {
    await fs.symlink(outside, inTree('vendor'));
    expect(await readWorkingFile(rootDir, 'vendor', LIMIT)).toMatchObject({ kind: 'text', text: outside });
  });

  it('at a directory on the way leaves no file of the tree at the path: nothing is read through it', async () => {
    await fs.symlink(outside, inTree('requests'));
    expect(await readWorkingFile(rootDir, 'requests/kept.yaml', LIMIT)).toEqual({ kind: 'absent' });
  });

  it('deeper on the way does the same', async () => {
    await fs.mkdir(inTree('requests'));
    await fs.symlink(outside, inTree('requests/orders'));
    expect(await readWorkingFile(rootDir, 'requests/orders/kept.yaml', LIMIT)).toEqual({ kind: 'absent' });
  });
});

describe('a file standing at a directory on the way', () => {
  it('leaves no file of the tree at the path', async () => {
    await write('requests', 'not a directory\n');
    expect(await readWorkingFile(rootDir, 'requests/orders/request.yaml', LIMIT)).toEqual({ kind: 'absent' });
  });
});
