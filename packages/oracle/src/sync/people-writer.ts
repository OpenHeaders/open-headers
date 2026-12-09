/**
 * People writer — the one writer of a workspace's people record (the
 * Permissions plan, section 2: people's names reach every host as a
 * small synced record only the server writes).
 *
 * A row for every person a write names. Two halves, on the workspace's
 * own bus the way the tree slot reconciler is:
 *
 *   - **A pass at each load**, behind the service's `hydrated` gate: a
 *     row for every author of a field the workspace shows, and every
 *     row already there asked again — so a row that differs from the
 *     directory is rewritten, which is all a rename needs.
 *   - **Each committed write that names a person**, after the pass: the
 *     id rides the envelope (`origin.userId`, stamped from the peer's
 *     credential where a hub accepts a write, or by an agent's tool).
 *
 * It writes only where both hold, and is inert everywhere else:
 *
 *   - the host answers names — it installed the `resolvePerson` hook;
 *   - the host speaks for the workspace — a workspace of a server this
 *     host joined is that server's to write.
 *
 * An id the host does not know gets no row. An id is asked once a
 * load: the pass at the next load is what picks up a changed name.
 *
 * The bus publishes inside the apply that committed the write, so the
 * listener only notes the id; a short timer writes after it, one run
 * at a time. The writer's own write names nobody (the service's context
 * sets no user) and is of the record's own kind, which the listener
 * never reads — the writer cannot hear itself.
 */

import { PEOPLE_ENTITY_TYPE, setPerson } from '@openheaders/core/sync';
import type { Person } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { isHomeOrgWorkspace } from '../workspace/home-org';
import type { BroadcastEvent, InMemoryBroadcast } from './broadcast';
import type { EntityCacheLike } from './entity-registry';
import { getOracleHostHooks } from './host-hooks';
import type { EntityOracle } from './oracle';
import { projectPeopleSingleton } from './post-state/people-post-state';
import type { SwMutatorContextFactory } from './sw-context';

const TAG = 'PeopleWriter';

/** A burst of writes — a peer's batch arrives as one event an envelope — is one run. */
export const PEOPLE_WRITE_DEBOUNCE_MS = 50;

export type PersonResolver = (userId: string) => Promise<Person | null>;

/** The two answers the writer takes from its host, each read when it is needed. */
export interface PeopleWriterHost {
  /** Who an id is — absent on a host that answers no names. */
  personResolver(): PersonResolver | undefined;
  /** Whether this host speaks for the workspace. */
  speaksFor(workspaceId: string): boolean;
}

const HOST: PeopleWriterHost = {
  personResolver: () => getOracleHostHooks().resolvePerson,
  speaksFor: isHomeOrgWorkspace,
};

export function createPeopleWriter(
  workspaceId: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
  contextFactory: SwMutatorContextFactory,
  host: PeopleWriterHost = HOST,
): EntityCacheLike {
  /** Ids asked this load: a row that agrees, a row written, or an id the host does not know. */
  const asked = new Set<string>();
  const noted = new Set<string>();
  let armed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> = Promise.resolve();

  /** The host's reader of names where this host writes the record; a host that answers none is asked nothing more. */
  const writerHere = (): PersonResolver | undefined => {
    const resolvePerson = host.personResolver();
    return resolvePerson && host.speaksFor(workspaceId) ? resolvePerson : undefined;
  };

  const write = async (ids: Iterable<string>, resolvePerson: PersonResolver): Promise<void> => {
    const rows = new Map((projectPeopleSingleton(oracle)?.people.rows ?? []).map((row) => [row.id, row]));
    for (const id of ids) {
      const person = await resolvePerson(id);
      asked.add(id);
      if (person === null || samePerson(rows.get(id), person)) continue;
      const result = await oracle.apply(setPerson(contextFactory(), { person }).batch, 'host');
      if (!result.ok) {
        logger.info(
          TAG,
          `row of ${id} not written (ws=${workspaceId}): ${result.failure?.status} — ${result.failure?.detail ?? 'no detail'}`,
        );
        continue;
      }
      rows.set(id, person);
    }
  };

  const pass = async (): Promise<void> => {
    const resolvePerson = writerHere();
    if (!resolvePerson) return;
    const ids = oracle.liveFieldAuthors();
    for (const row of projectPeopleSingleton(oracle)?.people.rows ?? []) ids.add(row.id);
    await write(ids, resolvePerson);
  };

  const flush = async (): Promise<void> => {
    const ids = [...noted];
    noted.clear();
    const resolvePerson = writerHere();
    if (resolvePerson) await write(ids, resolvePerson);
  };

  /** One run at a time; a run that throws is logged and the next still runs. */
  const enqueue = (run: () => Promise<void>): Promise<void> => {
    running = running.then(run).catch((err: unknown) => {
      logger.info(TAG, `run failed (ws=${workspaceId}): ${(err as Error).message}`);
    });
    return running;
  };

  const schedule = (): void => {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      void enqueue(flush);
    }, PEOPLE_WRITE_DEBOUNCE_MS);
  };

  const unsubscribe = broadcast.subscribe((event: BroadcastEvent) => {
    if (!armed) return;
    const userId = event.envelope.origin.userId;
    if (userId === undefined || event.envelope.body.type === PEOPLE_ENTITY_TYPE) return;
    if (asked.has(userId) || noted.has(userId)) return;
    if (!writerHere()) return;
    noted.add(userId);
    schedule();
  });

  return {
    async hydrateFromStorage(): Promise<void> {
      try {
        await enqueue(pass);
      } finally {
        armed = true;
      }
    },
    dispose(): void {
      unsubscribe();
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}

function samePerson(row: Person | undefined, person: Person): boolean {
  return row !== undefined && row.name === person.name && row.kind === person.kind;
}
