/**
 * Where a `{{mock.<key>}}` reference stands (the mocks plan — the
 * reference): the one answer a context reads to say what the reference
 * resolves to, or the one thing between it and an address.
 *
 * A mock's address is stored nowhere. It is read from what runs at the
 * place this context starts mocks on, joined to the workspace's mocks
 * by uid — a running row carries no key — and held against the place
 * the request itself runs on. The resolver's registry is made from the
 * same states, so a surface never shows an address a send would not
 * dial.
 */

import type { Mock } from '../types/mock';
import type { ExecutionPlaceRole } from '../types/request';
import { MOCK_NAMESPACE, parseReference } from '../variables/namespaces';
import type { MockRegistry, MockStanding } from '../variables/resolver/registries';
import { duplicateKeyMockUids, foldMockKey } from './key';

type KeyedMock = Pick<Mock, 'uid' | 'key'>;

/** What a surface says of the mock a reference names: its name beside its key. */
export type ReferencedMock = Pick<Mock, 'uid' | 'key' | 'name'>;

/** A mock that runs, as its place lists it. */
export interface RunningMockAddress {
  mockUid: string;
  port: number;
  /** The hosts that answer, bare — `127.0.0.1`, `::1`. */
  addresses: readonly string[];
}

/** The first address that answers, as a caller writes it — an IPv6 literal in its brackets. */
export function runningMockAddress(running: Pick<RunningMockAddress, 'addresses' | 'port'>): string | null {
  const [host] = running.addresses;
  if (host === undefined) return null;
  return `http://${host.includes(':') ? `[${host}]` : host}:${running.port}`;
}

/**
 * What a context learned of what runs: the place's own list, that no
 * place runs mocks from here, or that the place could not be asked —
 * which is never read as a mock that does not run.
 */
export type RunningMocksFact =
  | { kind: 'list'; running: readonly RunningMockAddress[] }
  | { kind: 'no-place' }
  | { kind: 'unasked' };

export type MockReferenceState<M extends KeyedMock = KeyedMock> =
  /** No mock of the workspace holds the key. */
  | { kind: 'no-mock' }
  | { kind: 'not-running' | 'no-place' | 'unasked'; mock: M }
  /** It runs; `unreachable` where the request's own place cannot dial the address. */
  | { kind: 'running' | 'unreachable'; mock: M; address: string };

export interface MockReferenceInput<M extends KeyedMock = KeyedMock> {
  mocks: readonly M[];
  runs: RunningMocksFact;
  /** Whether the place the request runs on reaches the place the mocks run on. */
  reachable: boolean;
}

/**
 * Whether a send run at one place dials the address a mock at another
 * answers on. A mock answers on its own machine's loopback, so the two
 * have to be on one machine: this surface and the desktop app beside it
 * are one, the workspace's server is another.
 */
export function placeReachesMocks(sendPlace: ExecutionPlaceRole, mocksPlace: ExecutionPlaceRole): boolean {
  return (sendPlace === 'workspace-server') === (mocksPlace === 'workspace-server');
}

const NO_MOCK: MockReferenceState<never> = { kind: 'no-mock' };

/** The key a reference names a mock by, as written between the braces — `null` for any other reference. */
export function mockKeyOfReference(reference: string): string | null {
  const parsed = parseReference(reference);
  return parsed.ok && parsed.ref.namespace === MOCK_NAMESPACE ? parsed.ref.name : null;
}

function stateOfMock<M extends KeyedMock>(mock: M, input: MockReferenceInput<M>): MockReferenceState<M> {
  const { runs } = input;
  if (runs.kind !== 'list') return { kind: runs.kind, mock };
  const row = runs.running.find((each) => each.mockUid === mock.uid);
  if (row === undefined) return { kind: 'not-running', mock };
  const address = runningMockAddress(row);
  // A row with no address is a fact a send cannot use: it is not known where the mock answers.
  if (address === null) return { kind: 'unasked', mock };
  return { kind: input.reachable ? 'running' : 'unreachable', mock, address };
}

/**
 * Every key's state, by the key as two keys are compared. Of the mocks
 * that hold one key the lowest uid answers to it (`./key.ts`); the
 * others have no state of their own.
 */
export function mockReferenceStates<M extends KeyedMock>(
  input: MockReferenceInput<M>,
): ReadonlyMap<string, MockReferenceState<M>> {
  const losers = duplicateKeyMockUids(input.mocks);
  const states = new Map<string, MockReferenceState<M>>();
  for (const mock of input.mocks) {
    if (!losers.has(mock.uid)) states.set(foldMockKey(mock.key), stateOfMock(mock, input));
  }
  return states;
}

/** One key's state among {@link mockReferenceStates}. */
export function mockReferenceStateOf<M extends KeyedMock>(
  states: ReadonlyMap<string, MockReferenceState<M>>,
  key: string,
): MockReferenceState<M> {
  return states.get(foldMockKey(key)) ?? NO_MOCK;
}

function standingOf(state: MockReferenceState): MockStanding | null {
  switch (state.kind) {
    case 'no-mock':
      return null;
    case 'running':
      return { kind: 'running', address: state.address };
    default:
      return { kind: state.kind };
  }
}

/** The registry a resolver is fed: every key's standing, a key none holds answering `null`. */
export function mockRegistryOf(states: ReadonlyMap<string, MockReferenceState>): MockRegistry {
  return { standingOf: (key) => standingOf(mockReferenceStateOf(states, key)) };
}
