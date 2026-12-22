/**
 * role-link — the one line of the pane's "Anyone with the link" column.
 * The column is no role's: its line is the public link's own rule, a
 * visitor reads the copy an owner published. Where the server that
 * speaks for the shown workspace said it serves no published copy, the
 * line says its public links are off instead. A server that said
 * nothing reads as the rule alone, as it did before any server said it.
 */

import type { MessageKey } from '@openheaders/i18n';

export function linkLineKey(servesPublicCopies: boolean | null): MessageKey {
  return servesPublicCopies === false
    ? 'workbench.settings.rolesPane.publicLinksOff'
    : 'workbench.settings.rolesPane.readsPublishedCopy';
}
