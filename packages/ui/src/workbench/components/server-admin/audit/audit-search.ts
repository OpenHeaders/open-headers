/**
 * What the Audit page's search asks of the server. A line of the log
 * holds IDs and codes, and the page draws names for them. So the text
 * typed is turned here into every value whose name it stands in — a
 * user's name or email, a workspace's name, what an event is called, the
 * word for an outcome or a reason, each in the person's language — and
 * the server keeps the lines that hold one of them, beside the lines
 * whose own IDs and codes hold the text. The whole text is one thing
 * sought, case ignored, as the other lists' searches take it.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';
import type { AuditOutcome, AuditSearch } from './audit-line';
import { actNames, CAPABILITY_NAMES, OUTCOME_WORDS, reasonNames } from './audit-words';

/** The names the page has for what a line holds, as they stand now. */
export interface AuditNames {
  readonly users: readonly DirectoryUser[];
  readonly workspaces: readonly ServerWorkspace[];
  readonly t: Translate;
}

const OUTCOMES: readonly AuditOutcome[] = ['allow', 'deny'];

export function auditSearchOf(text: string, { users, workspaces, t }: AuditNames): AuditSearch {
  const sought = text.toLocaleLowerCase();
  const holds = (name: string | null): boolean => name !== null && name.toLocaleLowerCase().includes(sought);
  const actorUserIds = users.filter((user) => holds(user.displayName) || holds(user.email)).map((user) => user.userId);
  const workspaceIds = workspaces.filter((workspace) => holds(workspace.name)).map((workspace) => workspace.id);
  const capabilities = CAPABILITY_NAMES.filter(({ name }) => holds(t(name))).map(({ capability }) => capability);
  const acts = actNames(t)
    .filter(({ name }) => holds(name))
    .map(({ act }) => act);
  const reasons = reasonNames(t)
    .filter(({ words }) => holds(words))
    .map(({ reason }) => reason);
  const allows = OUTCOMES.filter((outcome) => holds(t(OUTCOME_WORDS[outcome]))).map((outcome) => outcome === 'allow');
  return {
    text,
    ...(actorUserIds.length > 0 ? { actorUserIds } : {}),
    ...(workspaceIds.length > 0 ? { workspaceIds } : {}),
    ...(capabilities.length > 0 ? { capabilities } : {}),
    ...(acts.length > 0 ? { acts } : {}),
    ...(reasons.length > 0 ? { reasons } : {}),
    ...(allows.length > 0 ? { allows } : {}),
  };
}
