/**
 * `DaemonAuthToken` TypeScript type — derived from the valibot schema in
 * `../schemas/daemon-auth-token`.
 */

import type * as v from 'valibot';
import type { DaemonAuthTokenKindSchema, DaemonAuthTokenSchema } from '../schemas/daemon-auth-token';
import type { DAEMON_CLIENT_KINDS, DaemonClientFactsSchema } from '../schemas/daemon-client-facts';

export type DaemonAuthToken = v.InferOutput<typeof DaemonAuthTokenSchema>;
export type DaemonAuthTokenKind = v.InferOutput<typeof DaemonAuthTokenKindSchema>;

export type DaemonClientKind = (typeof DAEMON_CLIENT_KINDS)[number];
export type DaemonClientFacts = v.InferOutput<typeof DaemonClientFactsSchema>;
/** The facts as a client says them — the ledger adds when. */
export type SaidDaemonClientFacts = Omit<DaemonClientFacts, 'saidAt'>;
