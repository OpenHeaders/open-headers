/**
 * The first list of acts as the Permissions plan rules it (section 2),
 * transcribed row by row: a thing, its verbs, and the lowest tier that
 * holds them. The suites hold the names and the table against it.
 */

export type Tier = 'viewer' | 'editor' | 'owner';

export const A_WORKSPACES_ACTS: ReadonlyArray<readonly [thing: string, verbs: string, heldFrom: Tier]> = [
  ['workspace', 'read', 'viewer'],
  ['workspace', 'update', 'editor'],
  ['workspace', 'delete visibility share', 'owner'],
  ['rule', 'create update delete pause', 'editor'],
  ['request', 'create update delete run', 'editor'],
  ['template', 'create update delete', 'editor'],
  ['environment', 'create update delete', 'editor'],
  ['workflow', 'create update delete run stop pause', 'editor'],
  ['mock', 'create update delete run calls', 'editor'],
  ['spec', 'create update delete', 'editor'],
  ['file', 'create update delete', 'editor'],
  ['script', 'create update delete', 'editor'],
  ['certificate', 'update', 'editor'],
  ['activity', 'read', 'viewer'],
  ['activity', 'mark revert', 'editor'],
  ['cookie', 'read', 'viewer'],
  ['cookie', 'clear', 'editor'],
  ['member', 'read', 'viewer'],
  ['member', 'manage', 'owner'],
  ['git', 'read', 'viewer'],
  ['git', 'commit sync', 'editor'],
  ['git', 'configure', 'owner'],
];

export const THE_SERVERS_ACTS: ReadonlyArray<readonly [thing: string, verbs: string]> = [
  ['user', 'read create update deactivate'],
  ['token', 'read create revoke'],
  ['audit', 'read'],
  ['license', 'read update'],
  ['cli', 'provision'],
  ['server', 'read update'],
  ['workspace', 'create administer'],
];

export function namesOf(rows: ReadonlyArray<readonly [thing: string, verbs: string, ...rest: unknown[]]>): string[] {
  return rows.flatMap(([thing, verbs]) => verbs.split(' ').map((verb) => `${thing}:${verb}`));
}

const RANK: Record<Tier, number> = { viewer: 0, editor: 1, owner: 2 };

/** The names a tier holds on day one: every row held from that tier or a lower one. */
export function heldBy(tier: Tier): string[] {
  return namesOf(A_WORKSPACES_ACTS.filter(([, , heldFrom]) => RANK[heldFrom] <= RANK[tier]));
}
