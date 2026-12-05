/**
 * What may be written to the workspace's files from a control that
 * lists them, for the person looking at it — one answer each of the two
 * writes that land at once, worked out once from the acts they hold and
 * handed to every such control on the page.
 *
 * Each answer is one press of the table: nothing here names an act.
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface FileOffers {
  /** "New file from local machine": a file added to the workspace's list. */
  readonly upload: boolean;
  /** The bin on a listed file: the file removed from the workspace. */
  readonly delete: boolean;
}

/** Both writes offered — what a control has on a surface that hands it no answers. */
export const EVERY_FILE_OFFER: FileOffers = { upload: true, delete: true };

export function fileOffersOf(held: HeldActs): FileOffers {
  return {
    upload: pressOffered(held, 'workspace-file.upload'),
    delete: pressOffered(held, 'workspace-file.delete'),
  };
}
