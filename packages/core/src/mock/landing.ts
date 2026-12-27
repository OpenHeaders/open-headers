/**
 * Whether a request lands on a mock (the mocks plan — ruling 39). A
 * request reaches a mock by its plain address, typed or held in a
 * variable, so the address a send dials is held against the
 * workspace's mocks: a running mock's by the port and the hosts its
 * place lists, a stopped one's by the port saved with it, on this
 * computer. The path is not read — a path no route takes gets the
 * mock's own answer.
 *
 * A stopped mock is known by its saved port alone, and something else
 * may answer there: a landing says where the mock stands, never
 * whether a send goes.
 */

import type { Mock } from '../types/mock';
import type { ExecutionPlaceRole } from '../types/request';
import { runningMockAddress, savedMockAddress } from './address';

type AddressedMock = Pick<Mock, 'uid' | 'port'>;

/** A mock that runs, as its place lists it. */
export interface RunningMockRow {
  mockUid: string;
  port: number;
  /** The hosts that answer, bare — `127.0.0.1`, `::1`. */
  addresses: readonly string[];
}

/** What a surface learned of what runs: the place's own list, or that the place could not be asked. */
export type RunningMocksFact = { kind: 'list'; running: readonly RunningMockRow[] } | { kind: 'unasked' };

/**
 * Where the mock a request lands on stands: it answers, it does not
 * run, it is not known whether it runs, or the place the request runs
 * on cannot dial the place the mock runs on.
 */
export type MockLandingStanding = 'running' | 'not-running' | 'unasked' | 'unreachable';

export interface MockLanding<M extends AddressedMock = AddressedMock> {
  mock: M;
  /** The address the mock answers on, or will once the desktop app starts it. */
  address: string;
  standing: MockLandingStanding;
}

export interface MockLandingInput<M extends AddressedMock = AddressedMock> {
  /** The workspace's mocks, in the order it lists them. */
  mocks: readonly M[];
  runs: RunningMocksFact;
  /** Whether the place the request runs on reaches the place the mocks run on. */
  reachable: boolean;
}

/** One computer's own names: a mock the desktop app runs answers on all of them. */
const THIS_COMPUTER: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * Whether a send run at one place dials the address a mock at another
 * answers on. A mock answers on its own machine's loopback, so the two
 * have to be on one machine: this surface and the desktop app beside it
 * are one, the workspace's server is another.
 */
export function placeReachesMocks(sendPlace: ExecutionPlaceRole, mocksPlace: ExecutionPlaceRole): boolean {
  return (sendPlace === 'workspace-server') === (mocksPlace === 'workspace-server');
}

/** The host and port a plain-http address dials — `null` for any other address. */
function dialledOf(address: string): { host: string; port: number } | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:') return null;
  return { host: url.hostname.replace(/^\[|\]$/g, ''), port: url.port === '' ? 80 : Number(url.port) };
}

function answersOn(row: RunningMockRow, host: string): boolean {
  if (row.addresses.includes(host)) return true;
  return THIS_COMPUTER.has(host) && row.addresses.some((each) => THIS_COMPUTER.has(each));
}

/**
 * The mock `address` lands on, or `null`. The mock that answers on the
 * port wins; where none does, the first mock saved on it that does not
 * run elsewhere.
 */
export function mockLandingOf<M extends AddressedMock>(
  address: string,
  input: MockLandingInput<M>,
): MockLanding<M> | null {
  const dialled = dialledOf(address);
  if (dialled === null) return null;
  const running = input.runs.kind === 'list' ? input.runs.running : [];

  const row = running.find((each) => each.port === dialled.port && answersOn(each, dialled.host));
  if (row !== undefined) {
    const mock = input.mocks.find((each) => each.uid === row.mockUid);
    const answering = runningMockAddress(row);
    if (mock === undefined || answering === null) return null;
    return { mock, address: answering, standing: input.reachable ? 'running' : 'unreachable' };
  }

  if (!THIS_COMPUTER.has(dialled.host)) return null;
  const mock = input.mocks.find(
    (each) => each.port === dialled.port && !running.some((ran) => ran.mockUid === each.uid),
  );
  if (mock === undefined) return null;
  const standing = !input.reachable ? 'unreachable' : input.runs.kind === 'list' ? 'not-running' : 'unasked';
  return { mock, address: savedMockAddress(mock.port), standing };
}
