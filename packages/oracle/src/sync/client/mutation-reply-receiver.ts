/**
 * The host's side of a back end's answer to a write this host sent (the
 * Permissions plan, section 5).
 *
 * Claims the `<type>:response` frame of both mutation frames. A yes
 * tells nobody. A no — a gate on the person refused the writes named —
 * is handed to the refusal sink as the same {@link RefusedWrites} the
 * host's own leave gate hands, with the back end that said it. With no
 * sink installed the reply is dropped, as every reply was before a host
 * read one.
 *
 * The sink is not waited for: no queue row hangs on its answer, and a
 * refusal it does not take is lost as a reply lost with its socket is.
 */

import {
  SYNC_MUTATION_BATCH_TYPE,
  SYNC_MUTATION_TYPE,
  type SyncMutationRefusal,
  SyncMutationReplySchema,
} from '@openheaders/core/protocol';
import { logger } from '@openheaders/core/utils';
import * as v from 'valibot';
import type { RefusedWrites, RefusedWritesSink } from '../refusal/refused-writes';
import type { MutationWirePort } from './mutation-receiver';

const SCOPE = 'MutationReplyReceiver';

const REPLY_TYPES: ReadonlySet<string> = new Set([
  `${SYNC_MUTATION_TYPE}:response`,
  `${SYNC_MUTATION_BATCH_TYPE}:response`,
]);

const AnsweredSchema = v.object({ payload: SyncMutationReplySchema });

let refusalSink: RefusedWritesSink | null = null;

/** Install the sink of the writes a back end's reply refuses. Called once by host boot wiring. */
export function setMutationReplyRefusalSink(sink: RefusedWritesSink | null): void {
  refusalSink = sink;
}

/**
 * Attempt to handle one parsed WS message from `wire`. Returns `true`
 * if the message is a mutation frame's reply (a yes, a refusal handed
 * on or dropped, a reply that says the frame threw, or one dropped by a
 * parse failure), `false` otherwise so the caller can route to other
 * handlers.
 */
export function handleIncomingMutationReplyFrame(raw: unknown, wire: MutationWirePort): boolean {
  if (typeof raw !== 'object' || raw === null || !('type' in raw)) return false;
  if (typeof raw.type !== 'string' || !REPLY_TYPES.has(raw.type)) return false;

  if ('__error' in raw) {
    logger.debug(SCOPE, 'a mutation frame threw at its back end', raw.__error);
    return true;
  }
  const result = v.safeParse(AnsweredSchema, raw);
  if (!result.success) {
    logger.warn(SCOPE, 'dropping malformed mutation reply', result.issues);
    return true;
  }
  const reply = result.output.payload;
  if (reply.ok || !refusalSink) return true;

  void refusalSink([refusedWritesOf(reply, wire.backendId)]).catch((err: unknown) => {
    logger.warn(SCOPE, "a back end's refusal was not taken", err);
  });
  return true;
}

function refusedWritesOf(refusal: SyncMutationRefusal, backendId: string): RefusedWrites {
  const { scopeId, mutationIds, act } = refusal;
  return act === undefined ? { scopeId, mutationIds, backendId } : { scopeId, mutationIds, act, backendId };
}
