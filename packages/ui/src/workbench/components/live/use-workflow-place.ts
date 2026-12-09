/**
 * A workflow's place on this device, as its header shows it: where a run
 * of the SAVED workflow opens every step's connection, the picker's rows,
 * and the pick. The rule is the one a run asks (`workflow-run-scope.ts`)
 * — the workflow's own pick over the Settings row, read by core's
 * workflow reader over the device's facts — so the button never shows a
 * place a run would not take.
 *
 * A pick is this device's and is kept at once: it is no part of the
 * workflow, so it is no edit of it and Save has nothing of it to write.
 *
 * What a place away from here is handed is counted over the requests the
 * steps name, each as its own editor counts it: the secret-manager rows
 * their drafts reference, and the cookie jar an HTTP call would have
 * carried from a browser.
 */

import {
  type ExecutionPlacePreference,
  type PageSessionKnob,
  type ResolvedExecutionPlace,
  resolveExecutionPlacePreference,
  resolveWorkflowPlaceFromFacts,
  workflowStepNeeds,
} from '@openheaders/core/execution-place';
import { isCallStep, isListenStep } from '@openheaders/core/live';
import { effectiveSettingsFor } from '@openheaders/core/settings-inheritance';
import type { ExecutionPlaceRole, GraphqlRequest, MqttRequest, Request, WorkflowStep } from '@openheaders/core/types';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { useSecretManagerReferenceCount } from '@openheaders/ui/shared/secret-manager-references';
import { useSettingValue } from '@openheaders/ui/workbench/settings/hooks';
import { useCallback, useMemo } from 'react';
import { useRequestExecutionPlaces } from '../../execution-place/local-place';
import { useExecutionPlaceFacts } from '../../execution-place/useExecutionPlace';
import { draftFromGraphqlRequest } from '../graphql-request-editor/draft';
import { draftFromMqttRequest } from '../mqtt-request-editor/draft';
import { findRequestAncestry, type RequestAncestryInputs, settingsChainOf } from '../request-container/ancestry';
import { draftFromRequest } from '../request-editor/draft';

export interface WorkflowPlace {
  /** Where a run opens its connections, ready or not, with the picker's rows. */
  resolved: ResolvedExecutionPlace;
  /** The workflow's own pick on this device; `auto` = following Settings. */
  preference: ExecutionPlacePreference;
  /** Keep a pick on this device at once; null clears it back to Settings. */
  pick: (role: ExecutionPlaceRole | null) => void;
}

interface StepRequests {
  requests: readonly Request[];
  graphqlRequests: readonly GraphqlRequest[];
  mqttRequests: readonly MqttRequest[];
}

const NO_STEPS: readonly WorkflowStep[] = [];
const NO_KNOBS: readonly PageSessionKnob[] = [];
const COOKIE_JAR: readonly PageSessionKnob[] = ['cookieJar'];

/** The drafts a run would fill in: a Call's request, a Listen's session request. */
function sentDrafts(steps: readonly WorkflowStep[], saved: StepRequests): unknown[] {
  const drafts: unknown[] = [];
  for (const step of steps) {
    if (isCallStep(step)) {
      const http = saved.requests.find((request) => request.uid === step.requestUid);
      const graphql = saved.graphqlRequests.find((request) => request.uid === step.requestUid);
      if (http !== undefined) drafts.push(draftFromRequest(http));
      else if (graphql !== undefined) drafts.push(draftFromGraphqlRequest(graphql));
    } else if (isListenStep(step)) {
      const mqtt = saved.mqttRequests.find((request) => request.uid === step.sessionRequestUid);
      if (mqtt !== undefined) drafts.push(draftFromMqttRequest(mqtt));
    }
  }
  return drafts;
}

/** Whether an HTTP call of the workflow sends the browser's cookies — its own knob, else its chain's. */
function callsCarryCookies(
  steps: readonly WorkflowStep[],
  requests: readonly Request[],
  ancestry: RequestAncestryInputs,
): boolean {
  return steps.some((step) => {
    if (!isCallStep(step)) return false;
    const request = requests.find((each) => each.uid === step.requestUid);
    if (request === undefined) return false;
    const found = findRequestAncestry(ancestry.collectionTrees, ancestry.collections, ancestry.folders, request.uid);
    const chain = found === null ? [] : settingsChainOf(found);
    return effectiveSettingsFor('http', request, chain).settings.credentialsMode === 'include';
  });
}

export function useWorkflowPlace(
  workspaceId: string | null,
  workflow: { uid: string; steps: readonly WorkflowStep[] } | null,
): WorkflowPlace {
  const facts = useExecutionPlaceFacts();
  const places = useRequestExecutionPlaces(workspaceId);
  const globalPlace = useSettingValue('requests.executionPlace');
  const { requests, graphqlRequests, mqttRequests, collectionTrees, collections, folders } = useRequests();
  const uid = workflow?.uid ?? null;
  const steps = workflow?.steps ?? NO_STEPS;

  const drafts = useMemo(
    () => sentDrafts(steps, { requests, graphqlRequests, mqttRequests }),
    [steps, requests, graphqlRequests, mqttRequests],
  );
  const secretManagerReferences = useSecretManagerReferenceCount(drafts);
  // The browser's cookie store rides this surface's own fetch alone; a node runtime's jar travels with the send.
  const browserRuntime = facts.markers.requestRuntime !== 'node';
  const delegationKnobs = useMemo(
    () =>
      browserRuntime && callsCarryCookies(steps, requests, { collectionTrees, collections, folders })
        ? COOKIE_JAR
        : NO_KNOBS,
    [browserRuntime, steps, requests, collectionTrees, collections, folders],
  );

  const own = uid === null ? undefined : places.placeOf(uid);
  const resolved = useMemo(
    () =>
      resolveWorkflowPlaceFromFacts(facts, {
        needs: workflowStepNeeds({ steps }, (requestUid) => mqttRequests.find((each) => each.uid === requestUid)?.url),
        preference: resolveExecutionPlacePreference(own, globalPlace),
        delegationKnobs,
        secretManagerReferences,
      }),
    [facts, steps, mqttRequests, own, globalPlace, delegationKnobs, secretManagerReferences],
  );

  const { setPlace } = places;
  const pick = useCallback(
    (role: ExecutionPlaceRole | null) => {
      if (uid !== null) void setPlace(uid, role ?? undefined);
    },
    [uid, setPlace],
  );

  return useMemo(() => ({ resolved, preference: own ?? 'auto', pick }), [resolved, own, pick]);
}
