/**
 * The result of a call the window did not send — a press that had to
 * ask the server for its definition first and got none. The result
 * pane draws it as it draws a call that never reached a reply: the
 * sentence in its error state, nothing of a wire exchange.
 */

import type { ExecutedGrpcSnapshot } from '@openheaders/core/types';

export function unsentGrpcSnapshot(message: string): ExecutedGrpcSnapshot {
  return {
    httpStatus: 0,
    headers: [],
    trailers: [],
    grpcStatus: null,
    grpcStatusSource: null,
    messages: [],
    bodyTruncated: false,
    bodyBytes: 0,
    durationMs: 0,
    error: message,
  };
}
