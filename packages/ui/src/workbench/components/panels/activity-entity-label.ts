/**
 * What an Activity row calls an item it holds no name for.
 *
 * A workspace's one of its kind uses a stable id (`vault`, `oauth`):
 * the kind alone reads naturally there. An item with a life of its own
 * (a rule, a request, a template) reads as its kind and the start of
 * its id.
 */
export function entityLabel(entityType: string, entityId: string): string {
  if (entityId === entityType || entityId === 'workspace') return entityType;
  const tail = entityId.length > 10 ? `${entityId.slice(0, 8)}…` : entityId;
  return `${entityType} · ${tail}`;
}
