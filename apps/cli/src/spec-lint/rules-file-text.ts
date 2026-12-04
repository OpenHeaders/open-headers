/**
 * A rules file read from a disk — a stranger's text, read as the
 * workspace's folder reads its own files (the node host's
 * `workspace-tree/tree-file`). A read answers the text, that nothing
 * stands there, that a link does, or why the file was not read; it
 * never throws.
 *
 * Only a file is read, and none larger than a file of a workspace's
 * tree may be (`TREE_FILE_MAX_BYTES`, measured on the open file, so the
 * file measured is the file read). What the text says is the rules'
 * room's to read: one longer than a rules file may be is refused there,
 * with every other refusal.
 *
 * A file a person names is read as typed. The one found beside a
 * workspace is asked at its OWN name: a link standing there is not read
 * through — a folder that came from somewhere else would otherwise have
 * `oh` read whatever file its link names. POSIX opens a file by its own
 * name alone; Windows has no such open, and the name is asked first
 * there.
 */

import { constants } from 'node:fs';
import { type FileHandle, lstat, open } from 'node:fs/promises';
import { TREE_FILE_MAX_BYTES } from '@openheaders/core/workspace-tree/layout';

export type NamedRulesFileRead =
  | { kind: 'text'; text: string }
  | { kind: 'absent'; why: string }
  | { kind: 'unread'; why: string; code?: string };

export type FoundRulesFileRead = NamedRulesFileRead | { kind: 'link' };

export const RULES_FILE_IS_NO_FILE = 'not a file';

export function rulesFileTooLargeSentence(maxBytes: number): string {
  return `larger than ${maxBytes / (1024 * 1024)} MB`;
}

/** The system's codes for a path nothing stands at. */
const GONE: ReadonlySet<string> = new Set(['ENOENT', 'ENOTDIR']);

/** The system's code for a link met by an open that follows none. */
const LINK_AT_THE_NAME = 'ELOOP';

function failed(err: unknown): NamedRulesFileRead {
  const why = err instanceof Error ? err.message : String(err);
  const code = err instanceof Error && 'code' in err && typeof err.code === 'string' ? err.code : undefined;
  if (code !== undefined && GONE.has(code)) return { kind: 'absent', why };
  return { kind: 'unread', why, ...(code !== undefined ? { code } : {}) };
}

async function readOpened(handle: FileHandle, maxBytes: number): Promise<NamedRulesFileRead> {
  const stat = await handle.stat();
  if (!stat.isFile()) return { kind: 'unread', why: RULES_FILE_IS_NO_FILE };
  if (stat.size > maxBytes) return { kind: 'unread', why: rulesFileTooLargeSentence(maxBytes) };
  return { kind: 'text', text: await handle.readFile('utf8') };
}

async function readWith(file: string, flags: string | number, maxBytes: number): Promise<NamedRulesFileRead> {
  let handle: FileHandle;
  try {
    handle = await open(file, flags);
  } catch (err) {
    return failed(err);
  }
  try {
    return await readOpened(handle, maxBytes);
  } catch (err) {
    return failed(err);
  } finally {
    await handle.close();
  }
}

/** The rules file a person named, read as typed. */
export function readNamedRulesFile(file: string, maxBytes: number = TREE_FILE_MAX_BYTES): Promise<NamedRulesFileRead> {
  return readWith(file, 'r', maxBytes);
}

/** The rules file found beside a workspace, read at its own name. */
export function readFoundRulesFile(file: string, maxBytes: number = TREE_FILE_MAX_BYTES): Promise<FoundRulesFileRead> {
  return readRulesFileAtItsOwnName(file, constants.O_NOFOLLOW, maxBytes);
}

/**
 * {@link readFoundRulesFile} by the platform's way: `noFollow` is the
 * flag of an open that follows no link at the name — Windows has none,
 * and there the name is asked before the file is opened.
 */
export async function readRulesFileAtItsOwnName(
  file: string,
  noFollow: number | undefined,
  maxBytes: number,
): Promise<FoundRulesFileRead> {
  if (noFollow === undefined) {
    try {
      if ((await lstat(file)).isSymbolicLink()) return { kind: 'link' };
    } catch (err) {
      return failed(err);
    }
    return readWith(file, 'r', maxBytes);
  }
  const read = await readWith(file, constants.O_RDONLY | noFollow, maxBytes);
  return read.kind === 'unread' && read.code === LINK_AT_THE_NAME ? { kind: 'link' } : read;
}
