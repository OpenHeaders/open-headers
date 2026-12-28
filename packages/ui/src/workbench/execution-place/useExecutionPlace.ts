/**
 * useExecutionPlace — the live wrapper over {@link resolveExecutionPlace}:
 * `useExecutionPlaceFacts` reads the capability markers once per render,
 * the desktop app's companion state through the ONE shared derivation
 * (`useDesktopCompanion` — the status row's), the workspace's server
 * through `useWorkspaceServer` and what the person is offered there
 * through `usePlaceOffers`; the pure reader over those facts
 * (core's `execution-place`) takes the per-editor transport facts and
 * the resolved preference (the per-send pick today; the settings layers
 * fold in beneath it) and names the send's TARGET beside the resolution.
 */

import { getCapability } from '@openheaders/core/capabilities';
import {
  type ExecutionPlaceFacts,
  type ExecutionPlaceMarkers,
  type ExecutionPlaceRequest,
  type ResolvedExecutionPlace,
  resolveExecutionPlaceFromFacts,
} from '@openheaders/core/execution-place';
import { desktopAppRecord, useBackends } from '@openheaders/ui/shared/backend';
import { useBackendMockAddresses } from '@openheaders/ui/shared/hooks/useBackendMockAddresses';
import { useBackendMockPlaces } from '@openheaders/ui/shared/hooks/useBackendMockPlaces';
import { getCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { useDesktopCompanion } from '@openheaders/ui/shared/status';
import { useSettingValue } from '@openheaders/ui/workbench/settings/hooks';
import { useMemo } from 'react';
import { usePlaceOffers } from '../offers/usePlaceOffers';
import { useWorkspaceServer } from './useWorkspaceServer';

export type UseExecutionPlaceInput = ExecutionPlaceRequest;
export type UseExecutionPlaceResult = ResolvedExecutionPlace;

function readMarkers(): ExecutionPlaceMarkers {
  return {
    requestRuntime: getCapability('requestRuntime')?.() ?? 'browser',
    remoteRequestDispatch: getCapability('remoteRequestDispatch')?.() ?? null,
    wsPageSession: getCapability('wsPageSession')?.() ?? false,
    mqttPageSession: getCapability('mqttPageSession')?.() ?? false,
    delegatedRequestDispatch: getCapability('delegatedRequestDispatch')?.() ?? false,
    delegatedSessionDispatch: getCapability('delegatedSessionDispatch')?.() ?? false,
    delegatedGrpcDispatch: getCapability('delegatedGrpcDispatch')?.() ?? false,
    mockRunner: getCapability('mockRunner')?.() ?? false,
    delegatedMockDispatch: getCapability('delegatedMockDispatch')?.() ?? false,
  };
}

/** The device's place facts, live — one identity until a fact changes. */
export function useExecutionPlaceFacts(): ExecutionPlaceFacts {
  const { state: desktopApp, launchable } = useDesktopCompanion();
  const backends = useBackends();
  const desktopAppBackendId = desktopAppRecord(getCurrentHost(), backends)?.id ?? null;
  const server = useWorkspaceServer();
  // This device's own consent for a server place — the one switch
  // under Settings › API Requests; false withholds the server leg
  // from every send on this device.
  const serverAllowed = useSettingValue('requests.allowServerExecution');
  const { serverSend: serverSendOffered } = usePlaceOffers();
  const {
    requestRuntime,
    remoteRequestDispatch,
    wsPageSession,
    mqttPageSession,
    delegatedRequestDispatch,
    delegatedSessionDispatch,
    delegatedGrpcDispatch,
    mockRunner,
    delegatedMockDispatch,
  } = readMarkers();
  // The places' own word about mocks — that they run them, and a
  // server's address for them — read only where this surface's Start
  // could hand one a mock.
  const mockPlaces = useBackendMockPlaces(delegatedMockDispatch === true);
  const mockAddresses = useBackendMockAddresses(delegatedMockDispatch === true);
  return useMemo(
    () => ({
      markers: {
        requestRuntime,
        remoteRequestDispatch,
        wsPageSession,
        mqttPageSession,
        delegatedRequestDispatch,
        delegatedSessionDispatch,
        delegatedGrpcDispatch,
        mockRunner,
        delegatedMockDispatch,
      },
      desktopApp,
      desktopAppLaunchable: launchable,
      desktopAppBackendId,
      server,
      serverAllowed,
      serverSendOffered,
      mockPlaces,
      mockAddresses,
    }),
    [
      requestRuntime,
      remoteRequestDispatch,
      wsPageSession,
      mqttPageSession,
      delegatedRequestDispatch,
      delegatedSessionDispatch,
      delegatedGrpcDispatch,
      mockRunner,
      delegatedMockDispatch,
      desktopApp,
      launchable,
      desktopAppBackendId,
      server,
      serverAllowed,
      serverSendOffered,
      mockPlaces,
      mockAddresses,
    ],
  );
}

export function useExecutionPlace({
  kind,
  mqttTransport,
  inapplicableKnobs,
  preference,
  delegationKnobs,
  secretManagerReferences,
}: UseExecutionPlaceInput): UseExecutionPlaceResult {
  const facts = useExecutionPlaceFacts();
  return useMemo(
    () =>
      resolveExecutionPlaceFromFacts(facts, {
        kind,
        ...(mqttTransport !== undefined ? { mqttTransport } : {}),
        ...(inapplicableKnobs !== undefined ? { inapplicableKnobs } : {}),
        ...(preference !== undefined ? { preference } : {}),
        ...(delegationKnobs !== undefined ? { delegationKnobs } : {}),
        ...(secretManagerReferences !== undefined ? { secretManagerReferences } : {}),
      }),
    [facts, kind, mqttTransport, inapplicableKnobs, preference, delegationKnobs, secretManagerReferences],
  );
}
