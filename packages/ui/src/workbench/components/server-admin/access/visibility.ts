/**
 * Who can see a workspace besides its members: the three choices, their
 * words, and how the stored word is read. A workspace that stores none
 * is private; a word this host does not know — a newer server's, or
 * "public" on a host with no public-link plane — is no choice here and
 * is said as it stands.
 */

import type { MessageKey } from '@openheaders/i18n';

export type Visibility = 'private' | 'internal' | 'public';

export const VISIBILITY_LABELS: Record<Visibility, MessageKey> = {
  private: 'workbench.workspace.members.visibilityPrivate',
  internal: 'workbench.workspace.members.visibilityInternal',
  public: 'workbench.workspace.members.visibilityPublic',
};

export const VISIBILITY_SAYS: Record<Visibility, MessageKey> = {
  private: 'workbench.workspace.members.visibilityPrivateHint',
  internal: 'workbench.workspace.members.visibilityInternalHint',
  public: 'workbench.workspace.members.visibilityPublicHint',
};

/** The choices this host offers: Public only where it has the public-link plane. */
export function visibilityChoices(hasPublicLinks: boolean): readonly Visibility[] {
  return hasPublicLinks ? ['private', 'internal', 'public'] : ['private', 'internal'];
}

export function knownVisibility(stored: string | undefined, hasPublicLinks: boolean): Visibility | null {
  if (stored === undefined) return 'private';
  return visibilityChoices(hasPublicLinks).find((choice) => choice === stored) ?? null;
}
