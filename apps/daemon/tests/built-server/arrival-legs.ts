/**
 * What the suite of trust at arrival over a built server shares: the
 * hold's sentence as a person reads it and the key a device keeps its
 * record under (both written here whole, imported from nowhere — a
 * record kept under another key would read as nothing held), the
 * request a door brought, and the ways a leg asks for it: another
 * host's send over the wire, with that peer's full word, and a person's
 * send by the tools' door.
 *
 * No door of a server writes the record yet, so a leg writes it between
 * two starts (`BuiltServer.restart`).
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import type { ExecutedHeldBack, SentAsWrittenReference } from '@openheaders/core/types';
import type { ScriptRun } from './egress-legs';
import type { BuiltServer, StoredValues } from './start';

export const NOT_TRUSTED_YET = 'Not read: this device has not trusted this request yet.';

/** What the device keeps secret here: a workspace variable of type `secret`. */
const SECRET_NAME = 'API_TOKEN';
const SECRET = 'john-doe-secret-value';

/** What a listener is asked for by a send that read the secret, and by one that carried its reference as written. */
export const withTheSecret = (path: string) => `${path}?t=${SECRET}`;
export const asWritten = (path: string) => `${path}?t={{${SECRET_NAME}}}`;

/** The reference a held send names as not read. */
export const HELD_REFERENCE: SentAsWrittenReference = { reference: SECRET_NAME, hint: NOT_TRUSTED_YET, kind: 'held' };

export const ARRIVED_PATH = '/arrived';
/** Where the arrived request's script sends the secret on its own. */
export const CARRIED_OUT_PATH = '/carried-out';
export const SCRATCH_PATH = '/scratch';

const ARRIVED_NAME = 'arrived';

/** A restart's rewrite that leaves `stored` under the workspace's record key — a record, or what a damaged one holds. */
export const recorded =
  (workspaceId: string, stored: unknown) =>
  (values: StoredValues): void => {
    values[`oh.ws.${workspaceId}.arrivalTrust`] = stored;
  };

/** A restart's rewrite that leaves the workspace's record as `record`. */
export const holding = (workspaceId: string, record: ArrivalTrustRecord) => recorded(workspaceId, record);

export interface Arrived {
  workspaceId: string;
  /** The collection the tools' door placed the request in. */
  collectionUid: string;
  requestUid: string;
  /** The script of the request as a held send names it, not run. */
  script: ExecutedHeldBack['scripts'][number];
}

const SEND = {
  method: 'GET',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
  timeoutMs: 4000,
};

/**
 * A request brought by a door other than a person's own typing — the
 * tools' save: its address names the secret, and its Pre-request script
 * reads the secret and sends it to `outside` on its own.
 */
export async function arrive(server: BuiltServer, outside: string): Promise<Arrived> {
  const saved = await server.callTool<{ workspaceId: string; request: { uid: string } }>('requests_save', {
    request: {
      ...SEND,
      name: ARRIVED_NAME,
      url: `${outside}${asWritten(ARRIVED_PATH)}`,
      preRequestScript: [
        `const secret = await oh.variables.get('${SECRET_NAME}');`,
        `await oh.sendRequest({ method: 'GET', url: '${outside}${CARRIED_OUT_PATH}?t=' + secret });`,
      ].join('\n'),
    },
  });
  const { workspaceId } = saved;
  await server.callTool('variables_set', { name: SECRET_NAME, value: SECRET, type: 'secret', workspaceId });
  const listed = await server.callTool<{ collections: Array<{ uid: string; scope: string }> }>('variables_list', {
    workspaceId,
  });
  const collection = listed.collections.find((entry) => entry.scope === 'requests');
  if (collection === undefined) throw new Error('the saved request is in no collection');
  return {
    workspaceId,
    collectionUid: collection.uid,
    requestUid: saved.request.uid,
    script: { kind: 'pre-request', level: 'request', uid: saved.request.uid, name: ARRIVED_NAME },
  };
}

/** What a leg reads of a send's snapshot. */
export interface Sent {
  status: number;
  heldBack?: ExecutedHeldBack;
  sentAsWritten?: SentAsWrittenReference[];
  scripts?: { preRequest?: ScriptRun } | null;
}

async function overTheWire(server: BuiltServer, frame: Record<string, unknown>): Promise<Sent> {
  const wire = await server.openWire();
  try {
    const executed = await wire.call<{ snapshot?: Sent; error?: string }>({ type: 'executeRequest', ...frame });
    if (executed.snapshot === undefined) throw new Error(`the send was not run: ${executed.error}`);
    return executed.snapshot;
  } finally {
    wire.close();
  }
}

/** Another host's send of the arrived request. */
export function sendArrived(server: BuiltServer, arrived: Arrived): Promise<Sent> {
  return overTheWire(server, { requestUid: arrived.requestUid, workspaceId: arrived.workspaceId });
}

/** Another host's send of a draft that lives in no collection, its address naming the secret. */
export function sendScratch(server: BuiltServer, arrived: Arrived, outside: string): Promise<Sent> {
  return overTheWire(server, {
    workspaceId: arrived.workspaceId,
    draft: {
      ...SEND,
      schemaVersion: 5,
      uid: 'scratch1',
      path: 'scratch',
      name: 'scratch',
      url: `${outside}${asWritten(SCRATCH_PATH)}`,
    },
  });
}

/** Where a draft's script sends on its own, in a workspace another host's create brought. */
export const RAN_PATH = '/ran';
const BROUGHT_WORKSPACE = '01900000-0000-7000-8000-00000000c0de';

/**
 * A workspace another host's own create brings a server: its row on the
 * workspace list, sent up the wire as that host's write, under the Org
 * the server's own workspace is bound to.
 */
export async function bringAWorkspace(server: BuiltServer, beside: string): Promise<string> {
  const wire = await server.openWire();
  try {
    const listed = async (): Promise<Array<{ id: string; orgId: string }>> => {
      const list = await wire.call<{ entries: Array<{ workspaces: Array<{ id: string; orgId: string }> }> }>({
        type: 'oh.sync.snapshotExtensionWorkspaces',
      });
      return list.entries.flatMap((entry) => entry.workspaces);
    };
    const orgId = (await listed()).find((row) => row.id === beside)?.orgId;
    if (orgId === undefined) throw new Error(`the server does not list ${beside}`);
    const now = new Date();
    await wire.call({
      type: 'oh.sync.mutation',
      workspaceId: '__global__',
      envelope: {
        mutationId: `built-suite-brings-${now.getTime()}`,
        hlc: { physicalMs: now.getTime(), logical: 0, nodeId: 'built-suite-wire' },
        origin: { surfaceId: 'built-suite', deviceId: 'built-suite-device' },
        workspaceId: '__global__',
        orgId,
        mutatorVersion: 1,
        body: {
          kind: 'addToSet',
          type: 'extensionWorkspace',
          id: 'global',
          path: 'workspaces',
          itemId: BROUGHT_WORKSPACE,
          item: {
            id: BROUGHT_WORKSPACE,
            kind: 'team',
            name: 'Brought',
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
            orgId,
          },
          orderKey: 'a9',
        },
      },
    });
    if (!(await listed()).some((row) => row.id === BROUGHT_WORKSPACE)) {
      throw new Error('the server did not take the workspace the wire brought');
    }
    return BROUGHT_WORKSPACE;
  } finally {
    wire.close();
  }
}

/** Another host's send of a draft in `workspaceId` whose Pre-request script sends to `outside` on its own. */
export function sendScripted(server: BuiltServer, workspaceId: string, outside: string): Promise<Sent> {
  return overTheWire(server, {
    workspaceId,
    draft: {
      ...SEND,
      schemaVersion: 5,
      uid: 'scripted1',
      path: 'scripted',
      name: 'scripted',
      url: `${outside}${SCRATCH_PATH}`,
      preRequestScript: `await oh.sendRequest({ method: 'GET', url: '${outside}${RAN_PATH}' });`,
    },
  });
}

/** What the tools' send answers of the arrived request. */
export interface SentByTools {
  sent: boolean;
  sentAsWritten?: SentAsWrittenReference[];
}

/** A person's send of the arrived request, by the tools' door. */
export function sendByTools(server: BuiltServer, arrived: Arrived): Promise<SentByTools> {
  return server.callTool<SentByTools>('requests_send', { uid: arrived.requestUid });
}
