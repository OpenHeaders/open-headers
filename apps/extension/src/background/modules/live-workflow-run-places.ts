/**
 * A workflow's place in this worker — for the runs it starts itself, a
 * schedule's fire and a press on a workflow of calls. The worker hands
 * in what only it knows (the surface it is, what its sends honour, the
 * two Settings rows as its store reads them); this module binds the
 * engine's reader of a run's place to the delegating transport a
 * person's Send already rides toward an explicit backend id, and
 * installs both on the chain adapter. The run stays in this worker and
 * keeps its cookie jar; only the connections open at the place. A run
 * that lives in the workbench page resolves its place there, names the
 * backend on each call, and rides the same transport from here.
 */

import { ALLOW_SERVER_EXECUTION_SETTING, EXECUTION_PLACE_SETTING } from '@openheaders/core/execution-place';
import { cookieJarFor } from '@openheaders/oracle/live/request-exec/cookie-jar';
import { createDelegatingRequestTransport } from '@openheaders/oracle/live/request-exec/delegating-transport';
import { resolveWorkflowRunPlace, type WorkflowRunPlaceHost } from '@openheaders/oracle/live/workflow-run-place';
import { delegatedWireFor } from '@openheaders/oracle/sync/client/delegated-wire-client';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';
import { bootstrapSettings } from '@utils/settings-bootstrap';
import { setWorkflowRunPlaces } from './live-chain-adapter';
import { WORKER_PLACE_MARKERS } from './request-executor/place-markers';

const WORKER: WorkflowRunPlaceHost = {
  host: 'extension',
  markers: WORKER_PLACE_MARKERS,
  // The store's own read — policy over the saved value over the default — once it has loaded.
  readSettings: async () => {
    await bootstrapSettings();
    return {
      executionPlace: getSetting(EXECUTION_PLACE_SETTING.key),
      allowServerExecution: getSetting(ALLOW_SERVER_EXECUTION_SETTING.key),
    };
  },
};

export function installWorkflowRunPlaces(): void {
  setWorkflowRunPlaces({
    placeFor: (workspaceId, workflow) => resolveWorkflowRunPlace(WORKER, workspaceId, workflow),
    requestTransportAt: (backendId, workspaceId) =>
      createDelegatingRequestTransport({ wire: delegatedWireFor(backendId), workspaceId, jars: cookieJarFor }),
  });
}
