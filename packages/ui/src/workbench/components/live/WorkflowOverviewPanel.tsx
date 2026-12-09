/**
 * WorkflowOverviewPanel — the workflow view's docked panel while no step
 * is selected (the workflows redesign, Workflow panel): the workflow as
 * a whole, one scrolling page of cards: its last run, what needs a look,
 * its steps in run order, its captures, how each environment stands, its
 * settings, and last its description. The workflow's name and when it
 * runs are its tab's header's to say (the workflow runs plan, Decisions
 * log, S39 and S42).
 *
 * A saved workflow where it runs has a second page, History, the runs
 * this page saw: the panel's head is then its row of two tabs, a run
 * pressed in History is the one the whole view draws, and History's
 * Clear view has it draw none. A workflow with one page has no head.
 *
 * Drawn at the step panel's sizes, as the whole workflow view is.
 */

import type { LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import { type DraftWorkflow, isKnownStep, isWorkflowSchedulePaused, runVerdict } from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { ConfigProvider } from 'antd';
import type React from 'react';
import { captureUsesOf } from './capture-uses';
import DescriptionCard from './DescriptionCard';
import { addPickedStep } from './graph-edit';
import type { OverviewStepFacts } from './StepOverviewRow';
import type { StepPick } from './step-picker';
import {
  actionOfStep,
  doesOfStep,
  markOfStep,
  protocolOfStep,
  runRowDisplayOfStep,
  STEP_KIND_WORD,
  type StepMarkSources,
} from './step-facts';
import { usePanelSizes } from './use-panel-sizes';
import { useSchedulePausedBy } from './use-schedule-paused-by';
import { useStepRequests } from './use-step-requests';
import { useWaitClock } from './use-wait-clock';
import type { WorkflowFormModel } from './use-workflow-form-model';
import type { KeptWorkflowRun } from '../../data/workflow-run-store';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import type { ShownWorkflowRun } from './use-workflow-run';
import WorkflowAttentionCard, { type AttentionPhase, needsAttention } from './WorkflowAttentionCard';
import WorkflowCapturesCard, { type OverviewCapture } from './WorkflowCapturesCard';
import WorkflowEnvironmentsCard from './WorkflowEnvironmentsCard';
import WorkflowHistoryCard from './WorkflowHistoryCard';
import WorkflowLastRunCard from './WorkflowLastRunCard';
import WorkflowSettingsCard from './WorkflowSettingsCard';
import WorkflowStepsCard from './WorkflowStepsCard';

/** The pages of the workflow's panel. */
export type WorkflowPanelTab = 'overview' | 'history';

interface Props {
  draft: DraftWorkflow;
  setDraft: (next: DraftWorkflow) => void;
  model: WorkflowFormModel;
  /** The workflow is read-only here: every control is off but the Enabled switch. */
  readOnly: boolean;
  onSelectStep: (stepUid: string) => void;
  /** A row that says the last run left its step wrong was pressed: the step opens on its Last run. */
  onOpenStepRun: (stepUid: string) => void;
  /** The Steps card's picker added a step: it takes the panel. */
  onStepAdded: (stepUid: string) => void;
  /** The page the panel is on. A workflow with no History is on its Overview, whatever this says. */
  tab: WorkflowPanelTab;
  onTabChange: (tab: WorkflowPanelTab) => void;
  /** The saved workflow on a surface that runs workflows — absent where there is no run to show. */
  workflow?: LiveWorkflow;
  /** The run the view draws. */
  run?: ShownWorkflowRun | null;
  /** The workflow's runs this page saw, the newest first — what its History lists. */
  keptRuns: readonly KeptWorkflowRun[];
  /** A run of the History was pressed: the view draws it. */
  onPickRun: (runId: string) => void;
  /** Clear view was pressed: the view draws no run — `null` while it draws none that has ended. */
  onClearRun: (() => void) | null;
  /** The active environment's cache row: how the last run left each step while no run is kept. */
  cacheRun?: LiveWorkflowRunSnapshot | null;
  /** Every environment's cache row of the workflow — absent for a draft never saved, which has run nowhere. */
  runs?: LiveWorkflowRunSnapshot[];
  /** How many live variables read the workflow. */
  boundCount?: number;
}

const WorkflowOverviewPanel: React.FC<Props> = ({
  draft,
  setDraft,
  model,
  readOnly,
  onSelectStep,
  onOpenStepRun,
  onStepAdded,
  tab,
  onTabChange,
  workflow,
  run,
  keptRuns,
  onPickRun,
  onClearRun,
  cacheRun,
  runs,
  boundCount = 0,
}) => {
  const t = useT();
  const { fontSize, theme: sizes } = usePanelSizes();
  const stepRequests = useStepRequests();
  const now = useWaitClock(run?.record ?? null);
  const editingWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const schedulePausedBy = useSchedulePausedBy(editingWorkspaceId, workflow?.uid);

  const hasHistory = workflow !== undefined;
  const page: WorkflowPanelTab = hasHistory ? tab : 'overview';

  const markSources: StepMarkSources = { run, cacheRun, now };
  const stepsInLayer = new Map<number, number>();
  for (const layer of model.stepLayers) stepsInLayer.set(layer, (stepsInLayer.get(layer) ?? 0) + 1);
  const steps: OverviewStepFacts[] = draft.steps.map((step, index) => {
    const mark = markOfStep(step, markSources, t);
    const display = runRowDisplayOfStep(step, markSources, t);
    const action = actionOfStep(step);
    const sub =
      display !== undefined
        ? display.sub
        : mark.detail !== undefined
          ? { text: mark.detail, tone: 'danger' as const }
          : undefined;
    return {
      id: step.id,
      uid: step.uid,
      mark,
      protocol: protocolOfStep(step, draft.steps, stepRequests),
      kind: action !== undefined ? t(STEP_KIND_WORD[action]) : isKnownStep(step) ? '' : step.action,
      result: mark.text,
      does: doesOfStep(step, draft.steps, stepRequests, t),
      ...(sub !== undefined ? { sub } : {}),
      beside: (stepsInLayer.get(model.stepLayers[index]) ?? 0) > 1,
    };
  });

  // Who reads what: every step's uses of the others' captures, read once for the panel.
  const usesByStep = draft.steps.map((step) => captureUsesOf(step, stepRequests));
  const captures: OverviewCapture[] = draft.steps.flatMap((step, index) =>
    isKnownStep(step)
      ? step.captures.map((capture) => ({
          stepId: step.id,
          name: capture.name,
          readers: draft.steps
            .filter(
              (_, at) =>
                at !== index &&
                usesByStep[at].some((use) => use.stepId === step.id && use.captureName === capture.name),
            )
            .map((reader) => reader.id),
        }))
      : [],
  );

  const ran = run != null || cacheRun != null;
  const attentionPhase: AttentionPhase = !ran
    ? 'never-run'
    : run != null && runVerdict(run.record) === 'running'
      ? 'running'
      : 'done';
  const tabs: Array<{ id: WorkflowPanelTab; label: string; count?: number }> = [
    { id: 'overview', label: t('workbench.editors.live.panel.tabOverview') },
    { id: 'history', label: t('workbench.editors.live.panel.tabHistory'), count: keptRuns.length },
  ];

  const openStep = (stepUid: string) => {
    const row = steps.find((step) => step.uid === stepUid);
    if (row !== undefined && needsAttention(row.mark.kind)) onOpenStepRun(stepUid);
    else onSelectStep(stepUid);
  };

  const handleAddStep = (pick: StepPick) => {
    const added = addPickedStep(draft, pick);
    setDraft(added.draft);
    onStepAdded(added.stepUid);
  };

  return (
    <ConfigProvider componentSize="small" theme={sizes}>
      <div className="oh-wf-step-panel" style={{ fontSize }}>
        {hasHistory && (
          <div className="oh-wf-step-head oh-wf-step-head--tabs">
            <div className="oh-wf-tabs" role="tablist">
              {tabs.map(({ id, label, count }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  className="oh-wf-tab"
                  aria-selected={page === id}
                  data-testid={`wf-panel-tab-${id}`}
                  onClick={() => onTabChange(id)}
                >
                  {label}
                  {count !== undefined && (
                    <span className="oh-wf-tab-count" data-testid="wf-history-count">
                      {count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="oh-persistent-scroll" style={{ flex: 1, minHeight: 0 }}>
          <ConfigProvider componentDisabled={readOnly}>
            {page === 'history' ? (
              <div className="oh-wf-panel-body">
                <WorkflowHistoryCard
                  runs={keptRuns}
                  shownRunId={run != null && !run.refused ? run.record.runId : null}
                  onPick={onPickRun}
                  onClear={onClearRun}
                />
              </div>
            ) : (
              <div className="oh-wf-panel-body">
                {workflow !== undefined && <WorkflowLastRunCard run={run ?? null} />}
                {(workflow !== undefined || model.workflowLevelErrors.length > 0) && (
                  <WorkflowAttentionCard
                    steps={steps}
                    issues={model.workflowLevelErrors}
                    phase={attentionPhase}
                    onOpen={openStep}
                  />
                )}
                <WorkflowStepsCard
                  steps={steps}
                  readOnly={readOnly}
                  onOpen={openStep}
                  onMove={model.moveStep}
                  stepChoices={model.stepChoices}
                  onAdd={handleAddStep}
                />
                <WorkflowCapturesCard captures={captures} />
                {runs !== undefined && (
                  <WorkflowEnvironmentsCard
                    runs={runs}
                    refresh={draft.refresh}
                    boundCount={boundCount}
                    schedulePaused={workflow !== undefined && isWorkflowSchedulePaused(workflow)}
                    schedulePausedAt={workflow?.schedulePausedAt}
                    schedulePausedBy={schedulePausedBy}
                  />
                )}
                <WorkflowSettingsCard
                  enabled={draft.enabled}
                  onEnabledChange={(enabled) => setDraft({ ...draft, enabled })}
                  waitBetweenCallsMs={draft.waitBetweenCallsMs}
                  onWaitBetweenCallsChange={(waitBetweenCallsMs) => setDraft({ ...draft, waitBetweenCallsMs })}
                />
                <DescriptionCard
                  testId="wf-description"
                  fold="workflowDescription"
                  value={draft.description}
                  onChange={(description) => setDraft({ ...draft, description })}
                  fieldPath={LIVE_WORKFLOW_FIELD.description}
                />
              </div>
            )}
          </ConfigProvider>
        </div>
      </div>
    </ConfigProvider>
  );
};

export default WorkflowOverviewPanel;
