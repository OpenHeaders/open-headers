/**
 * What the heads of the audit log narrow it by. The server does the
 * narrowing, so a head's funnel offers one value at a time and no count
 * beside it: the log is read again for each pick.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { ColumnFilter, FilterValue } from '../list-filter';
import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';
import type { AuditOutcome } from './audit-line';
import type { AuditFilters } from './audit-query';
import { CAPABILITY_NAMES, OUTCOME_WORDS } from './audit-words';

const OUTCOMES: readonly AuditOutcome[] = ['allow', 'deny'];

function served(
  picked: string | undefined,
  values: readonly FilterValue[],
  onPick: (value: string | undefined) => void,
): ColumnFilter {
  return {
    picked: picked === undefined ? [] : [picked],
    single: true,
    offered: () => values,
    onPick: ([value]) => onPick(value),
  };
}

/** Column key → its filter, over what the log is narrowed by now. */
export function auditHeadFilters(
  filters: AuditFilters,
  narrow: (part: Partial<AuditFilters>) => void,
  users: readonly DirectoryUser[],
  workspaces: readonly ServerWorkspace[],
  t: Translate,
): Readonly<Record<string, ColumnFilter>> {
  return {
    outcome: served(
      filters.outcome,
      OUTCOMES.map((outcome) => ({ value: outcome, label: t(OUTCOME_WORDS[outcome]) })),
      (value) => narrow({ outcome: OUTCOMES.find((outcome) => outcome === value) }),
    ),
    event: served(
      filters.capability,
      CAPABILITY_NAMES.map(({ capability, name }) => ({ value: capability, label: t(name) })),
      (capability) => narrow({ capability }),
    ),
    user: served(
      filters.userId,
      users.map((user) => ({ value: user.userId, label: user.displayName })),
      (userId) => narrow({ userId }),
    ),
    workspace: served(
      filters.workspaceId,
      workspaces.map((workspace) => ({ value: workspace.id, label: workspace.name })),
      (workspaceId) => narrow({ workspaceId }),
    ),
  };
}
