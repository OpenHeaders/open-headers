/**
 * The working side of a diff — one path of the bound folder as a commit
 * of the working tree would record it, and nothing else of the disk.
 *
 * The path comes from a caller, and what is read goes back to them. So
 * it is held to what a commit can hold:
 *
 *   - no file no commit holds (core's `never-committed.ts`): a secret
 *     and the sidecar's files are no side of any diff;
 *   - the folder's boundary asks the path's text (`tree-boundary.ts`):
 *     git's directory is no file of the tree;
 *   - where a link or a file stands at a directory on the way, no file
 *     of the tree stands at the path — git reads it so too — and nothing
 *     is read through: the side is absent;
 *   - the file is asked at its OWN name. A link there is its own text,
 *     where it points, which is what a commit of it records; what it
 *     points at is not read. A file is measured and read on one open, so
 *     the file measured is the file read.
 *
 * A diff's read stands off the folder's chain and its boundary is its
 * own: as there, this is no guard against a pass racing the read.
 */

import { constants, promises as fs } from 'node:fs';
import { isNeverCommittedPath } from '@openheaders/core/workspace-tree';
import { failureCode, isGone } from './fs-failure';
import { TreeBoundary, treeRefusalReason } from './tree-boundary';

export type WorkingFile =
  | { kind: 'text'; size: number; text: string }
  /** Over the limit: measured, not read. */
  | { kind: 'too-large'; size: number }
  /** No file of the tree stands at the path. */
  | { kind: 'absent' }
  /** A path no commit can hold: nothing of the disk was asked. */
  | { kind: 'refused'; detail: string }
  /** What stands at the path would not be read. */
  | { kind: 'unread'; detail: string };

/** An open that follows no link at the name. Windows has no such open: the name is asked first, there as everywhere. */
const AT_ITS_OWN_NAME = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0);

/** What a commit of the working tree would record at `relative`; a file over `maxBytes` is not read. Never throws. */
export async function readWorkingFile(rootDir: string, relative: string, maxBytes: number): Promise<WorkingFile> {
  if (isNeverCommittedPath(relative)) return { kind: 'refused', detail: `no commit holds "${relative}"` };
  try {
    const placed = await new TreeBoundary(rootDir).locate(relative);
    if (!placed.ok) {
      if (placed.refusal.kind === 'way') return { kind: 'absent' };
      return { kind: 'refused', detail: treeRefusalReason(relative, placed.refusal) };
    }
    const { file } = placed.place;
    const stands = await fs.lstat(file);
    if (stands.isSymbolicLink()) {
      const text = await fs.readlink(file);
      return { kind: 'text', size: Buffer.byteLength(text, 'utf-8'), text };
    }
    if (!stands.isFile()) return { kind: 'absent' };
    const handle = await fs.open(file, AT_ITS_OWN_NAME);
    try {
      const opened = await handle.stat();
      if (!opened.isFile()) return { kind: 'absent' };
      if (opened.size > maxBytes) return { kind: 'too-large', size: opened.size };
      return { kind: 'text', size: opened.size, text: await handle.readFile('utf-8') };
    } finally {
      await handle.close();
    }
  } catch (err) {
    if (isGone(failureCode(err))) return { kind: 'absent' };
    return { kind: 'unread', detail: err instanceof Error ? err.message : String(err) };
  }
}
