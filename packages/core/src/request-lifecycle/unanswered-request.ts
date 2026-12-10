/**
 * A request with no answer yet, as its row holds it.
 *
 * The record holds a request from the moment its answer begins. Before that
 * a row holds its method, its address and, once the request has left, the
 * headers it went out with: the debugger's row holds the page's own set
 * first and the wire's after it; the row of the capture with no feed holds
 * none until its request is sent, and then the set it was sent with. A body
 * is never among them.
 */

import { isTerminalPhase } from './invariants';
import type { RequestLifecycle } from './types';

/** A request as it went out: the request of an entry, or what a row holds of one before its answer. */
export interface SentRequest {
  readonly method: string;
  readonly headers: readonly { readonly name: string; readonly value: string }[];
}

/** The debugger built the row: it names its document by the debugger's loader. */
export function builtByDebugger(lifecycle: RequestLifecycle): boolean {
  return lifecycle.loaderId !== undefined;
}

/** The request of a row with no answer yet; `undefined` until the headers the row holds are those that went out. */
export function requestBeforeItsAnswer(lifecycle: RequestLifecycle): SentRequest | undefined {
  if (isTerminalPhase(lifecycle.phase) || lifecycle.requestHeaders === undefined) return undefined;
  if (builtByDebugger(lifecycle) && lifecycle.requestHeadersProvisional !== false) return undefined;
  return { method: lifecycle.method, headers: lifecycle.requestHeaders };
}
