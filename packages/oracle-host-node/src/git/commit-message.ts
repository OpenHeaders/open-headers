/**
 * Semantic commit messages from batch intents (the git-sync plan §23.4): the
 * runtime records `(kind, entityType, entityId)` for every envelope a
 * bound workspace applied since the last commit; this module folds
 * them into a one-line draft ("Add request, update 2 rules"). The
 * message is a suggestion — the commit dialog lets the user edit it
 * (§3.3), and hand-edits swept in from the tree carry no intents, so
 * the generic fallback stays honest. Writes the server did not accept
 * leave the workspace with no envelope (the Permissions plan, section
 * 5): the runtime records one mark for them, and the draft says so.
 */

/** A write the bound workspace applied since the last commit. */
export interface WriteIntent {
  kind: string;
  entityType: string;
  entityId: string;
}

/** Refused writes were taken back out of the bound workspace since the last commit. */
export interface UndoIntent {
  undone: true;
}

export type CommitIntent = WriteIntent | UndoIntent;

type Verb = 'add' | 'update' | 'delete';

const FALLBACK_MESSAGE = 'Update workspace';

const UNDO_PART = 'undo changes the server did not accept';

export function isUndoIntent(intent: CommitIntent): intent is UndoIntent {
  return 'undone' in intent;
}

function verbOf(kind: string): Verb {
  if (kind === 'create') return 'add';
  if (kind === 'delete') return 'delete';
  return 'update';
}

/** `grpc-request` → `gRPC request`, `websocket-request` → `WebSocket request`, else dashes → spaces. */
function humanize(entityType: string): string {
  if (entityType === 'grpc-request') return 'gRPC request';
  if (entityType === 'websocket-request') return 'WebSocket request';
  return entityType.replace(/-/g, ' ');
}

function pluralize(noun: string, count: number): string {
  return count === 1 ? noun : `${noun}s`;
}

/**
 * Fold intents into a draft message. Per entity, delete beats add
 * beats update (the strongest thing that happened to it names it);
 * verbs are emitted add → update → delete, families alphabetically,
 * an undo last and once.
 */
export function composeCommitMessage(intents: readonly CommitIntent[]): string {
  const strongest = new Map<string, { verb: Verb; entityType: string }>();
  const rank: Record<Verb, number> = { update: 0, add: 1, delete: 2 };
  let undone = false;
  for (const intent of intents) {
    if (isUndoIntent(intent)) {
      undone = true;
      continue;
    }
    const key = `${intent.entityType}\0${intent.entityId}`;
    const verb = verbOf(intent.kind);
    const existing = strongest.get(key);
    if (!existing || rank[verb] > rank[existing.verb]) {
      strongest.set(key, { verb, entityType: intent.entityType });
    }
  }
  if (strongest.size === 0 && !undone) return FALLBACK_MESSAGE;

  const counts = new Map<Verb, Map<string, number>>();
  for (const { verb, entityType } of strongest.values()) {
    const perFamily = counts.get(verb) ?? new Map<string, number>();
    perFamily.set(entityType, (perFamily.get(entityType) ?? 0) + 1);
    counts.set(verb, perFamily);
  }

  const parts: string[] = [];
  for (const verb of ['add', 'update', 'delete'] as const) {
    const perFamily = counts.get(verb);
    if (!perFamily) continue;
    for (const family of [...perFamily.keys()].sort()) {
      const count = perFamily.get(family) as number;
      const noun = pluralize(humanize(family), count);
      parts.push(count === 1 ? `${verb} ${noun}` : `${verb} ${count} ${noun}`);
    }
  }
  if (undone) parts.push(UNDO_PART);
  const line = parts.join(', ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}
