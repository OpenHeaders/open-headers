/**
 * Where each input of a peer's snapshot comes from — one table, a row
 * an input, each row a read and a listen. The table is checked against
 * the inputs' own keys, so an input declared without a row, or a row
 * with no listen, does not typecheck: whoever listens here hears
 * everything {@link readPeerSnapshotInputs} reads.
 */

import { hostStorage } from '../../storage/host-storage';
import { OH } from '../../storage/keys';
import { getIdentitySnapshot, subscribeIdentitySnapshot } from '../registry';
import { resolveInternalWorkspaceIds, subscribeWorkspaceVisibility } from '../visibility-provider';
import type { PeerSnapshotInputName, PeerSnapshotInputs } from './inputs';

interface InputSource<T> {
  read(): T | Promise<T>;
  /** Hear that the input may read differently now. Returns the unregister. */
  listen(onChange: () => void): () => void;
}

const SOURCES = {
  hostIdentity: {
    read: () => hostStorage.get(OH.syntheticIdentity),
    listen: (onChange) => hostStorage.subscribe(OH.syntheticIdentity, onChange),
  },
  operatorSnapshot: {
    read: getIdentitySnapshot,
    listen: subscribeIdentitySnapshot,
  },
  directory: {
    read: async () => (await hostStorage.get(OH.daemonUsers)) ?? [],
    listen: (onChange) => hostStorage.subscribe(OH.daemonUsers, onChange),
  },
  grants: {
    read: async () => (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [],
    listen: (onChange) => hostStorage.subscribe(OH.workspaceRoleAssignments, onChange),
  },
  internalWorkspaceIds: {
    read: resolveInternalWorkspaceIds,
    listen: subscribeWorkspaceVisibility,
  },
} satisfies { readonly [K in PeerSnapshotInputName]: InputSource<PeerSnapshotInputs[K]> };

/**
 * Every input, read once. The stored ones first, in the order a peer's
 * snapshot always read them; the two the host holds in memory last, so
 * they are as they stand when the snapshot is built.
 */
export async function readPeerSnapshotInputs(): Promise<PeerSnapshotInputs> {
  const hostIdentity = await SOURCES.hostIdentity.read();
  const directory = await SOURCES.directory.read();
  const grants = await SOURCES.grants.read();
  return {
    hostIdentity,
    directory,
    grants,
    operatorSnapshot: SOURCES.operatorSnapshot.read(),
    internalWorkspaceIds: SOURCES.internalWorkspaceIds.read(),
  };
}

function listenToEach<T extends Record<string, InputSource<unknown>>>(
  sources: T,
  onChange: (name: Extract<keyof T, string>) => void,
): () => void {
  const stops: Array<() => void> = [];
  for (const name in sources) {
    stops.push(sources[name].listen(() => onChange(name)));
  }
  return () => {
    for (const stop of stops) stop();
  };
}

/**
 * Listen to every input at once. `onChange` is handed the name of the
 * input that may read differently now — a notice, not a value: read
 * again to know. Returned function unregisters all of them.
 */
export function listenToPeerSnapshotInputs(onChange: (input: PeerSnapshotInputName) => void): () => void {
  return listenToEach(SOURCES, onChange);
}
