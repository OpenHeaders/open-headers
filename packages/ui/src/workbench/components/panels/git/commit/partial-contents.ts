/**
 * partial-contents — the texts a commit records for the files it takes
 * in part: each such file's pair is read again at the commit, its
 * changes are found again by their keys, and the text is the old one
 * with the taken changes applied (`partialText`). A file whose pair
 * cannot be read as text stops the commit — without its text the commit
 * would record the whole file.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { computeChanges, splitLines } from '@openheaders/ui/shared/band-diff/model/changes';
import { changeKey, partialText } from '@openheaders/ui/shared/band-diff/model/partial-text';
import type { PartialFile } from './commit-model';

/** The changes of a pair, read with nothing ignored, each with the key it goes by. */
export function keyedChanges(oldText: string, newText: string) {
  const newLines = splitLines(newText);
  const changes = computeChanges(splitLines(oldText), newLines, 'none');
  return { changes, keys: changes.map((change) => changeKey(change, newLines)) };
}

/** The text a commit records for a file taken in `part`; null where the part is every change the file has now. */
export function partialFileText(oldText: string, newText: string, part: PartialFile): string | null {
  const { changes, keys } = keyedChanges(oldText, newText);
  const taken = keys.map((key) => part.taken.has(key));
  return taken.every(Boolean) ? null : partialText(oldText, newText, changes, (index) => taken[index]);
}

export type PartialContents =
  | { ok: true; contents: Array<{ path: string; text: string }> }
  /** The file whose pair could not be read as text. */
  | { ok: false; path: string };

export async function readPartialContents(
  workspaceId: string,
  partial: ReadonlyMap<string, PartialFile> | undefined,
  paths: readonly string[],
): Promise<PartialContents> {
  const contents: Array<{ path: string; text: string }> = [];
  for (const filePath of paths) {
    const part = partial?.get(filePath);
    if (part === undefined) continue;
    const read = await hostBridge.call('oh.workspaceTree.workingFileDiff', { workspaceId, path: filePath });
    if (!read.ok || read.diff.binary || read.diff.tooLarge) return { ok: false, path: filePath };
    const { oldContent, newContent } = read.diff;
    if (oldContent === null || newContent === null) return { ok: false, path: filePath };
    const text = partialFileText(oldContent, newContent, part);
    if (text !== null) contents.push({ path: filePath, text });
  }
  return { ok: true, contents };
}
