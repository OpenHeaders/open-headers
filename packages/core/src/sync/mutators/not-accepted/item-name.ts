/**
 * An item's name as its data holds it.
 *
 * Every kind with a life of its own keeps its name in a `name` field,
 * and so does a workspace's slot in the workspace list. A record that is
 * a workspace's one of its kind holds none: its entry goes without, and
 * a list says the kind instead.
 */
export function nameInItemData(data: unknown): string | undefined {
  if (data === null || typeof data !== 'object' || !('name' in data)) return undefined;
  return typeof data.name === 'string' && data.name !== '' ? data.name : undefined;
}
