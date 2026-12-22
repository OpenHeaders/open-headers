/**
 * What a row of the Workspace Manager carries, and what Administration's
 * Members and Access pages carry, for the person looking. A row is
 * worked out from the acts they hold on the row's OWN workspace, never
 * on the one the tab is in; the two pages from the acts they hold on
 * the workspace shown.
 *
 * A row's answers are each one press of the table. Two of the pages'
 * are not: a member's grant and the public link are the server's own
 * calls, sent as no batch, so they are asked by the act the server
 * judges them by.
 *
 * What writes nothing of the workspace — Switch, Leave — is not asked
 * about: it stays for everyone. A new workspace is the server's to
 * grant, a place at a time (`useNewWorkspacePlaces`).
 */

import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { pressOffered } from '@openheaders/ui/shared/permissions/press-acts';

export interface WorkspaceRowOffers {
  /** The grip that starts a drag. */
  readonly move: boolean;
  /** The row's colour and icon, picked in place. */
  readonly colorAndIcon: boolean;
  readonly edit: boolean;
  readonly remove: boolean;
}

export function workspaceRowOffers(held: HeldActs): WorkspaceRowOffers {
  return {
    move: pressOffered(held, 'workspace.move'),
    colorAndIcon: pressOffered(held, 'workspace.color-and-icon'),
    edit: pressOffered(held, 'workspace.edit'),
    remove: pressOffered(held, 'workspace.delete'),
  };
}

export interface WorkspaceMembersOffers {
  /** The switch between who can see the workspace. */
  readonly visibility: boolean;
  /** The public link's section. */
  readonly publicLink: boolean;
  /** A member's role, a member's removal, and the strip that adds one. */
  readonly members: boolean;
}

export function workspaceMembersOffers(held: HeldActs): WorkspaceMembersOffers {
  return {
    visibility: pressOffered(held, 'workspace.visibility'),
    publicLink: held.holds('workspace:share'),
    members: held.holds('member:manage'),
  };
}
