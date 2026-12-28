/**
 * Whether a request lands on a mock (the mocks plan — ruling 39). A
 * request reaches a mock by its plain address, typed or held in a
 * variable, so the address a send dials is held against the
 * workspace's mocks.
 *
 * A mock a place answers at a port of its own: a running one by the
 * port and the hosts its place lists, a stopped one by the port saved
 * with it, on this computer. The path is not read — a path no route
 * takes gets the mock's own answer.
 *
 * A mock a place answers at a path of its one address (a server): a
 * running one by that address — the same origin, and a path whose first
 * part ends in the mock's eight letters, as the place's door finds it. A
 * stopped one has no address a surface knows, and lands nowhere.
 *
 * A stopped mock is known by its saved port alone, and something else
 * may answer there: a landing says where the mock stands, never
 * whether a send goes.
 */

import type { Mock } from '../types/mock';
import type { ExecutionPlaceRole } from '../types/request';
import { extractUid } from '../utils/workspace';
import { runningMockAddress, savedMockAddress } from './address';

type AddressedMock = Pick<Mock, 'uid' | 'port'>;

/** A mock that runs, as its place lists it. */
export interface RunningMockRow {
  mockUid: string;
  port: number;
  /** The hosts that answer, bare — `127.0.0.1`, `::1`. */
  addresses: readonly string[];
  /** The whole address, where the place answers the mock at a path of its one address. */
  address?: string;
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
  /** What runs at the place that answers a mock at a port of its own. */
  runs: RunningMocksFact;
  /** Whether the place the request runs on reaches a mock that answers at a port on its own machine. */
  reachable: boolean;
  /** The mocks that run at a path of their place's one address. Absent = none. */
  served?: readonly RunningMockRow[];
  /** Whether a stopped mock is known by the port saved with it — its Start goes to a place that answers it there. Absent = every mock. */
  startsAtSavedPort?: (mock: M) => boolean;
}

/** One computer's own names: a mock the desktop app runs answers on all of them. */
const THIS_COMPUTER: ReadonlySet<string> = new Set(['127.0.0.1', 'localhost', '::1']);

/**
 * Whether a send run at one place dials the address a mock at another
 * answers on, where that mock answers at a port on its own machine's
 * loopback: the two have to be on one machine — this surface and the
 * desktop app beside it are one, the workspace's server is another.
 */
export function placeReachesMocks(sendPlace: ExecutionPlaceRole, mocksPlace: ExecutionPlaceRole): boolean {
  return (sendPlace === 'workspace-server') === (mocksPlace === 'workspace-server');
}

function urlOf(address: string): URL | null {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

/** The first part of a path, without its slashes. */
function firstPartOf(pathname: string): string {
  return pathname.split('/')[1] ?? '';
}

/** Whether `dialled` is the served mock's address or under it: one origin, the same eight letters. */
function landsOnServed(dialled: URL, row: RunningMockRow): boolean {
  const served = row.address === undefined ? null : urlOf(row.address);
  if (served === null || served.origin !== dialled.origin) return false;
  const letters = extractUid(firstPartOf(served.pathname));
  return letters !== '' && extractUid(firstPartOf(dialled.pathname)) === letters;
}

function answersOn(row: RunningMockRow, host: string): boolean {
  if (row.addresses.includes(host)) return true;
  return THIS_COMPUTER.has(host) && row.addresses.some((each) => THIS_COMPUTER.has(each));
}

/**
 * The mock `address` lands on, or `null`. A mock that runs at a path of
 * its place's address wins by that address. Else, on plain http: the
 * mock that answers on the port, and where none does, the first mock
 * saved on it that does not run elsewhere.
 */
export function mockLandingOf<M extends AddressedMock>(
  address: string,
  input: MockLandingInput<M>,
): MockLanding<M> | null {
  const dialled = urlOf(address);
  if (dialled === null) return null;

  const served = input.served?.find((each) => landsOnServed(dialled, each));
  if (served?.address !== undefined) {
    const mock = input.mocks.find((each) => each.uid === served.mockUid);
    return mock === undefined ? null : { mock, address: served.address, standing: 'running' };
  }

  if (dialled.protocol !== 'http:') return null;
  const host = dialled.hostname.replace(/^\[|\]$/g, '');
  const port = dialled.port === '' ? 80 : Number(dialled.port);
  const running = input.runs.kind === 'list' ? input.runs.running : [];

  const row = running.find((each) => each.port === port && answersOn(each, host));
  if (row !== undefined) {
    const mock = input.mocks.find((each) => each.uid === row.mockUid);
    const answering = runningMockAddress(row);
    if (mock === undefined || answering === null) return null;
    return { mock, address: answering, standing: input.reachable ? 'running' : 'unreachable' };
  }

  if (!THIS_COMPUTER.has(host)) return null;
  const mock = input.mocks.find(
    (each) =>
      each.port === port &&
      !running.some((ran) => ran.mockUid === each.uid) &&
      (input.startsAtSavedPort?.(each) ?? true),
  );
  if (mock === undefined) return null;
  const standing = !input.reachable ? 'unreachable' : input.runs.kind === 'list' ? 'not-running' : 'unasked';
  return { mock, address: savedMockAddress(mock.port), standing };
}
