/**
 * A workflow header's way to a run its own button cannot stop (the
 * workflow runs plan, Decisions log, S58): the words "Stop in Workflow
 * Status" after the run's phrase. A press asks the shell for the run's
 * Workflow Status row — fronted, brought into view and lit — where the
 * row's own Stop reaches a run of any trigger.
 */

import type { WorkflowRunRecord } from '@openheaders/core/live';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Typography } from 'antd';
import type React from 'react';
import { postWorkflowStatusReveal } from '../../data/workflow-status-reveal';
import type { RunByHand } from './use-run-by-hand';

/**
 * Whether the run a header shows is stopped on its Workflow Status row:
 * it goes, the host stops runs, the header's own button is not its
 * Stop — a schedule's fire, an agent's run, a press in another
 * environment — and its environment has a row. A row is a cache row: a
 * workflow that never passed or failed in an environment has none there.
 */
export function stopsOnStatusRow(
  record: WorkflowRunRecord,
  byHand: Pick<RunByHand, 'stopsHere' | 'stoppableRunId'>,
  rows: readonly { environmentId: string | null }[],
): boolean {
  return (
    record.ended === null &&
    byHand.stopsHere &&
    byHand.stoppableRunId === null &&
    rows.some((row) => row.environmentId === record.environmentId)
  );
}

interface Props {
  workflowUid: string;
  /** The going run's environment — its row's. */
  environmentId: string | null;
}

const StopInStatusLink: React.FC<Props> = ({ workflowUid, environmentId }) => {
  const t = useT();
  return (
    <Typography.Link
      data-testid="wf-header-stop-link"
      style={{ fontSize: 12, flexShrink: 0, whiteSpace: 'nowrap' }}
      onClick={() => postWorkflowStatusReveal({ workflowUid, environmentId })}
    >
      {t('workbench.editors.live.workflow.stopInStatus')}
    </Typography.Link>
  );
};

export default StopInStatusLink;
