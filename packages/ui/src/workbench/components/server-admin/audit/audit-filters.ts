/**
 * What the heads of the audit log narrow it by. The server does the
 * narrowing, so a head's funnel offers one value at a time and no count
 * beside it: the log is read again for each pick. A value leads with the
 * mark its column draws it with (`filter-marks`).
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { dotMark, personMark, workspaceMark } from '../filter-marks';
import type { ColumnFilter, FilterValue } from '../list-filter';
import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';
import { isDeactivated, isServiceAccount } from '../users/user-facts';
import type { AuditOutcome } from './audit-line';
import type { AuditFilters } from './audit-query';
import { AUDIT_SPANS } from './audit-spans';
import { CAPABILITY_NAMES, OUTCOME_TONE, OUTCOME_WORDS } from './audit-words';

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
    when: served(
      filters.sinceMs === undefined ? undefined : String(filters.sinceMs),
      AUDIT_SPANS.map(({ ms, label }) => ({ value: String(ms), label: t(label) })),
      (value) => narrow({ sinceMs: AUDIT_SPANS.find(({ ms }) => String(ms) === value)?.ms }),
    ),
    outcome: served(
      filters.outcome,
      OUTCOMES.map((outcome) => ({
        value: outcome,
        label: t(OUTCOME_WORDS[outcome]),
        mark: dotMark(OUTCOME_TONE[outcome]),
      })),
      (value) => narrow({ outcome: OUTCOMES.find((outcome) => outcome === value) }),
    ),
    event: served(
      filters.capability,
      CAPABILITY_NAMES.map(({ capability, name }) => ({ value: capability, label: t(name) })),
      (capability) => narrow({ capability }),
    ),
    user: served(
      filters.userId,
      users.map((user) => ({
        value: user.userId,
        label: user.displayName,
        mark: personMark({
          userId: user.userId,
          name: user.displayName,
          service: isServiceAccount(user),
          deactivated: isDeactivated(user),
        }),
      })),
      (userId) => narrow({ userId }),
    ),
    workspace: served(
      filters.workspaceId,
      workspaces.map((workspace) => ({ value: workspace.id, label: workspace.name, mark: workspaceMark(workspace) })),
      (workspaceId) => narrow({ workspaceId }),
    ),
  };
}
