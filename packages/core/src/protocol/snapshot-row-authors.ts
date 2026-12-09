/**
 * A snapshot whose rows say nothing of who their fields are by.
 *
 * A row's authors are user ids; the names behind them live in the
 * people record, which the server alone writes. Where a snapshot goes
 * without that record — the public copy, and a workspace's duplicate,
 * which is its maker's own fresh work — the ids go too, so an id never
 * travels where its name cannot. The wire path does not pass here: a
 * joining host is sent each row's authors as the sender holds them.
 */

import type { WorkspaceSnapshot } from './snapshot';
import type { SyncAuthoredPostState } from './sync-bridge';

function rowWithoutAuthors<R extends SyncAuthoredPostState>(row: R): Omit<R, 'authors'> {
  const { authors: _authors, ...rest } = row;
  return rest;
}

function withoutAuthors<R extends SyncAuthoredPostState>(rows: readonly R[]): Array<Omit<R, 'authors'>> {
  return rows.map(rowWithoutAuthors);
}

/**
 * Return a copy of `snapshot` with the authors taken off every row.
 * Pure; the input is not mutated.
 *
 * Every row key is named, and nothing is spread: a kind added to
 * {@link WorkspaceSnapshot} does not type-check here until it is listed.
 */
export function redactSnapshotRowAuthors(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  return {
    schemaVersion: snapshot.schemaVersion,
    workspaceId: snapshot.workspaceId,
    takenAtHlc: snapshot.takenAtHlc,
    rules: withoutAuthors(snapshot.rules),
    environments: withoutAuthors(snapshot.environments),
    collections: withoutAuthors(snapshot.collections),
    workspaceVariables: withoutAuthors(snapshot.workspaceVariables),
    vault: withoutAuthors(snapshot.vault),
    trustedRoots: withoutAuthors(snapshot.trustedRoots),
    specRules: withoutAuthors(snapshot.specRules),
    workspaceRoots: withoutAuthors(snapshot.workspaceRoots),
    people: withoutAuthors(snapshot.people),
    folders: withoutAuthors(snapshot.folders),
    requests: withoutAuthors(snapshot.requests),
    requestCollections: withoutAuthors(snapshot.requestCollections),
    requestFolders: withoutAuthors(snapshot.requestFolders),
    grpcRequests: withoutAuthors(snapshot.grpcRequests),
    websocketRequests: withoutAuthors(snapshot.websocketRequests),
    mqttRequests: withoutAuthors(snapshot.mqttRequests),
    graphqlRequests: withoutAuthors(snapshot.graphqlRequests),
    responseExamples: withoutAuthors(snapshot.responseExamples),
    grpcResponseExamples: withoutAuthors(snapshot.grpcResponseExamples),
    wsResponseExamples: withoutAuthors(snapshot.wsResponseExamples),
    mqttResponseExamples: withoutAuthors(snapshot.mqttResponseExamples),
    scriptPackages: withoutAuthors(snapshot.scriptPackages),
    specs: withoutAuthors(snapshot.specs),
    mocks: withoutAuthors(snapshot.mocks),
    templates: withoutAuthors(snapshot.templates),
    templateCollections: withoutAuthors(snapshot.templateCollections),
    templateFolders: withoutAuthors(snapshot.templateFolders),
    liveVariables: withoutAuthors(snapshot.liveVariables),
    liveWorkflows: withoutAuthors(snapshot.liveWorkflows),
    liveValues: withoutAuthors(snapshot.liveValues),
    liveFallbackPriority: withoutAuthors(snapshot.liveFallbackPriority),
    oauthBundles: withoutAuthors(snapshot.oauthBundles),
    pauseMarkers: withoutAuthors(snapshot.pauseMarkers),
    layoutState: withoutAuthors(snapshot.layoutState),
    files: withoutAuthors(snapshot.files),
  };
}
