/**
 * The door over a wire (the mocks plan — handed over at Start): what
 * the route hands it leaves as one delegated frame for the place a call
 * names, and the place's answer comes back as the door's.
 *
 * Before a frame leaves, in order: the wire to the place is up; the
 * place said it runs mocks, so a place that does not is answered at
 * once and never waited on; the frame fits what the place takes — a
 * frame over that limit never reaches the wire, which would drop it
 * without a word. The place's answer is a peer's input and is held to
 * the frame's shape.
 *
 * Everything that keeps a call from its place is thrown as a
 * {@link MockPlaceFailure}; nothing is answered as a mock that does not
 * run unless the place said so.
 */

import type { MockPlaceFailureWire } from '@openheaders/core/bridge';
import {
  DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
  DELEGATE_MOCK_CALLS_CHANNEL,
  DELEGATE_MOCK_CLEAR_CHANNEL,
  DELEGATE_MOCK_COMPARE_CHANNEL,
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_REFRESH_CHANNEL,
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_STATE_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
  DELEGATE_MOCK_UPDATE_CHANNEL,
  DELEGATED_MOCK_ANSWER_UNREADABLE_MESSAGE,
  type DelegatedMockAnswers,
  type DelegatedMockChannel,
  type DelegatedMockFrame,
  fitsFrame,
  parseDelegatedMockAnswer,
  utf8ByteLength,
} from '@openheaders/core/protocol';
import { type AwaitedMockRouteDoor, MockPlaceFailure } from './host';

/** The wire toward one place, as the door over it needs it. */
export interface DelegatedMockWire {
  /** Whether the wire to the place is up. */
  connected(): boolean;
  /** Whether the place said, when this wire opened, that it runs mocks. */
  runsMocks(): Promise<boolean>;
  /** The largest frame the place takes, in bytes. */
  maxFrameBytes(): number;
  /**
   * Send one frame, as serialised, and wait for the place's answer.
   * Rejects with the wire's own error: `not-connected`, `timeout`, or
   * the place's words.
   */
  call(type: DelegatedMockChannel, serialized: string): Promise<unknown>;
}

function wireFailure(err: unknown): MockPlaceFailureWire {
  const words = err instanceof Error ? err.message : String(err);
  return words === 'not-connected' || words === 'timeout'
    ? { reason: 'place-unreachable' }
    : { reason: 'place-refused', error: words };
}

/** What a frame of one channel carries beside its type. */
type FrameBody<Channel extends DelegatedMockChannel> = Omit<Extract<DelegatedMockFrame, { type: Channel }>, 'type'>;

export function createDelegatingMockDoor(wire: DelegatedMockWire): AwaitedMockRouteDoor {
  async function ask<Channel extends DelegatedMockChannel>(
    channel: Channel,
    body: FrameBody<Channel>,
  ): Promise<DelegatedMockAnswers[Channel]> {
    if (!wire.connected()) throw new MockPlaceFailure({ reason: 'place-unreachable' });
    if (!(await wire.runsMocks())) throw new MockPlaceFailure({ reason: 'no-place' });
    const maxBytes = wire.maxFrameBytes();
    const serialized = JSON.stringify({ type: channel, ...body });
    if (!fitsFrame(serialized, maxBytes)) {
      throw new MockPlaceFailure({ reason: 'too-large', bytes: utf8ByteLength(serialized), maxBytes });
    }
    let answer: unknown;
    try {
      answer = await wire.call(channel, serialized);
    } catch (err) {
      throw new MockPlaceFailure(wireFailure(err));
    }
    const held = parseDelegatedMockAnswer(channel, answer);
    if (held === null) {
      throw new MockPlaceFailure({ reason: 'place-refused', error: DELEGATED_MOCK_ANSWER_UNREADABLE_MESSAGE });
    }
    return held;
  }

  return {
    async start(handed, port, otherDevices) {
      const answer = await ask(DELEGATE_MOCK_START_CHANNEL, {
        ...handed,
        ...(port !== undefined ? { port } : {}),
        ...(otherDevices === true ? { otherDevices } : {}),
      });
      if (!answer.success) return { ok: false, refusal: answer.refusal };
      const { port: answering, addresses, address } = answer;
      return { ok: true, port: answering, addresses, ...(address !== undefined ? { address } : {}) };
    },
    update: async (handed) => (await ask(DELEGATE_MOCK_UPDATE_CHANNEL, handed)).success,
    refresh: async (workspaceId, mockUid, values) =>
      (await ask(DELEGATE_MOCK_REFRESH_CHANNEL, { workspaceId, mockUid, values })).success,
    async compare(handed) {
      const answer = await ask(DELEGATE_MOCK_COMPARE_CHANNEL, handed);
      return answer.success ? { mock: answer.mock, values: answer.values } : null;
    },
    clear: async (workspaceId, mockUid) => (await ask(DELEGATE_MOCK_CLEAR_CHANNEL, { workspaceId, mockUid })).success,
    stop: async (workspaceId, mockUid) => (await ask(DELEGATE_MOCK_STOP_CHANNEL, { workspaceId, mockUid })).success,
    list: async (workspaceId) => (await ask(DELEGATE_MOCK_LIST_CHANNEL, { workspaceId })).mocks,
    calls: (workspaceId, mockUid, afterSeq) => ask(DELEGATE_MOCK_CALLS_CHANNEL, { workspaceId, mockUid, afterSeq }),
    callDetail: async (workspaceId, mockUid, seq, view) =>
      (await ask(DELEGATE_MOCK_CALL_DETAIL_CHANNEL, { workspaceId, mockUid, seq, view })).detail,
    state: async (workspaceId, mockUid) => (await ask(DELEGATE_MOCK_STATE_CHANNEL, { workspaceId, mockUid })).lists,
  };
}
