/**
 * The presses on a workspace's files: an upload's row in the catalog, a
 * file's new name and its removal. The control asks its host, which
 * keeps the bytes and then sends the catalog's batch; the page's write
 * client builds that batch by the same builder, and is what is pressed
 * here.
 */

import type { FileRefSlot } from '@openheaders/core/sync';
import { applyFileAdd, applyFileRemove, applyFileRename } from '@openheaders/ui/shared/sync/files-write-client';
import { landed, type ProofSlice } from './proof';

const NOTES: FileRefSlot = {
  fileId: 'file:00000000-0000-4000-8000-000000000001',
  hash: `sha256:${'ab'.repeat(32)}`,
  filename: 'notes.txt',
  mimeType: 'text/plain',
  size: 5,
};

export const FILE_PROOFS = {
  'workspace-file.upload': async (page) => () => applyFileAdd({ ref: NOTES }, page.writeOptions()),
  'workspace-file.rename': async (page) => {
    landed(await applyFileAdd({ ref: NOTES }, page.writeOptions()));
    return () => applyFileRename({ ref: { ...NOTES, filename: 'team-notes.txt' } }, page.writeOptions());
  },
  'workspace-file.delete': async (page) => {
    landed(await applyFileAdd({ ref: NOTES }, page.writeOptions()));
    return () => applyFileRemove({ fileId: NOTES.fileId }, page.writeOptions());
  },
} satisfies ProofSlice;
