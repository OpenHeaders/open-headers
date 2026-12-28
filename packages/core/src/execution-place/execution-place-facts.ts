/**
 * The device's place facts and the pure reader over them — what
 * `useExecutionPlace` gathers live for an editor (the capability markers,
 * the desktop app's companion state and record, the workspace's server,
 * this device's server switch, whether the person is offered a server
 * for a send), split from the hook so a caller that is
 * not an editor — a workflow run that lives in the page — resolves a
 * request's place from the same facts by the same rule. Beside the
 * resolution it names the send's TARGET: the resolved place's backend
 * record by explicit id (the desktop app's record, the workspace
 * server's); null when the socket opens here or the surface's wire
 * already forwards by construction (the web tab).
 */

import type { BackendMockAddresses } from '../backends/mock-addresses';
import type { BackendMockPlaces } from '../backends/mock-places';
import type { ExecutionPlaceTarget } from '../bridge';
import {
  type DesktopCompanionState,
  type ExecutionPlaceInput,
  type ExecutionPlaceMarkers,
  type ExecutionPlacePreference,
  type ExecutionPlaceResolution,
  type ExecutionPlaceRole,
  type ExecutionPlaceRosterRow,
  type ExecutionRequestKind,
  type MqttTransport,
  type PageSessionKnob,
  resolveExecutionPlace,
  resolveExecutionPlaceRoster,
} from './resolve-execution-place';
import {
  resolveWorkflowExecutionPlace,
  resolveWorkflowExecutionPlaceRoster,
  type WorkflowPlaceInput,
  type WorkflowStepNeed,
} from './resolve-workflow-place';
import type { WorkspaceServer } from './workspace-server';

export interface ExecutionPlaceFacts {
  markers: ExecutionPlaceMarkers;
  desktopApp: DesktopCompanionState;
  /** `desktopLaunch` registered AND the NM host anchored to a launchable install. */
  desktopAppLaunchable: boolean;
  /** The desktop app's backend record on this surface; null when it holds none. */
  desktopAppBackendId: string | null;
  /** The workspace's server; null when the workspace has none. */
  server: WorkspaceServer | null;
  /** This device's own consent for a server place (Settings › API Requests). */
  serverAllowed: boolean;
  /** Whether the person is offered a server for a send on this workspace — they hold the act a server judges one by. */
  serverSendOffered: boolean;
  /** The backends that said, on their open wire, that they run mocks,
   *  by record id (`OH.backendMockPlaces`); absent = none said so. */
  mockPlaces?: BackendMockPlaces;
  /** What each backend said, on its open wire, of its one address for
   *  mocks, by record id (`OH.backendMockAddresses`): the address, or
   *  `null` where it runs mocks and states none; absent = none said. */
  mockAddresses?: BackendMockAddresses;
}

/** What one send brings to the reader beside the device's facts. */
export interface ExecutionPlaceRequest {
  kind: ExecutionRequestKind;
  mqttTransport?: MqttTransport;
  /** Memoized by the caller — identity drives the resolution memo. */
  inapplicableKnobs?: readonly PageSessionKnob[];
  /** The per-send pick (or the settings layers' role); absent = Auto. */
  preference?: ExecutionPlacePreference;
  /** Memoized by the caller — the context's knobs a delegated socket cannot honour. */
  delegationKnobs?: readonly PageSessionKnob[];
  /** The draft's referenced secret-manager rows, counted (`useSecretManagerReferenceCount`). */
  secretManagerReferences?: number;
}

export interface ResolvedExecutionPlace extends ExecutionPlaceResolution {
  /** The backend the send names when its socket opens elsewhere; null when here. */
  target: ExecutionPlaceTarget | null;
  /** Every place this host knows for this send, available or not — the picker's rows. */
  roster: readonly ExecutionPlaceRosterRow[];
  /** A mock only — the one address the resolved place answers its mocks
   *  at, a path a mock, where the place stated one; absent where a mock
   *  answers at a port of its own. */
  mocksAddress?: string;
}

/** What a workflow brings to the reader beside the device's facts. */
export interface WorkflowPlaceRequest {
  /** One a step that opens a connection, in the workflow's order (`workflowStepNeeds`). */
  needs: readonly WorkflowStepNeed[];
  /** The workflow's pick on this device (or the settings row's role); absent = Auto. */
  preference?: ExecutionPlacePreference;
  /** Memoized by the caller — the knobs of its steps' requests a delegated socket cannot honour. */
  delegationKnobs?: readonly PageSessionKnob[];
  /** The secret-manager rows its steps' requests reference, counted once each. */
  secretManagerReferences?: number;
}

export function resolveExecutionPlaceFromFacts(
  facts: ExecutionPlaceFacts,
  request: ExecutionPlaceRequest,
): ResolvedExecutionPlace {
  const { mqttTransport, preference, inapplicableKnobs, delegationKnobs, secretManagerReferences } = request;
  const mockPlaces = request.kind === 'mock' ? mockPlacesOf(facts) : NO_MOCK_PLACES;
  const input: ExecutionPlaceInput = {
    kind: request.kind,
    ...(mqttTransport !== undefined ? { mqttTransport } : {}),
    ...deviceInputOf(facts),
    ...(mockPlaces.length > 0 ? { mockPlaces } : {}),
    ...(request.kind === 'mock' && serverMocksAddressMissing(facts) ? { serverMocksAddressMissing: true } : {}),
    ...(preference !== undefined ? { preference } : {}),
    ...(inapplicableKnobs !== undefined ? { inapplicableKnobs } : {}),
    ...(delegationKnobs !== undefined ? { delegationKnobs } : {}),
    ...(secretManagerReferences !== undefined ? { secretManagerReferences } : {}),
  };
  const resolved = withTarget(facts, resolveExecutionPlace(input), resolveExecutionPlaceRoster(input));
  const mocksAddress = request.kind === 'mock' ? mocksAddressOf(facts, resolved) : null;
  return mocksAddress !== null ? { ...resolved, mocksAddress } : resolved;
}

/**
 * The one address the place a mock resolved to answers its mocks at,
 * read by that place's own record: a served tab names no target for its
 * one place, and that place stated its address all the same.
 */
function mocksAddressOf(facts: ExecutionPlaceFacts, resolved: ExecutionPlaceResolution): string | null {
  if (resolved.state !== 'ready' || resolved.reason.kind !== 'delegated') return null;
  const backendId = resolved.place === 'desktop-app' ? facts.desktopAppBackendId : (facts.server?.backendId ?? null);
  return backendId !== null ? statedAddress(facts, backendId) : null;
}

/** A workflow's place from the same facts, by the same rule: one place for every step's connection. */
export function resolveWorkflowPlaceFromFacts(
  facts: ExecutionPlaceFacts,
  request: WorkflowPlaceRequest,
): ResolvedExecutionPlace {
  const { preference, delegationKnobs, secretManagerReferences } = request;
  const input: WorkflowPlaceInput = {
    needs: request.needs,
    ...deviceInputOf(facts),
    ...(preference !== undefined ? { preference } : {}),
    ...(delegationKnobs !== undefined ? { delegationKnobs } : {}),
    ...(secretManagerReferences !== undefined ? { secretManagerReferences } : {}),
  };
  return withTarget(facts, resolveWorkflowExecutionPlace(input), resolveWorkflowExecutionPlaceRoster(input));
}

/**
 * What a run reads of a place: where its connections open, ready or
 * not, why, and the target. The picker's rows and the ladder's rung are
 * a page's.
 */
export type WorkflowRunPlace = Pick<ResolvedExecutionPlace, 'place' | 'placeName' | 'state' | 'reason' | 'target'>;

/** The device's facts a run's place rests on — none of the ladder's. */
export type RunPlaceFacts = Omit<ExecutionPlaceFacts, 'desktopAppLaunchable' | 'mockPlaces' | 'mockAddresses'>;

/**
 * A workflow's place for a run that no page stands behind. The desktop
 * app is a place only while its wire is up, so whether it is installed
 * or could be opened — the ladder's facts — never moves this answer.
 */
export function resolveWorkflowRunPlaceFromFacts(
  facts: RunPlaceFacts,
  request: WorkflowPlaceRequest,
): WorkflowRunPlace {
  const { place, placeName, state, reason, target } = resolveWorkflowPlaceFromFacts(
    { ...facts, desktopAppLaunchable: false },
    request,
  );
  return { place, placeName, state, reason, target };
}

/** What the reader takes of the device, whatever is sent. */
function deviceInputOf(
  facts: ExecutionPlaceFacts,
): Pick<
  ExecutionPlaceInput,
  'markers' | 'desktopApp' | 'desktopAppLaunchable' | 'workspaceServer' | 'serverAllowed' | 'serverSendOffered'
> {
  const { server } = facts;
  return {
    markers: facts.markers,
    desktopApp: facts.desktopApp,
    desktopAppLaunchable: facts.desktopAppLaunchable,
    ...(server !== null ? { workspaceServer: { name: server.name, connected: server.connected } } : {}),
    ...(facts.serverAllowed ? {} : { serverAllowed: false }),
    ...(facts.serverSendOffered ? {} : { serverSendOffered: false }),
  };
}

function withTarget(
  facts: ExecutionPlaceFacts,
  resolution: ExecutionPlaceResolution,
  roster: readonly ExecutionPlaceRosterRow[],
): ResolvedExecutionPlace {
  const { markers, server } = facts;
  // The served tab has one place by construction and its seam leases
  // that wire for every send, whatever the frame says: the frame
  // names nothing there (the S4 rule), the server read only names it.
  const serverBackendId = markers.remoteRequestDispatch === null ? (server?.backendId ?? null) : null;
  return { ...resolution, target: targetOf(resolution, facts.desktopAppBackendId, serverBackendId), roster };
}

const NO_MOCK_PLACES: NonNullable<ExecutionPlaceInput['mockPlaces']> = [];

/** The address a backend stated for its mocks on its open wire, or `null`. */
function statedAddress(facts: ExecutionPlaceFacts, backendId: string): string | null {
  return facts.mockAddresses?.[backendId] ?? null;
}

/** Whether a backend's own record said it takes a mock: that it runs
 *  mocks, or the address it answers them at. */
function takesMocks(facts: ExecutionPlaceFacts, backendId: string): boolean {
  return facts.mockPlaces?.[backendId] === true || statedAddress(facts, backendId) !== null;
}

/** Whether the workspace's server said it runs mocks and has no address stated for them. */
function serverMocksAddressMissing(facts: ExecutionPlaceFacts): boolean {
  const { server, mockAddresses } = facts;
  return server !== null && mockAddresses !== undefined && mockAddresses[server.backendId] === null;
}

/** The places of this surface whose own record said it takes a mock —
 *  the desktop app's record, the workspace server's. */
function mockPlacesOf(facts: ExecutionPlaceFacts): NonNullable<ExecutionPlaceInput['mockPlaces']> {
  const { desktopAppBackendId, server } = facts;
  const places = [
    ...(desktopAppBackendId !== null && takesMocks(facts, desktopAppBackendId) ? (['desktop-app'] as const) : []),
    ...(server !== null && takesMocks(facts, server.backendId) ? (['workspace-server'] as const) : []),
  ];
  return places.length > 0 ? places : NO_MOCK_PLACES;
}

/** A place a mock can be started on from this surface. */
export interface MockStartPlace {
  role: ExecutionPlaceRole;
  /** The backend a call names; `null` for the surface's own door. */
  backendId: string | null;
  /** The one address the place answers its mocks at, a path a mock; `null` where a mock answers at a port of its own. */
  mocksAddress: string | null;
}

/**
 * Every place a mock can be started on from this surface now. A mock is
 * read at the one its own Start goes to.
 */
export function mockStartPlacesFromFacts(facts: ExecutionPlaceFacts): readonly MockStartPlace[] {
  const { roster } = resolveExecutionPlaceFromFacts(facts, { kind: 'mock' });
  return roster
    .filter((row) => row.available)
    .map((row) => {
      const place = resolveExecutionPlaceFromFacts(facts, { kind: 'mock', preference: row.role });
      return { role: row.role, backendId: place.target?.backendId ?? null, mocksAddress: place.mocksAddress ?? null };
    });
}

/** The explicit backend a READY delegated send names — its socket
 *  opens on another record of this surface's, the desktop app or the
 *  server; a context send on a remote-dispatch surface rides the
 *  surface's one wire and names nothing. */
function targetOf(
  resolution: ExecutionPlaceResolution,
  desktopAppBackendId: string | null,
  serverBackendId: string | null,
): ExecutionPlaceTarget | null {
  if (resolution.state !== 'ready' || resolution.reason.kind !== 'delegated') return null;
  const backendId = resolution.place === 'desktop-app' ? desktopAppBackendId : serverBackendId;
  return backendId !== null ? { backendId } : null;
}
