/**
 * The session port (the workflow runs plan, The model — "One port for
 * all of them"): everything the runner asks of a session a `listen` step
 * opened, the same for every kind. A kind is an adapter over its
 * executor behind this port; the runner never asks which protocol a
 * session speaks.
 *
 * The port reads at the executor's capture point — every inbound
 * message, in order, as it is recorded — never the pooled display feed.
 */

import type { ExecutedRequestSnapshot, LiveHeldBack } from '../types';
import type { ListenWorkflowStep, SendWorkflowStep } from '../types/live';
import type { ChainExecutionContext } from './chain-runner';
import type { ExtractorSubject, StepResponseHeader } from './extractor';

/**
 * The host that answered a step of a run in this device's place, by the
 * stamp it put on its own answer — a call it sent, a session whose
 * connection it opened. Never the sender's guess.
 */
export type RunExecutedOn = NonNullable<ExecutedRequestSnapshot['executedOn']>;

export interface SessionMessage {
  /** Its place in the session's own message order: a whole number, never reused, rising. */
  position: number;
  /** Arrival, wall-clock ms. */
  at: number;
  /** Where it landed — a topic, an event name, an event type. `null` for a kind with one stream. */
  address: string | null;
  body: string;
  bodyEncoding?: 'base64';
  /** Its named fields, read through the `header` extractor. */
  fields: readonly StepResponseHeader[];
  /** Stored, not live: delivered from what the other side kept, not sent now. */
  stored: boolean;
}

/** A message as the extractors and the criteria read it. */
export function subjectOfMessage(message: SessionMessage): ExtractorSubject {
  return {
    headers: message.fields,
    body: message.body,
    ...(message.bodyEncoding !== undefined ? { bodyEncoding: message.bodyEncoding } : {}),
  };
}

export type SessionSendResult =
  | {
      ok: true;
      /** The message as sent — after resolution and scripts. */
      message: SessionMessage;
      /** The other side's answer to this send, where the kind has one. */
      reply?: SessionMessage;
      /** How long the other side took to acknowledge it, where the kind acknowledges. */
      ackMs?: number;
      /** What the message went without on a session this device holds back. Absent where that is nothing. */
      held?: LiveHeldBack;
    }
  /** Refused, in words that state the condition. */
  | { ok: false; reason: string };

export interface RunSession {
  /** Where the next message will land in this session's order. */
  position(): number;
  /** Whether a message landed on an address — the runner never parses one. */
  matchesAddress(address: string, message: SessionMessage): boolean;
  send(step: SendWorkflowStep): Promise<SessionSendResult>;
  /** No more comes from this side, for a kind that has it. */
  endInput(): Promise<void>;
  /** The kind's clean close. A `warning` says what did not go cleanly. */
  end(): Promise<{ warning?: string }>;
}

export interface SessionOpening {
  /** The run's one capture map, by reference: a later send reads captures made after the open. */
  stepCaptures: ReadonlyMap<string, ReadonlyMap<string, string>>;
  context: ChainExecutionContext;
  /** Aborted when the step's deadline passes, or the run is stopped, before the session is ready. */
  signal: AbortSignal;
  /** Every inbound message, in order, from the first — before `open` answers too. */
  onMessage(message: SessionMessage): void;
  /** The session ended on its own, and why. */
  onEnded(reason: string): void;
}

/**
 * How a session opened, for its `listen` row. A kind says what it has;
 * a fact it does not have is absent, never guessed.
 */
export interface SessionOpenFacts {
  /** It connected under an identity made up for this connection, not one the request set. */
  identityGenerated?: boolean;
  /** It asked the other side to start from nothing kept. */
  cleanStart?: boolean;
  /** The other side resumed a session it had kept. */
  resumed?: boolean;
  /** How many subscriptions the other side granted as it opened. */
  granted?: number;
}

export type SessionOpenResult =
  | {
      ok: true;
      session: RunSession;
      facts?: SessionOpenFacts;
      /** The host that opened the session's connection. Absent where this device opened it. */
      executedOn?: RunExecutedOn;
      /** What the session went without where this device holds it back (trust at arrival). Absent where that is nothing. */
      held?: LiveHeldBack;
    }
  /** `held`: the same, of a held session that did not open. */
  | { ok: false; reason: string; held?: LiveHeldBack };

export interface SessionHost {
  /** Open a `listen` step's session. Answers when it is ready to receive, or with a refusal in words. */
  open(step: ListenWorkflowStep, opening: SessionOpening): Promise<SessionOpenResult>;
}
