/**
 * LiveWorkflowEditor — tab body for editing one LiveWorkflow OR drafting
 * a new one.
 *
 * Edit mode (`mode: 'edit'`):
 *   Controlled by a local draft; commits via `updateLiveWorkflow`,
 *   which routes through the sync engine's per-(field) LWW oracle
 *   (sync engine §6.3). On external commit while the editor is clean,
 *   the draft re-primes from the new persisted state; while dirty the
 *   user's typing is preserved and LWW resolves at save time. The
 *   workflow's panel says how each environment stands.
 *
 * The draft's edits can be undone and redone in both modes
 * (`useDraftHistory`): the history is the tab's, a save keeps it, and a
 * draft replaced from outside the user's edits empties it. A node moved
 * on the graph is an entry of the same history (`useArrangedDraft`),
 * and its place is this device's (`useKeptNodePlaces`), never the
 * workflow's: a move saves nothing and leaves the workflow as saved as
 * it was. A draft's places are kept under the workflow it becomes.
 *
 * Create mode (`mode: 'create'`):
 *   No `workflowUid` until save. Local-only draft; Save creates the
 *   workflow via `createLiveWorkflow` and calls `onCreated` so the host
 *   can replace the draft tab with a fresh edit tab. Optional `seedSteps`
 *   preseeds the draft's steps in declared order (one from the Request
 *   editor's "Use response in workflow" action, many from the request
 *   tree's "Create Workflow…" picker). With none the draft holds no step
 *   and the graph offers the ways to begin; a save waits for the first
 *   one. It has run nowhere; Run is in view and off, with an (i) that
 *   says a save comes first.
 *
 * The header is the screen's toolbar in both modes (the workflows
 * redesign, Screen layout): after the name one phrase for the run the
 * view shows, then the schedule in a word — a press lists the kinds
 * of schedule and sets one in place — and Run. A going run that Run's
 * own Stop does not reach has, after its phrase, the words that lead
 * to its Workflow Status row.
 *
 * After Save, where Run can run the workflow, the place button says
 * where a run opens its connections on this device ("Run workflow on",
 * `use-workflow-place.ts`): a pick is this device's, kept at once, and
 * no edit of the workflow. While that place is not ready Run is off
 * under the hint that opens the picker — a run is never sent from here
 * instead.
 *
 * Run, its Stop and the place button are drawn only for who may run a
 * workflow, and the schedule's Pause is listed only for who may pause
 * one: the tab's opener hands in both answers.
 *
 * A workflow that holds a step of an action the model does not know
 * (the workflow runs plan, Laws) opens read-only in edit mode: one
 * banner says why, the form and the graph take no edit, Run is off,
 * and Save writes the Enabled switch alone — it can still be switched
 * off. A workflow that holds a session step is edited on every surface
 * and run where the host runs session steps (the workflow runs plan,
 * Decisions log, S16); elsewhere its Run is off, with an (i) that
 * says where it runs.
 *
 * Phase I responsibilities (both modes):
 *   - Runs `validateWorkflowShape` against the draft on every change
 *     so per-step inline errors (cycle, unknown dep, unreachable
 *     gate/priority ref, unknown capture) render without a save attempt.
 *   - Threads dependency-layout metadata (`buildDependencyRows`) into
 *     each step editor for indented-tree visualization.
 *   - Surfaces workflow-level structural errors (no-root-step,
 *     depends-on-cycle) as a dedicated alert near the step list.
 *   - Renders the disabled "Run independent steps in parallel" toggle
 *     per the show-but-disable catalog.
 */

import { CaretRightOutlined, LoadingOutlined } from '@ant-design/icons';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useLiveWorkflowCache } from '@openheaders/ui/shared/hooks/readers/useLiveCache';
import { useLiveVariables } from '@openheaders/ui/shared/hooks/readers/useLiveVariables';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import {
  type DraftWorkflow,
  draftFromWorkflow as draftFromWorkflowCore,
  isWorkflowComplete,
  isWorkflowSchedulePaused,
  planLiveVariableReconcile,
  stripDraftSteps,
  workflowNeedsUpdate,
} from '@openheaders/core/live';
import { canonicalJson, LIVE_WORKFLOW_ENTITY_TYPE } from '@openheaders/core/sync';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityScopeProvider, useSetActiveFieldFocus } from '@openheaders/ui/shared/awareness';
import { EntityConflictBanner, EntityConflictDialog, hasDialogOnlyConflict } from '@openheaders/ui/shared/conflicts';
import { handedItemOf, useEditorShell, useReprime } from '@openheaders/ui/shared/editor-shell';
import { useLiveWorkflowConflictResolution } from './use-live-workflow-conflict-resolution';
import { applyLiveWorkflowPublish } from '@openheaders/ui/shared/sync/live-workflow-write-client';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useSchedulePause } from './use-schedule-pause';
import { useSchedulePausedBy } from './use-schedule-paused-by';
import type { WorkflowSeedStep } from '../../types';
import type { LiveWorkflow } from '@openheaders/core/types';
import { Alert, App, Button, Tag, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { executionPlaceCopy, type WorkflowPlaceSubject } from '../../execution-place/execution-place-copy';
import ExecutionPlaceControl from '../../execution-place/ExecutionPlaceControl';
import { PlaceRequiredHint } from '../../execution-place/PlaceRequiredHint';
import EditorHeader from '../shell/EditorHeader';
import { readFieldPath } from '@openheaders/ui/shared/awareness/field-path';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { classifyRun, pickActiveRun, statusColor } from './live-display';
import {
  canRunWorkflowHere,
  RunUnavailableInfo,
  SaveToRunInfo,
  SessionRunElsewhereInfo,
  sessionRunsElsewhere,
  workflowRunsHere,
} from './run-availability';
import { describeRunStatus } from './run-display';
import ScheduleDropdown from './ScheduleDropdown';
import { firstStepWithNothingPicked } from './step-action';
import type { StepRequestOpeners } from './step-facts';
import StopInStatusLink, { stopsOnStatusRow } from './StopInStatusLink';
import { useArrangedDraft } from './use-arranged-draft';
import { keepNodePlaces, useKeptNodePlaces } from './use-kept-node-places';
import { useRunByHand } from './use-run-by-hand';
import { useWorkflowPlace } from './use-workflow-place';
import { useShownWorkflowRun } from './use-workflow-run';
import { stageSeedSteps } from './workflow-seed';
import WorkflowStopButton, { heldLabel } from './WorkflowStopButton';
import WorkflowView from './WorkflowView';

const { Text, Title } = Typography;

// ── Draft shape + helpers ──────────────────────────────────────────
//
// Draft types + reconcile planner live in `@openheaders/core/live/
// editor-draft.ts` (platform-agnostic, unit-tested). Here we just
// alias the core `DraftWorkflow` → `Draft` to match the existing
// component-local variable names, and keep local `fingerprint` /
// `emptyDraft` thin wrappers.

type Draft = DraftWorkflow;

function fingerprint(d: Draft): string {
  // Include exposure fields so editing the switch or the live-name
  // flips isDirty correctly. Everything in the draft is user-editable
  // state, so a full JSON dump is the simplest correct fingerprint.
  // Canonical (recursively key-sorted) because chrome.storage
  // alphabetizes object keys on round-trip while form-built objects
  // (retry, gate clauses, priorityFrom) carry edit-insertion order —
  // a plain stringify would keep the editor dirty after its own save.
  return canonicalJson(d);
}

function emptyDraft(seedSteps?: readonly WorkflowSeedStep[]): Draft {
  // No seeds = no step: the graph offers the ways to begin. One step per
  // seed otherwise (tree order), a call with its whole response captured.
  const blank: Draft = {
    name: '',
    description: '',
    steps: [],
    refresh: { kind: 'manual' },
    enabled: true,
    waitBetweenCallsMs: 0,
  };
  return seedSteps && seedSteps.length > 0 ? stageSeedSteps(blank, seedSteps, { captureBody: true }) : blank;
}

// Re-aliased to match existing component call sites.
const draftFromWorkflow = draftFromWorkflowCore;

/** The place button's words on this header are a workflow's. */
const WORKFLOW_SUBJECT: WorkflowPlaceSubject = { kind: 'workflow' };

const handedWorkflow = handedItemOf(LIVE_WORKFLOW_ENTITY_TYPE);

// ── The header's Run (both modes) ──────────────────────────────────

/** `stopWord`: the word of the Stop this Run turns into, where the host stops a run — the button holds its width. */
const RunButton: React.FC<{ disabled: boolean; running?: boolean; onRun?: () => void; stopWord?: string }> = ({
  disabled,
  running = false,
  onRun,
  stopWord,
}) => {
  const t = useT();
  const word = t('workbench.editors.live.workflow.run');
  return (
    <Button
      size="small"
      type="primary"
      data-testid="wf-run"
      icon={running ? <LoadingOutlined /> : <CaretRightOutlined />}
      disabled={disabled}
      onClick={onRun}
    >
      {stopWord === undefined ? word : <span {...heldLabel('run', stopWord)}>{word}</span>}
    </Button>
  );
};

// ── Props (discriminated union) ────────────────────────────────────

interface EditProps {
  mode: 'edit';
  workflowUid: string;
  /**
   * Optional pending seed steps — applied once to the initial draft
   * (after the workflow loads) so the editor opens with the requests
   * staged as new steps, in declared order. The persisted fingerprint
   * is computed from the unmodified workflow so `isDirty` flips true
   * immediately and the user can review + Save. Consumed exactly once
   * per tab mount.
   */
  seedSteps?: WorkflowSeedStep[];
  /** Run and the place button are drawn only for who may run a workflow. */
  mayRun: boolean;
  /** The Stop a Run turns into, and the way to one on a Workflow Status row, are drawn only for who may stop a run. */
  mayStop: boolean;
  /** The schedule's Pause and Resume are listed only for who may pause one. */
  mayPauseSchedule: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
  /** What opens a request's own tab — a step's panel opens the request the step names. */
  requestOpeners?: StepRequestOpeners;
}

interface CreateProps {
  mode: 'create';
  /** Draft label shown in the header when the name is still blank. */
  draftName?: string;
  /** Optional preseeded steps — the Request editor's Extract flow
   *  (one) or the request tree's "Create Workflow…" picker (many). */
  seedSteps?: WorkflowSeedStep[];
  /** The header's Run, off until a save, is drawn only for who may run a workflow. */
  mayRun: boolean;
  /** Whether the person may add the sample collection: the start's example adds it where the workspace holds none. */
  mayAddSample?: boolean;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => void;
  /** Called when the draft persists. Host replaces the tab with an edit tab. */
  onCreated: (wf: LiveWorkflow) => void;
  /** What opens a request's own tab — a step's panel opens the request the step names. */
  requestOpeners?: StepRequestOpeners;
}

type Props = EditProps | CreateProps;

// ── Unified dispatcher ─────────────────────────────────────────────

const LiveWorkflowEditor: React.FC<Props> = (props) => {
  if (props.mode === 'edit') return <EditMode {...props} />;
  return <CreateMode {...props} />;
};

export default LiveWorkflowEditor;

// ── Edit mode ──────────────────────────────────────────────────────

const EditMode: React.FC<EditProps> = ({
  workflowUid,
  seedSteps,
  mayRun,
  mayStop,
  mayPauseSchedule,
  onDirtyChange,
  registerSaveRef,
  requestOpeners,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message } = App.useApp();
  const { workflows, updateWorkflow, refreshNow } = useLiveWorkflows();
  const editingWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const { variables, createVariable, updateVariable, deleteVariable } = useLiveVariables();
  const { activeEnvironmentId } = useEnvironments();
  const { runs } = useLiveWorkflowCache(workflowUid);

  const workflow = useMemo(() => workflows.find((w) => w.uid === workflowUid) ?? null, [workflows, workflowUid]);
  const needsUpdate = workflow !== null && workflowNeedsUpdate(workflow);
  const runsHere = workflowRunsHere();
  const canRun = workflow !== null && canRunWorkflowHere(workflow);
  // Where a run of the saved workflow opens its connections on this
  // device. A place that is not ready holds Run off, never replaced.
  const runPlace = useWorkflowPlace(editingWorkspaceId, workflow);
  const placeBlocked = canRun && runPlace.resolved.state !== 'ready';
  const [placeOpen, setPlaceOpen] = useState(false);
  const boundVars = useMemo(() => variables.filter((v) => v.workflowUid === workflowUid), [variables, workflowUid]);

  // The user's edits go through `editDraft` and can be undone; what
  // replaces the draft from outside them goes through `replaceDraft`.
  // A node moved on the graph goes through `movePlaces`, into the same
  // history and onto this device.
  const {
    draft,
    places,
    edit: editDraft,
    move: movePlaces,
    replace: replaceDraft,
    placesRead,
    history,
  } = useArrangedDraft<Draft | null>(() => (workflow ? draftFromWorkflow(workflow, variables) : null));
  useKeptNodePlaces(editingWorkspaceId, workflowUid, places, placesRead);

  // The run by hand the header starts and stops: the one going in the active environment.
  const byHand = useRunByHand(editingWorkspaceId, workflowUid, activeEnvironmentId ?? null);
  const pressRun = byHand.press;
  // The step the view's panel shows, by uid so a rename keeps it.
  // Ephemeral UI state — never persisted, never on the draft, so it
  // can't move `isDirty` by construction.
  const [selectedStepUid, setSelectedStepUid] = useState<string | null>(null);
  const shownRun = useShownWorkflowRun(workflow, needsUpdate);

  const formFingerprint = useMemo(() => (draft ? fingerprint(draft) : ''), [draft]);

  // One-shot gate for the optional seedSteps — applied after first
  // populate so the appended steps flip `isDirty` immediately.
  // `seedAppliedRef` survives auto-rebase + clean-state reseeds.
  const seedAppliedRef = useRef(false);

  // Conflict baseline advances synchronously inside populate via a ref
  // (tracker is declared after reprime since its `isDirty` flows in
  // from reprime).
  const setBaselineRef = useRef<(e: LiveWorkflow) => void>(() => undefined);
  // Snapshot of the canonical entity at the most recent re-prime — feeds
  // the merge-editor preview's Show Base layouts via `baseText`.
  const baselineLiveWorkflowRef = useRef<LiveWorkflow | null>(null);

  const reprime = useReprime<LiveWorkflow>({
    liveEntity: workflow,
    scope: { entityType: LIVE_WORKFLOW_ENTITY_TYPE, entityId: workflow?.uid ?? null },
    enabled: workflow != null,
    formFingerprint,
    signature: (e) => fingerprint(draftFromWorkflow(e, variables)),
    populate: (e) => {
      const next = draftFromWorkflow(e, variables);
      // A save's echo holds what the draft holds: the draft stays, and its undo history with it.
      replaceDraft((d) => (d !== null && fingerprint(d) === fingerprint(next) ? d : next));
    },
    onPrimed: (e) => {
      setBaselineRef.current(e);
      baselineLiveWorkflowRef.current = e;
      if (!seedSteps || seedSteps.length === 0 || seedAppliedRef.current || workflowNeedsUpdate(e)) return;
      seedAppliedRef.current = true;
      replaceDraft((d) => (d ? stageSeedSteps(d, seedSteps, { captureBody: false }) : d));
    },
    // A workflow this build cannot edit takes no edit, a handed one neither.
    handed: (version) => (needsUpdate ? null : handedWorkflow(version)),
  });
  const isDirty = reprime.isDirty;

  const {
    allConflicts,
    clearDismissed,
    isConflictDialogOpen,
    setConflictDialogOpen,
    handleKeepAllMine,
    handleUseAllSaved,
    handleResolveText,
    savedText,
    baseText,
    mineText,
  } = useLiveWorkflowConflictResolution({
    workflow,
    draft,
    setDraft: replaceDraft,
    isDirty,
    boundVars,
    setBaselineRef,
    baselineLiveWorkflowRef,
  });

  // Per-field focus path. Live editors don't use antd Form, so focus
  // mapping rides `data-field-path` attributes on field-section
  // wrappers (within the view's panels); a focus-capture ancestor
  // walk reads the path off the focused element and routes it through
  // `useSetActiveFieldFocus` — the same central context the
  // workspace-level publisher reads.
  const setActiveFieldFocus = useSetActiveFieldFocus();
  const handleFocusCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      if (!workflow) return;
      const path = readFieldPath(e.target);
      if (!path) return;
      setActiveFieldFocus({ entityType: LIVE_WORKFLOW_ENTITY_TYPE, entityId: workflow.uid, path });
    },
    [workflow, setActiveFieldFocus],
  );
  const handleBlurCapture = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget as HTMLElement | null;
      if (next && e.currentTarget.contains(next)) return;
      setActiveFieldFocus(null);
    },
    [setActiveFieldFocus],
  );

  // A step selected on the graph or from a run row: publish the
  // whole-step path through the same awareness context field focus uses
  // (the workflow-graph plan §6.2) — no leaf is focused, so the step-root
  // path is the honest granularity. A step the draft does not hold yet
  // (one just added) has no saved place to publish.
  const handleSelectStep = useCallback(
    (stepUid: string | null) => {
      setSelectedStepUid(stepUid);
      if (!workflow || stepUid === null) return;
      const declaredIndex = draft?.steps.findIndex((step) => step.uid === stepUid) ?? -1;
      if (declaredIndex < 0) return;
      setActiveFieldFocus({
        entityType: LIVE_WORKFLOW_ENTITY_TYPE,
        entityId: workflow.uid,
        path: LIVE_WORKFLOW_FIELD.stepRoot(declaredIndex),
      });
    },
    [workflow, draft, setActiveFieldFocus],
  );

  const handleSave = useCallback(async () => {
    if (!workflow || !draft) return;
    // A step with nothing picked cannot be stored: the save says which.
    const unpicked = needsUpdate ? undefined : firstStepWithNothingPicked(draft.steps);
    if (unpicked !== undefined) {
      message.error(t('workbench.editors.live.workflow.nothingPicked', { id: unpicked.id }));
      return;
    }
    // 1. Persist the workflow itself. Captures are stripped of their
    //    draft-only exposure overlay — the workflow schema doesn't
    //    include `exposed` / `liveName` / `liveUid`.
    const result = await updateWorkflow(
      workflow.uid,
      needsUpdate
        ? { enabled: draft.enabled }
        : {
            name: draft.name,
            description: draft.description.trim() ? draft.description : undefined,
            steps: stripDraftSteps(draft.steps),
            refresh: draft.refresh,
            enabled: draft.enabled,
            // Named only where it changed: a workflow that never set a wait gains no field.
            ...(draft.waitBetweenCallsMs !== (workflow.waitBetweenCallsMs ?? 0)
              ? { waitBetweenCallsMs: draft.waitBetweenCallsMs }
              : {}),
          },
    );
    if (result.success) {
      // 2. Apply the LV reconcile plan the pure core helper computed
      //    from the draft's exposure state. Aliases (LVs pointing at
      //    this workflow's captures but NOT tracked by the draft's
      //    liveUid set) are intentionally left alone — the LV list
      //    page is the surface that owns those.
      // Reconciled LVs are created/updated as drafts here; the workflow's
      // refresh (manual or auto) is what publishes a binding once it has
      // actually produced a value — see `commitSuccess` in the live chain
      // adapter. Save only activates the workflow (below).
      const plan = needsUpdate
        ? { creates: [], updates: [], deletes: [] }
        : planLiveVariableReconcile(workflow.uid, draft, variables);
      for (const op of plan.creates) {
        await createVariable({
          name: op.liveName,
          workflowUid: workflow.uid,
          stepId: op.stepId,
          captureName: op.captureName,
          enabled: true,
        });
      }
      for (const op of plan.updates) {
        await updateVariable(op.liveUid, {
          name: op.liveName,
          stepId: op.stepId,
          captureName: op.captureName,
        });
      }
      for (const uid of plan.deletes) {
        await deleteVariable(uid);
      }
      // Save = publish: flip the publication gate so the SW scheduler
      // activates the workflow. Mirrors RuleEditor's Save = update +
      // publish flow. Without this, `workflow.published` stays false
      // forever and the chip / sidebar permanently report `Draft`.
      if (editingWorkspaceId) {
        await applyLiveWorkflowPublish(workflow.uid, {
          workspaceId: editingWorkspaceId,
          surfaceId: 'workbench',
        });
      }
      // Dirty derives from form-vs-canonical equality; broadcast echo
      // brings live in line with form, useReprime auto-rebase clears.
      clearDismissed();
      return;
    }
    if (result.reason === 'not-found') {
      message.error(t('workbench.editors.live.workflow.deletedElsewhere'));
      return;
    }
    message.error(t('workbench.editors.live.workflow.saveFailed'));
  }, [
    workflow,
    needsUpdate,
    draft,
    updateWorkflow,
    editingWorkspaceId,
    message,
    t,
    variables,
    createVariable,
    updateVariable,
    deleteVariable,
    clearDismissed,
  ]);

  const handleSaveSync = useCallback(() => void handleSave(), [handleSave]);

  const shell = useEditorShell({
    entityType: LIVE_WORKFLOW_ENTITY_TYPE,
    entityId: workflow?.uid ?? null,
    isDirty,
    isPublished: workflow?.published === true,
    isComplete: workflow ? isWorkflowComplete(workflow) : undefined,
    needsUpdate,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  const handleRefreshNow = useCallback(async () => {
    if (!workflow || !mayRun) return;
    const resp = await pressRun((runId) => refreshNow(workflow.uid, activeEnvironmentId, runId));
    // A run the person stopped neither passed nor failed: the header says it, no toast does.
    if (resp.success) {
      message.success(t('workbench.editors.live.workflow.runPassed'));
    } else if ('error' in resp) {
      message.error(t('workbench.editors.live.workflow.runFailed', { error: resp.error ?? 'unknown error' }));
    }
  }, [workflow, mayRun, pressRun, refreshNow, activeEnvironmentId, message, t]);

  const run = useMemo(() => pickActiveRun(runs, activeEnvironmentId ?? null), [runs, activeEnvironmentId]);
  const level = classifyRun(run);
  const schedulePause = useSchedulePause(editingWorkspaceId, mayPauseSchedule);
  const schedulePausedBy = useSchedulePausedBy(editingWorkspaceId, workflowUid);

  if (!workflow) {
    return (
      <div style={{ padding: 24, background: token.colorBgContainer }}>
        <Text type="secondary">{t('workbench.editors.live.workflow.notFound')}</Text>
      </div>
    );
  }

  if (!draft) return null;

  // The banner speaks for a workflow that was refused; the phrase is a run's.
  const runStatus = runsHere && shownRun !== null && !shownRun.refused ? describeRunStatus(shownRun.record, t) : null;
  // The pause is the saved workflow's, applied at once: never the draft's.
  const schedulePaused = isWorkflowSchedulePaused(workflow);

  const editHeaderTitle = (
    <>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: statusColor(level),
          display: 'inline-block',
        }}
      />
      <Title level={5} ellipsis style={{ margin: 0, minWidth: 0 }}>
        {workflow.name}
      </Title>
      {!draft.enabled && <Tag style={{ marginInlineEnd: 0 }}>{t('workbench.editors.live.workflow.disabledTag')}</Tag>}
      {schedulePaused && (
        <Tag data-testid="wf-header-paused" style={{ marginInlineEnd: 0 }}>
          {t('workbench.editors.live.workflow.pausedTag')}
        </Tag>
      )}
      {runStatus !== null && (
        <Text
          type={runStatus.tone}
          strong={runStatus.tone === 'danger'}
          data-testid="wf-header-status"
          style={{ fontSize: 12, flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          {runStatus.text}
        </Text>
      )}
      {mayStop && runStatus !== null && shownRun !== null && stopsOnStatusRow(shownRun.record, byHand, runs) && (
        <StopInStatusLink workflowUid={workflow.uid} environmentId={shownRun.record.environmentId} />
      )}
    </>
  );

  // The header's Run, the Stop it turns into for who may stop a run, and the (i) that says why a Run is off.
  const runActions = (
    <>
      {mayStop && byHand.stoppableRunId !== null ? (
        <WorkflowStopButton
          testId="wf-stop"
          disabled={byHand.stopping}
          onStop={byHand.stop}
          runWord={t('workbench.editors.live.workflow.run')}
        />
      ) : mayRun ? (
        <PlaceRequiredHint
          active={placeBlocked}
          resolution={runPlace.resolved}
          reason={executionPlaceCopy(runPlace.resolved, t, WORKFLOW_SUBJECT).reason}
          onChoose={() => setPlaceOpen(true)}
          subject={WORKFLOW_SUBJECT}
        >
          <RunButton
            disabled={!canRun || placeBlocked}
            running={byHand.pressed}
            onRun={() => void handleRefreshNow()}
            stopWord={mayStop && byHand.stopsHere ? t('workbench.editors.live.workflow.stop') : undefined}
          />
        </PlaceRequiredHint>
      ) : null}
      {mayRun && (!runsHere ? <RunUnavailableInfo /> : sessionRunsElsewhere(workflow) && <SessionRunElsewhereInfo />)}
    </>
  );

  const editHeaderActions = (
    <>
      <ScheduleDropdown
        draft={draft}
        onChange={(refresh) => editDraft({ ...draft, refresh })}
        readOnly={needsUpdate}
        pause={
          mayPauseSchedule
            ? {
                paused: schedulePaused,
                pausedAt: workflow.schedulePausedAt,
                pausedBy: schedulePausedBy,
                pressing: schedulePause.pressing,
                onPress: () => void schedulePause.press(workflow.uid, !schedulePaused),
              }
            : undefined
        }
      />
      {(mayRun || mayStop) && runActions}
    </>
  );

  // Shown where Run can run this workflow: a button that sets a place no run would follow says nothing true.
  const editHeaderTrailing = canRun && mayRun ? (
    <ExecutionPlaceControl
      kind="workflow"
      resolution={runPlace.resolved}
      roster={runPlace.resolved.roster}
      preference={runPlace.preference}
      onPick={runPlace.pick}
      open={placeOpen}
      onOpenChange={setPlaceOpen}
    />
  ) : undefined;

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
    <div
      style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
    >
      <EditorHeader
        title={editHeaderTitle}
        actions={editHeaderActions}
        trailing={editHeaderTrailing}
        shell={shell.headerProps}
      />
      <EntityConflictBanner
        count={allConflicts.size}
        forceVisible={hasDialogOnlyConflict(allConflicts)}
        onReview={() => setConflictDialogOpen(true)}
        onKeepAllMine={handleKeepAllMine}
        onUseAllSaved={handleUseAllSaved}
      />
      {needsUpdate && (
        <Alert
          type="warning"
          showIcon
          banner
          data-workflow-needs-update="true"
          title={t('workbench.editors.live.workflow.needsUpdate')}
        />
      )}
      <WorkflowView
        draft={draft}
        setDraft={editDraft}
        history={history}
        places={places}
        onMovePlaces={movePlaces}
        readOnly={needsUpdate}
        selectedStepUid={selectedStepUid}
        onSelectStep={handleSelectStep}
        workflow={runsHere ? workflow : undefined}
        run={runsHere ? shownRun : undefined}
        cacheRun={run}
        runs={runs}
        boundVars={boundVars}
        requestOpeners={requestOpeners}
      />
      <EntityConflictDialog
        open={isConflictDialogOpen}
        savedText={savedText}
        mineText={mineText}
        baseText={baseText}
        language="json"
        onResolveText={handleResolveText}
        onClose={() => setConflictDialogOpen(false)}
      />
    </div>
    </EntityScopeProvider>
  );
};

// ── Create mode ────────────────────────────────────────────────────

const CreateMode: React.FC<CreateProps> = ({
  draftName,
  seedSteps,
  mayRun,
  mayAddSample = false,
  onDirtyChange,
  registerSaveRef,
  onCreated,
  requestOpeners,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message } = App.useApp();
  const { createWorkflow } = useLiveWorkflows();
  const { createVariable } = useLiveVariables();
  const editingWorkspaceId = useWorkbenchEditingScopeWorkspaceId();

  const {
    draft,
    places,
    edit: editDraft,
    move: movePlaces,
    history,
  } = useArrangedDraft<Draft>(() => emptyDraft(seedSteps));
  // The same ephemeral selection as EditMode, with no awareness
  // publishing: a draft has no entity id until save.
  const [selectedStepUid, setSelectedStepUid] = useState<string | null>(null);

  // Dirty the moment the user touches anything. Comparing against the
  // initial seed-derived fingerprint keeps empty drafts from being
  // dirty unless the user actually edits.
  const seedFp = useMemo(() => fingerprint(emptyDraft(seedSteps)), [seedSteps]);
  const isDirty = useMemo(() => fingerprint(draft) !== seedFp, [draft, seedFp]);

  const handleSave = useCallback(async () => {
    // A workflow of no steps cannot be stored: the save says so.
    if (draft.steps.length === 0) {
      message.error(t('workbench.editors.live.workflow.noSteps'));
      return;
    }
    // A step with nothing picked cannot be stored: the save says which.
    const unpicked = firstStepWithNothingPicked(draft.steps);
    if (unpicked !== undefined) {
      message.error(t('workbench.editors.live.workflow.nothingPicked', { id: unpicked.id }));
      return;
    }
    const name = draft.name.trim() || draftName?.trim() || t('workbench.editors.live.workflow.defaultName');
    const wf = await createWorkflow({
      name,
      description: draft.description.trim() ? draft.description : undefined,
      steps: stripDraftSteps(draft.steps),
      refresh: draft.refresh,
      enabled: draft.enabled,
      ...(draft.waitBetweenCallsMs > 0 ? { waitBetweenCallsMs: draft.waitBetweenCallsMs } : {}),
    });
    if (!wf) {
      message.error(t('workbench.editors.live.workflow.createFailed'));
      return;
    }
    // New workflow — no existing LVs. Every exposed capture becomes
    // a fresh LV. Reuse the core plan helper even though `deletes` +
    // `updates` are always empty for a brand-new workflow — keeps
    // the create + edit save paths aligned on the same contract.
    const plan = planLiveVariableReconcile(wf.uid, draft, []);
    for (const op of plan.creates) {
      await createVariable({
        name: op.liveName,
        workflowUid: wf.uid,
        stepId: op.stepId,
        captureName: op.captureName,
        enabled: true,
      });
    }
    // Save = publish (mirrors EditMode + RuleEditor): activate the
    // workflow so the SW scheduler will fire it. The first Save is the
    // only chance — the edit tab opens clean, where Save is disabled
    // (`!isDirty`), so a workflow left as a draft here can never be
    // published. Its exposed LVs go live on the first successful run.
    if (editingWorkspaceId) {
      await applyLiveWorkflowPublish(wf.uid, { workspaceId: editingWorkspaceId, surfaceId: 'workbench' });
    }
    // Where the draft's steps were placed is kept under the workflow it
    // became: its own tab opens arranged as this one was.
    if (places !== null) await keepNodePlaces(editingWorkspaceId, wf.uid, places);
    onCreated(wf);
  }, [draft, places, draftName, createWorkflow, createVariable, editingWorkspaceId, message, t, onCreated]);

  const handleSaveSync = useCallback(() => void handleSave(), [handleSave]);

  const shell = useEditorShell({
    entityType: LIVE_WORKFLOW_ENTITY_TYPE,
    entityId: null,
    isDirty,
    onSave: handleSaveSync,
    onDirtyChange,
    registerSaveRef,
  });

  const displayName = draft.name.trim() || draftName || t('workbench.editors.live.workflow.newDraftName');

  const createHeaderTitle = (
    <>
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: token.colorTextTertiary,
          display: 'inline-block',
        }}
      />
      <Title level={5} ellipsis style={{ margin: 0, minWidth: 0 }}>
        {displayName}
      </Title>
    </>
  );

  const createHeaderActions = (
    <>
      <ScheduleDropdown draft={draft} onChange={(refresh) => editDraft({ ...draft, refresh })} />
      {mayRun && (
        <>
          <RunButton disabled />
          <SaveToRunInfo />
        </>
      )}
    </>
  );

  return (
    <EntityScopeProvider shell={shell.scopeProps}>
    <div style={{ display: 'flex', flexDirection: 'column', background: token.colorBgContainer, height: '100%' }}>
      <EditorHeader title={createHeaderTitle} actions={createHeaderActions} shell={shell.headerProps} />
      <WorkflowView
        draft={draft}
        setDraft={editDraft}
        history={history}
        places={places}
        onMovePlaces={movePlaces}
        selectedStepUid={selectedStepUid}
        onSelectStep={setSelectedStepUid}
        mayAddSample={mayAddSample}
        requestOpeners={requestOpeners}
      />
    </div>
    </EntityScopeProvider>
  );
};

