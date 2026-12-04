/**
 * useWorkbenchStores — the stores this page keeps for as long as it
 * lives, started by the shell so a run or a running mock is seen
 * whether or not its tab is open.
 */

import { useEffect } from 'react';
import { useWatchRunningMocks } from '../components/mock/use-running-mocks';
import { installMockCallsStore } from '../data/mock-calls-store';
import { installMockStateStore } from '../data/mock-state-store';
import { installRunningMocksStore } from '../data/running-mocks-store';
import { installWorkflowRunStore } from '../data/workflow-run-store';

export function useWorkbenchStores(workspaceId: string | null): void {
  // Each workflow's last run, kept from its step events for as long as
  // this page lives — started here so a run is seen whether or not its
  // workflow's tab is open.
  useEffect(() => installWorkflowRunStore(), []);

  // What runs in the shown workspace, read where a place can be asked
  // and again whenever the engine says its list changed — so a mock's
  // row and tab show it running whether or not its tab is open.
  useEffect(() => installRunningMocksStore(), []);
  useWatchRunningMocks(workspaceId);

  // The calls of the mocks whose tabs are open, read again when the
  // engine tells of a call or of a change to what runs.
  useEffect(() => installMockCallsStore(), []);

  // The lists of a running mock whose State tab is shown, read again
  // when the engine tells of a call to it or of a change to what runs.
  useEffect(() => installMockStateStore(), []);
}
