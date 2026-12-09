/**
 * WorkflowHistoryCard — a workflow's History (the workflows redesign,
 * Workflow panel): the runs of the workflow this page saw, the newest
 * first. A row says when the run began and in which environment, how it
 * ended, how its steps ended, how long it took and what started it. A
 * press of a row draws that run on the whole view; the run the view
 * draws is the highlighted one. Clear view, at the head's right, has
 * the view draw none.
 *
 * Built from the page's kept runs alone: a run this page did not see is
 * not listed, and a reload empties the list.
 */

import { runVerdict } from '@openheaders/core/live';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { Button } from 'antd';
import type React from 'react';
import type { KeptWorkflowRun } from '../../data/workflow-run-store';
import { formatDurationRolled } from '../request-editor/response/response-meta';
import { describeRunSteps, describeRunVerdict, formatRunWhen, RUN_TRIGGER_WORD } from './run-display';
import { STEP_MARK_INK } from './StepGlyph';
import { useEnvironmentName } from './use-environment-name';
import WorkflowCard from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';

/** A cell with nothing to say. */
const NONE = '—';

interface Props {
  /** The workflow's kept runs, the newest first. */
  runs: readonly KeptWorkflowRun[];
  /** The run the view draws, by its id. */
  shownRunId: string | null;
  onPick: (runId: string) => void;
  /** Has the view draw no run — `null` while it draws none that has ended. */
  onClear: (() => void) | null;
}

const WorkflowHistoryCard: React.FC<Props> = ({ runs, shownRunId, onPick, onClear }) => {
  const { locale, t } = useLocale();
  const environmentName = useEnvironmentName();
  const info = workflowSectionInfo(t, 'runs');
  // What the view draws is no edit: the action stays on where the workflow is read-only.
  const clearView = onClear !== null && (
    <Button type="link" disabled={false} data-testid="wf-history-clear" onClick={onClear}>
      {t('workbench.editors.live.history.clearView')}
    </Button>
  );

  if (runs.length === 0) {
    return (
      <WorkflowCard
        testId="wf-history"
        title={info.title}
        info={info}
        extra={clearView}
        line={
          <span data-testid="wf-history-empty">
            {t('workbench.editors.live.run.empty', { button: t('workbench.editors.live.workflow.run') })}
          </span>
        }
      />
    );
  }

  const now = Date.now();
  return (
    <WorkflowCard
      testId="wf-history"
      title={info.title}
      info={info}
      extra={clearView}
      footer={t('workbench.editors.live.history.shownNote')}
    >
      <div className="oh-wf-card-columns oh-wf-history-grid">
        <span>{t('workbench.editors.live.history.colWhen')}</span>
        <span>{t('workbench.editors.live.history.colResult')}</span>
        <span>{t('workbench.editors.live.overview.stepsTitle')}</span>
        <span>{t('workbench.editors.live.lastRun.duration')}</span>
        <span>{t('workbench.editors.live.history.colTrigger')}</span>
      </div>
      {runs.map(({ record }) => {
        const verdict = runVerdict(record);
        const going = record.ended === null;
        const shown = record.runId === shownRunId;
        return (
          <button
            key={record.runId}
            type="button"
            className="oh-wf-card-row oh-wf-history-grid oh-wf-history-row"
            data-testid={`wf-history-row-${record.runId}`}
            data-run-verdict={verdict}
            data-shown={shown ? 'true' : undefined}
            aria-current={shown ? 'true' : undefined}
            onClick={() => onPick(record.runId)}
          >
            <span className="oh-wf-history-when">
              <span className="oh-wf-mini-name">
                {going ? t('workbench.editors.live.history.now') : formatRunWhen(record.startedAt, now, locale)}
              </span>
              <span className="oh-wf-history-environment">{environmentName(record.environmentId)}</span>
            </span>
            <span className="oh-wf-history-result" style={{ color: STEP_MARK_INK[verdict] }}>
              {describeRunVerdict(verdict, t)}
            </span>
            <span className="oh-wf-history-steps">{describeRunSteps(record, t)}</span>
            <span className="oh-wf-history-cell">
              {record.ended === null || verdict === 'cannot-run'
                ? NONE
                : formatDurationRolled(record.ended.durationMs)}
            </span>
            <span className="oh-wf-history-cell">
              {record.trigger === undefined ? NONE : t(RUN_TRIGGER_WORD[record.trigger])}
            </span>
          </button>
        );
      })}
    </WorkflowCard>
  );
};

export default WorkflowHistoryCard;
