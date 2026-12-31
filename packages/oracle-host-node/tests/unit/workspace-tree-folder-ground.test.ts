/**
 * Where a workspace's folder may stand (`folder-ground.ts`), over a real
 * disk: the operator names any folder and it stays as named; anyone
 * else is held beneath the folder the host declares — judged as the
 * disk reaches it, so no link and no climb carries a bind out — and
 * binds none where the host declares no folder; and for every asker two
 * bound folders never hold one another, and none stands inside git's
 * directory or the sidecar.
 */

import { promises as fs } from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isTreeFolderUnder,
  judgeTreeFolder,
  type TreeFolderGround,
  treeFolderGroundOf,
} from '../../src/workspace-tree/folder-ground';

/** The temp folder as the disk reaches it — on macOS its own name is a link. */
let disk: string;
/** The folder the host declares, inside it. */
let root: string;
let under: TreeFolderGround;
const ANY: TreeFolderGround = { kind: 'any' };

beforeEach(async () => {
  disk = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'oh-folder-ground-')));
  root = path.join(disk, 'data', 'workspaces');
  await fs.mkdir(root, { recursive: true });
  under = { kind: 'under', root };
});

afterEach(async () => {
  await fs.rm(disk, { recursive: true, force: true });
});

const judge = (rootDir: string, ground: TreeFolderGround, boundFolders: string[] = []) =>
  judgeTreeFolder({ rootDir, ground, boundFolders });

const OUTSIDE = (): unknown => ({ ok: false, refusal: { why: 'outside-root', root } });

describe('treeFolderGroundOf — the ground of who asks', () => {
  it('the operator chooses any folder, whether the host declares one or not', () => {
    expect(treeFolderGroundOf({ operator: true }, undefined)).toEqual({ kind: 'any' });
    expect(treeFolderGroundOf({ operator: true }, '/srv/openheaders/workspaces')).toEqual({ kind: 'any' });
  });

  it('anyone else is held beneath the folder the host declares', () => {
    expect(treeFolderGroundOf({ operator: false }, '/srv/openheaders/workspaces')).toEqual({
      kind: 'under',
      root: '/srv/openheaders/workspaces',
    });
  });

  it('anyone else has no ground on a host that declares no folder', () => {
    expect(treeFolderGroundOf({ operator: false }, undefined)).toEqual({ kind: 'none' });
  });
});

describe('judgeTreeFolder — an asker with no ground', () => {
  it('is refused whatever the folder, one that stands and may be written included', async () => {
    expect(await judge(path.join(root, 'team'), { kind: 'none' })).toEqual({ ok: false, refusal: { why: 'no-root' } });
    expect(await judge(disk, { kind: 'none' })).toEqual({ ok: false, refusal: { why: 'no-root' } });
  });
});

describe('judgeTreeFolder — an asker held beneath the declared folder', () => {
  it('binds a folder that stands beneath it', async () => {
    await fs.mkdir(path.join(root, 'team'));
    expect(await judge(path.join(root, 'team'), under)).toEqual({ ok: true, folder: path.join(root, 'team') });
  });

  it('binds a folder that does not stand yet, any depth beneath it', async () => {
    expect(await judge(path.join(root, 'acme', 'payments'), under)).toEqual({
      ok: true,
      folder: path.join(root, 'acme', 'payments'),
    });
  });

  it('is refused the declared folder itself: it is the host’s, never a workspace’s', async () => {
    expect(await judge(root, under)).toEqual(OUTSIDE());
    expect(await judge(`${root}${path.sep}`, under)).toEqual(OUTSIDE());
  });

  it('is refused the folders above it, beside it, and the host’s own data', async () => {
    await fs.writeFile(path.join(disk, 'data', 'oracle.db'), 'the store');
    expect(await judge(path.join(disk, 'data'), under)).toEqual(OUTSIDE());
    expect(await judge(disk, under)).toEqual(OUTSIDE());
    expect(await judge(path.join(disk, 'data', 'blobs'), under)).toEqual(OUTSIDE());
    expect(await judge(os.homedir(), under)).toEqual(OUTSIDE());
  });

  it('is refused a folder whose name only begins as the declared folder’s does', async () => {
    expect(await judge(`${root}-other`, under)).toEqual(OUTSIDE());
  });

  it('is refused a path that climbs out of it', async () => {
    expect(await judge(path.join(root, '..', 'blobs'), under)).toEqual(OUTSIDE());
    expect(await judge(`${root}${path.sep}team${path.sep}..${path.sep}..${path.sep}..`, under)).toEqual(OUTSIDE());
  });

  it('is refused a link beneath it that leads out, and anything reached through that link', async () => {
    const elsewhere = path.join(disk, 'elsewhere');
    await fs.mkdir(elsewhere);
    await fs.symlink(elsewhere, path.join(root, 'leak'));
    expect(await judge(path.join(root, 'leak'), under)).toEqual(OUTSIDE());
    expect(await judge(path.join(root, 'leak', 'deeper', 'still'), under)).toEqual(OUTSIDE());
  });

  it('is refused a link beneath it that leads nowhere', async () => {
    await fs.symlink(path.join(disk, 'not-there'), path.join(root, 'dangling'));
    expect(await judge(path.join(root, 'dangling'), under)).toEqual(OUTSIDE());
    expect(await judge(path.join(root, 'dangling', 'deeper'), under)).toEqual(OUTSIDE());
  });

  it('binds a link beneath it that leads to a folder beneath it — at the folder, not the link', async () => {
    await fs.mkdir(path.join(root, 'team'));
    await fs.symlink(path.join(root, 'team'), path.join(root, 'alias'));
    expect(await judge(path.join(root, 'alias'), under)).toEqual({ ok: true, folder: path.join(root, 'team') });
  });

  it('hands back the folder it judged, never the text it was sent: a climb back out of a link is no way out', async () => {
    // To the disk, `<root>/leak/../made` is a folder beside where the link
    // leads; the text alone reads as `<root>/made`.
    const elsewhere = path.join(disk, 'elsewhere', 'inner');
    await fs.mkdir(elsewhere, { recursive: true });
    await fs.symlink(elsewhere, path.join(root, 'leak'));
    const sent = `${root}${path.sep}leak${path.sep}..${path.sep}made`;
    expect(await judge(sent, under)).toEqual({ ok: true, folder: path.join(root, 'made') });
  });

  it('reads the declared folder as the disk reaches it too', async () => {
    const named = path.join(disk, 'named-root');
    await fs.symlink(root, named);
    expect(await judge(path.join(root, 'team'), { kind: 'under', root: named })).toEqual({
      ok: true,
      folder: path.join(root, 'team'),
    });
  });

  it.each([
    ['git’s directory of another tree', ['v', '.git', 'hooks']],
    ['the sidecar of another tree', ['v', '.oh', 'inner']],
    ['git’s directory in another case', ['v', '.GIT']],
    ['git’s directory by its short name', ['v', 'GIT~1', 'hooks']],
    ['the sidecar with dots after it', ['v', '.oh..']],
  ])('is refused a folder inside %s', async (_name, names) => {
    expect(await judge(path.join(root, ...names), under)).toEqual({ ok: false, refusal: { why: 'reserved-name' } });
  });
});

describe('judgeTreeFolder — two bound folders never hold one another', () => {
  const OVERLAPS = { ok: false, refusal: { why: 'overlaps-binding' } };

  it.each([
    ['the operator', (): TreeFolderGround => ANY],
    ['an asker held beneath the declared folder', (): TreeFolderGround => under],
  ])('%s is refused a folder inside a bound one, a bound one itself, and a folder that holds one', async (_n, of) => {
    const bound = path.join(root, 'acme', 'payments');
    await fs.mkdir(bound, { recursive: true });
    expect(await judge(path.join(bound, 'inner'), of(), [bound])).toEqual(OVERLAPS);
    expect(await judge(bound, of(), [bound])).toEqual(OVERLAPS);
    expect(await judge(path.join(root, 'acme'), of(), [bound])).toEqual(OVERLAPS);
  });

  it('a folder beside a bound one is bound', async () => {
    const bound = path.join(root, 'acme', 'payments');
    await fs.mkdir(bound, { recursive: true });
    expect(await judge(path.join(root, 'acme', 'orders'), under, [bound])).toEqual({
      ok: true,
      folder: path.join(root, 'acme', 'orders'),
    });
    expect(await judge(path.join(root, 'acme', 'payments-2'), under, [bound])).toMatchObject({ ok: true });
  });

  it('a bound folder is known under another name of it: one kept as it was typed, through a link', async () => {
    const bound = path.join(root, 'team');
    await fs.mkdir(bound);
    const typed = path.join(disk, 'typed');
    await fs.symlink(bound, typed);
    expect(await judge(path.join(bound, 'inner'), under, [typed])).toEqual(OVERLAPS);
    expect(await judge(path.join(typed, 'inner'), ANY, [bound])).toEqual(OVERLAPS);
  });
});

describe('judgeTreeFolder — the operator', () => {
  it('binds any folder of the host, and it stays as they named it', async () => {
    const elsewhere = path.join(disk, 'elsewhere');
    await fs.mkdir(elsewhere);
    const link = path.join(disk, 'my-work');
    await fs.symlink(elsewhere, link);
    expect(await judge(link, ANY)).toEqual({ ok: true, folder: link });
    expect(await judge(path.join(disk, 'data'), ANY)).toEqual({ ok: true, folder: path.join(disk, 'data') });
    expect(await judge(path.join(disk, 'not', 'there', 'yet'), ANY)).toEqual({
      ok: true,
      folder: path.join(disk, 'not', 'there', 'yet'),
    });
  });

  it('is refused a folder inside git’s directory or the sidecar, anywhere on the path', async () => {
    const refused = { ok: false, refusal: { why: 'reserved-name' } };
    expect(await judge(path.join(disk, 'repo', '.git', 'hooks'), ANY)).toEqual(refused);
    expect(await judge(path.join(disk, 'tree', '.oh'), ANY)).toEqual(refused);
  });
});

describe('isTreeFolderUnder — a kept binding against the declared folder', () => {
  it('holds for a folder beneath it, by any name of either', async () => {
    await fs.mkdir(path.join(root, 'team'));
    const named = path.join(disk, 'named-root');
    await fs.symlink(root, named);
    expect(await isTreeFolderUnder(root, path.join(root, 'team'))).toBe(true);
    expect(await isTreeFolderUnder(named, path.join(root, 'team'))).toBe(true);
    expect(await isTreeFolderUnder(root, path.join(named, 'team'))).toBe(true);
  });

  it('does not hold for the folder itself, one outside it, or one that cannot be reached', async () => {
    await fs.symlink(path.join(disk, 'not-there'), path.join(root, 'dangling'));
    expect(await isTreeFolderUnder(root, root)).toBe(false);
    expect(await isTreeFolderUnder(root, path.join(disk, 'data'))).toBe(false);
    expect(await isTreeFolderUnder(root, path.join(root, 'dangling'))).toBe(false);
  });
});
