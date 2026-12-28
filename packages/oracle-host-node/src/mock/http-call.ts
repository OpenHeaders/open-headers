/**
 * A call read off a door's socket and a reply written back to it (the
 * mocks plan — one runner, blind to its door): what every door does the
 * same way, whichever address it listens on.
 *
 * A body past the cap is read to its end and dropped, so the caller
 * gets its answer. The reply's framing — its length — is the door's: an
 * answer's own `Content-Length` or `Transfer-Encoding` is left out.
 */

import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { MockCallPair } from '@openheaders/core/mock';
import { MOCK_CALL_BODY_CAP_BYTES } from './caps';
import type { MockReply } from './runner';

/** A call's headers as they came, in order, a pair a line. */
export function pairsOf(rawHeaders: readonly string[]): MockCallPair[] {
  const pairs: MockCallPair[] = [];
  for (let i = 0; i + 1 < rawHeaders.length; i += 2) pairs.push({ key: rawHeaders[i], value: rawHeaders[i + 1] });
  return pairs;
}

/** A call's body, whole; `null` when it ran past the cap. */
export async function readCallBody(req: IncomingMessage): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes: Buffer = chunk;
    size += bytes.length;
    if (size > MOCK_CALL_BODY_CAP_BYTES) chunks.length = 0;
    else chunks.push(bytes);
  }
  return size > MOCK_CALL_BODY_CAP_BYTES ? null : Buffer.concat(chunks);
}

function isFraming(header: string): boolean {
  const name = header.toLowerCase();
  return name === 'content-length' || name === 'transfer-encoding';
}

export function writeReply(res: ServerResponse, reply: MockReply): void {
  res.statusCode = reply.status;
  for (const { key, value } of reply.headers) {
    if (!isFraming(key)) res.appendHeader(key, value);
  }
  res.end(reply.body);
}

/** The sync server's posture: a caller that drips its request cannot hold a socket. */
export function boundCallTimes(server: Server): void {
  server.headersTimeout = 15_000;
  server.requestTimeout = 60_000;
}

/** Bind one address; the port that answers, or a rejection with the system's error. */
export function listenOn(server: Server, host: string, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const onListening = (): void => {
      server.off('error', onError);
      const address = server.address();
      resolve(typeof address === 'object' && address !== null ? address.port : port);
    };
    const onError = (err: Error): void => {
      server.off('listening', onListening);
      reject(err);
    };
    server.once('listening', onListening);
    server.once('error', onError);
    server.listen({ host, port });
  });
}

export function closeServer(server: Server): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}

/** The system's own code on a refused bind, where it gave one. */
export function codeOf(err: unknown): string | null {
  return typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string' ? err.code : null;
}
