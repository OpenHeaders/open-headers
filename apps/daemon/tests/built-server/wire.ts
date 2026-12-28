/**
 * Another host's wire to a built server: the handshake with the seeded
 * token, then one frame a call with its `:response` awaited, and the
 * events of a delegated socket gathered as they come. What a peer's
 * wire asks runs with that peer's full word — a stored request's
 * scripts, a session's dial — where the tools' door runs read-only.
 */

import {
  DELEGATED_SOCKET_EVENT_FRAME,
  type DelegatedSocketEvent,
  PROTOCOL_VERSION,
  SYNC_HELLO_TYPE,
  SYNC_WELCOME_TYPE,
} from '@openheaders/core/protocol';

/** How long an answer or a socket's end is waited for before the wait itself fails. */
const ANSWER_TIMEOUT_MS = 8000;

export interface Wire {
  /** What the server said as it welcomed this wire, as it came. */
  readonly welcome: Readonly<Record<string, unknown>>;
  /** One frame; the payload of its `:response`, read as the shape the caller names. */
  call<Answer>(frame: { type: string } & Record<string, unknown>): Promise<Answer>;
  /** The events of one delegated socket so far, in order, once one of `kind` came — or its `end`, whichever first. */
  until(socketId: string, kind: DelegatedSocketEvent['kind']): Promise<DelegatedSocketEvent[]>;
  close(): void;
}

interface EventWait {
  socketId: string;
  kind: DelegatedSocketEvent['kind'];
  resolve(all: DelegatedSocketEvent[]): void;
}

const cameTo = (all: DelegatedSocketEvent[], kind: DelegatedSocketEvent['kind']) =>
  all.some((event) => event.kind === kind || event.kind === 'end');

function inTime<Value>(wait: Promise<Value>, what: string): Promise<Value> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} did not come in ${ANSWER_TIMEOUT_MS} ms`)), ANSWER_TIMEOUT_MS);
  });
  return Promise.race([wait, late]).finally(() => clearTimeout(timer));
}

export async function openWire(port: number, token: string): Promise<Wire> {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  const answers = new Map<string, (text: string) => void>();
  const events = new Map<string, DelegatedSocketEvent[]>();
  const waits = new Set<EventWait>();
  let welcomed: (text: string) => void = () => {};
  const welcome = new Promise<string>((resolve) => {
    welcomed = resolve;
  });

  socket.addEventListener('message', (message) => {
    const text = String(message.data);
    const frame: { type: string } = JSON.parse(text);
    if (frame.type === SYNC_WELCOME_TYPE) {
      welcomed(text);
      return;
    }
    if (frame.type === DELEGATED_SOCKET_EVENT_FRAME) {
      const said: { payload: DelegatedSocketEvent } = JSON.parse(text);
      const all = [...(events.get(said.payload.socketId) ?? []), said.payload];
      events.set(said.payload.socketId, all);
      for (const wait of waits) {
        if (wait.socketId !== said.payload.socketId || !cameTo(all, wait.kind)) continue;
        waits.delete(wait);
        wait.resolve(all);
      }
      return;
    }
    const answer = answers.get(frame.type);
    answers.delete(frame.type);
    answer?.(text);
  });

  await inTime(
    new Promise<void>((resolve, reject) => {
      socket.addEventListener('open', () => resolve(), { once: true });
      socket.addEventListener('error', () => reject(new Error('the wire did not open')), { once: true });
    }),
    'the open wire',
  );
  socket.send(
    JSON.stringify({
      type: SYNC_HELLO_TYPE,
      protocolVersion: PROTOCOL_VERSION,
      role: 'web',
      nodeId: 'built-suite-wire',
      workspaceId: 'built-suite-wire',
      agent: '@openheaders/web@built-suite',
      authToken: token,
    }),
  );
  const said: Record<string, unknown> = JSON.parse(await inTime(welcome, 'the welcome'));
  if (said.accepted !== true) throw new Error(`the wire was not welcomed: ${JSON.stringify(said)}`);

  return {
    welcome: said,
    call: async <Answer>(frame: { type: string } & Record<string, unknown>): Promise<Answer> => {
      const answered = new Promise<string>((resolve) => {
        answers.set(`${frame.type}:response`, resolve);
      });
      socket.send(JSON.stringify(frame));
      const answer: { payload: Answer } = JSON.parse(await inTime(answered, `the answer to ${frame.type}`));
      return answer.payload;
    },
    until: (socketId, kind) => {
      const seen = events.get(socketId) ?? [];
      if (cameTo(seen, kind)) return Promise.resolve(seen);
      return inTime(
        new Promise<DelegatedSocketEvent[]>((resolve) => {
          waits.add({ socketId, kind, resolve });
        }),
        `the ${kind} of ${socketId}`,
      );
    },
    close: () => socket.close(),
  };
}
