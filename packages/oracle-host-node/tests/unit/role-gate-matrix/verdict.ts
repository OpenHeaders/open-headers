import type { ResolvedAuditEntry } from '@openheaders/core/identity';

export type Verdict = 'allow' | 'deny';

/**
 * The verdict a gate recorded: every audit row it wrote for the person
 * must allow. A gate that wrote none did not judge — a broken row of the
 * matrix, never a silent allow.
 */
export function verdictOf(rows: readonly ResolvedAuditEntry[]): Verdict {
  if (rows.length === 0) throw new Error('the gate wrote no audit row for this person');
  return rows.every((row) => row.decision.allow) ? 'allow' : 'deny';
}

export function verdictWhen(allowed: boolean): Verdict {
  return allowed ? 'allow' : 'deny';
}
