/**
 * What the suite of a built server's callers shares: a refusal's
 * sentences as a caller reads them and the tools not everyone is listed
 * (both written here whole, imported from nowhere — a change of wording
 * or of a tool's name must come here too), the seven who call — the
 * operator's seeded token and six people of the directory, each with a
 * token of their own — and what the operator leaves in the workspace for
 * them to ask about.
 */

import type { BuiltServer } from './start';
import type { ToolsDoor } from './tools-door';
import type { Wire } from './wire';

export const CALLERS = ['operator', 'owner', 'editor', 'viewer', 'serviceAccount', 'creator', 'administrator'] as const;

export type CallerName = (typeof CALLERS)[number];

/** A caller the directory holds: everyone but the operator, whose token is bound to nobody. */
export type PersonName = Exclude<CallerName, 'operator'>;

/** Each caller as a case's title says them. */
export const SAID: Record<CallerName, string> = {
  operator: 'the operator',
  owner: 'an owner',
  editor: 'an editor',
  viewer: 'a viewer',
  serviceAccount: 'a service account that edits',
  creator: 'a viewer who may make workspaces',
  administrator: 'a viewer who administers the server',
};

interface Person {
  displayName: string;
  role: 'owner' | 'editor' | 'viewer';
  /** A service account: no email and no password. */
  service?: true;
  mayMakeWorkspaces?: true;
  administers?: true;
}

const PEOPLE: Record<PersonName, Person> = {
  owner: { displayName: 'John Doe', role: 'owner' },
  editor: { displayName: 'Jane Doe', role: 'editor' },
  viewer: { displayName: 'Jim Doe', role: 'viewer' },
  serviceAccount: { displayName: 'CI runner', role: 'editor', service: true },
  creator: { displayName: 'Jack Doe', role: 'viewer', mayMakeWorkspaces: true },
  administrator: { displayName: 'Joan Doe', role: 'viewer', administers: true },
};

export const PEOPLE_NAMES: readonly PersonName[] = [
  'owner',
  'editor',
  'viewer',
  'serviceAccount',
  'creator',
  'administrator',
];

const WRITERS: readonly CallerName[] = ['operator', 'owner', 'editor', 'serviceAccount'];

/** Whether a server lets `caller` write in the workspace: its operator, and a member whose role writes. */
export const writes = (caller: CallerName): boolean => WRITERS.includes(caller);

/** The switches of a host are its own person's; said of a workspace where the ask named one. */
export const notTheHostsOwnPerson = (workspaceId?: string) =>
  `permission denied: daemon.operator${workspaceId === undefined ? '' : ` on ${workspaceId}`} (not-daemon-operator)`;

export const holdsNoWrite = (workspaceId: string) =>
  `permission denied: workspace.write on ${workspaceId} (insufficient-workspace-role)`;

export const MAY_MAKE_NO_WORKSPACE = 'permission denied: workspace.create (workspace-create-not-granted)';

/** A refusal as `oh` prints it: the server's sentence behind its own name. */
export const ohSays = (sentence: string) => `oh: ${sentence}`;

/** The two families of tools the seed leaves off: with every family on, a list is short by who calls alone. */
export const EVERY_FAMILY_ON = { 'mcp.allowObserve': true, 'mcp.allowSecrets': true };

/** The host's own person's alone: its active workspace, its active environment, its vault. */
const THE_HOSTS_OWN_PERSONS = ['workspaces_switch', 'environments_switch', 'variables_reveal_secret'];

/** The server's own act, held through the directory and never through a workspace's role. */
const MAKES_A_WORKSPACE = 'workspaces_create';

/** The host's traffic, read by who administers it. */
const readsTheTraffic = (name: string): boolean => name.startsWith('traffic_');

/** Tools the operator must be listed for the lists of the others to say anything. */
export const NOT_EVERYONES = [...THE_HOSTS_OWN_PERSONS, MAKES_A_WORKSPACE, 'traffic_list'];

/** Of every tool the server lists its operator, the ones `caller` is listed. */
export function listedTo(caller: CallerName, everyTool: readonly string[]): string[] {
  if (caller === 'operator') return [...everyTool];
  const notTheHosts = everyTool.filter((name) => !THE_HOSTS_OWN_PERSONS.includes(name));
  if (caller === 'administrator') return notTheHosts.filter((name) => name !== MAKES_A_WORKSPACE);
  const aMembers = notTheHosts.filter((name) => !readsTheTraffic(name));
  return caller === 'creator' ? aMembers : aMembers.filter((name) => name !== MAKES_A_WORKSPACE);
}

export const ENVIRONMENT = 'Staging';
export const REQUEST = 'Ping';
export const WORKFLOW = 'Ping flow';

/** Where the request, and the workflow's one step, send. */
export const PING_PATH = '/ping';

export interface Caller {
  token: string;
  door: ToolsDoor;
}

/** A caller the directory holds: their token is bound to them. */
export interface Member extends Caller {
  userId: string;
}

export interface Stand {
  /** The server's one workspace at its start, its active one: every caller is asked on it. */
  workspaceId: string;
  workflowUid: string;
  ruleUid: string;
  callers: { operator: Caller } & Record<PersonName, Member>;
}

/** One call on the operator's wire that must not be refused; its answer. */
async function admin<Answer extends { ok?: boolean }>(
  wire: Wire,
  frame: { type: string } & Record<string, unknown>,
): Promise<Answer> {
  const answer = await wire.call<Answer>(frame);
  if (answer.ok === false) throw new Error(`${frame.type} was refused: ${JSON.stringify(answer)}`);
  return answer;
}

async function make(wire: Wire, server: BuiltServer, workspaceId: string, person: Person): Promise<Member> {
  const { userId } = await admin<{ ok: boolean; userId: string }>(wire, {
    type: 'oh.daemon.users.create',
    displayName: person.displayName,
    ...(person.service === true
      ? { kind: 'service' }
      : {
          email: `${person.displayName.toLowerCase().replace(' ', '.')}@openheaders.io`,
          password: 'correct horse battery staple 42',
        }),
    grants: [{ workspaceId, role: person.role }],
  });
  if (person.mayMakeWorkspaces === true) {
    await admin(wire, { type: 'oh.daemon.users.setCreateWorkspaces', userId, allowed: true });
  }
  if (person.administers === true) {
    await admin(wire, { type: 'oh.daemon.users.setDaemonAdmin', userId, allowed: true });
  }
  const { secret } = await admin<{ ok: boolean; secret: string }>(wire, {
    type: 'oh.daemon.tokens.mint',
    label: `${person.displayName}'s agent`,
    userId,
  });
  return { token: secret, userId, door: server.door(secret) };
}

/**
 * The workspace as every caller is asked of it: an environment to switch
 * to, a request and a published workflow of one step that send to
 * `outside`, a rule to pause — the operator's — and the six people, each
 * holding their role on it and a token bound to them.
 */
export async function standCallers(server: BuiltServer, outside: string): Promise<Stand> {
  const listed = await server.callTool<{ workspaces: Array<{ id: string }> }>('workspaces_list', {});
  const workspaceId = listed.workspaces[0]?.id;
  if (workspaceId === undefined) throw new Error('the server started with no workspace');

  await server.callTool('environments_create', { name: ENVIRONMENT });
  const saved = await server.callTool<{ request: { uid: string } }>('requests_save', {
    request: { name: REQUEST, method: 'GET', url: `${outside}${PING_PATH}` },
  });
  const flow = await server.callTool<{ workflow: { uid: string } }>('workflows_save', {
    workflow: {
      name: WORKFLOW,
      published: true,
      steps: [
        {
          id: 'ping',
          requestUid: saved.request.uid,
          captures: [{ name: 'status', extractor: { kind: 'status-code' } }],
        },
      ],
    },
  });
  const made = await server.callTool<{ rule: { uid: string } }>('rules_create', {
    rule: {
      name: 'A header',
      type: 'header',
      enabled: true,
      conditions: [{ type: 'url-filter', values: ['https://api.openheaders.io/*'] }],
      action: {
        requestHeaders: [{ operation: 'override', headerName: 'X-Caller', value: 'on' }],
        responseHeaders: [],
      },
    },
  });

  const wire = await server.openWire();
  try {
    const callers: Stand['callers'] = {
      operator: { token: server.token, door: server.door(server.token) },
      owner: await make(wire, server, workspaceId, PEOPLE.owner),
      editor: await make(wire, server, workspaceId, PEOPLE.editor),
      viewer: await make(wire, server, workspaceId, PEOPLE.viewer),
      serviceAccount: await make(wire, server, workspaceId, PEOPLE.serviceAccount),
      creator: await make(wire, server, workspaceId, PEOPLE.creator),
      administrator: await make(wire, server, workspaceId, PEOPLE.administrator),
    };
    return { workspaceId, workflowUid: flow.workflow.uid, ruleUid: made.rule.uid, callers };
  } finally {
    wire.close();
  }
}

/** The operator puts back what a caller's allowed asks moved: the next is asked of the same workspace. */
export async function putBack(server: BuiltServer, stand: Stand): Promise<void> {
  await server.callTool('environments_switch', { environmentId: null });
  await server.callTool('rules_toggle', { uid: stand.ruleUid, enabled: true });
}

/** The server's workspaces as its operator is listed them, and which is its active one. */
export async function workspacesOf(server: BuiltServer): Promise<{ active: string; count: number }> {
  const listed = await server.callTool<{ activeWorkspaceId: string; workspaces: unknown[] }>('workspaces_list', {});
  return { active: listed.activeWorkspaceId, count: listed.workspaces.length };
}

/** The role the directory's own list says `userId` holds on a workspace, or `null`. */
export async function roleOn(server: BuiltServer, userId: string, workspaceId: string): Promise<string | null> {
  const wire = await server.openWire();
  try {
    const { users } = await wire.call<{
      users: Array<{ userId: string; grants: Array<{ workspaceId: string; role: string }> }>;
    }>({ type: 'oh.daemon.users.list' });
    const grants = users.find((user) => user.userId === userId)?.grants ?? [];
    return grants.find((grant) => grant.workspaceId === workspaceId)?.role ?? null;
  } finally {
    wire.close();
  }
}

/** A row of the audit as a leg says it: what was asked, and the act where the row names one. */
const kindOf = (row: { capability: string; act?: string }): string =>
  row.act === undefined ? row.capability : `${row.capability} as ${row.act}`;

interface AuditPage {
  entries: Array<{ capability: string; act?: string }>;
  nextCursor: Record<string, unknown> | null;
}

/** The kinds of row the audit kept of a person's asks that ended in this verdict, each once, in order. */
export async function auditedKinds(server: BuiltServer, userId: string, allow: boolean): Promise<string[]> {
  const wire = await server.openWire();
  try {
    const kinds = new Set<string>();
    let after: Record<string, unknown> | null = null;
    do {
      const page: AuditPage = await wire.call<AuditPage>({
        type: 'oh.daemon.audit.query',
        actorUserId: userId,
        allow,
        order: 'asc',
        limit: 500,
        ...(after === null ? {} : { after }),
      });
      for (const row of page.entries) kinds.add(kindOf(row));
      after = page.nextCursor;
    } while (after !== null);
    return [...kinds].sort();
  } finally {
    wire.close();
  }
}

/** The five writes every caller is put through `oh`, each as the audit names its act. */
export const THE_FIVE_WRITES = [
  'workspace.write as environment:update',
  'workspace.write as request:run',
  'workspace.write as rule:pause',
  'workspace.write as workflow:run',
  'workspace.write as workflow:stop',
];

/**
 * The kinds of row the audit keeps of what `person` was refused over the
 * suite: the switch, for everyone; a workspace's making, for who may not
 * make one; the five writes, for who holds none.
 */
export function refusedKinds(person: PersonName): string[] {
  return [
    'daemon.operator',
    ...(person === 'creator' ? [] : ['workspace.create as workspace:create']),
    ...(writes(person) ? [] : THE_FIVE_WRITES),
  ].sort();
}
