/**
 * Workflow Status — per-workflow circuit-breaker dashboard.
 *
 * One row per workflow × environment combination in the active
 * workspace, showing the circuit state (CLOSED / HALF-OPEN / OPEN),
 * consecutive-failure + consecutive-openings counts, last-error
 * message, and a live ticking countdown to `nextAttemptAt` for
 * circuits that back off. A workflow whose schedule a person paused
 * reads PAUSED on every row of it, with when. Per-row actions:
 *   • Run now — forces a probe, bypassing both the canSchedule
 *     binding gate AND the circuit's `canAttempt` gate when open. It
 *     reads Stop while a run of the row goes — a press, a schedule's
 *     fire, an agent's run — where the host stops a run; the row says
 *     that run on its second line, and that it was stopped after.
 *   • Reset circuit — clears failure counters + nextAttemptAt
 *     without running a probe.
 *
 * Run now with its Stop, and Pause, are drawn only for who may run a
 * workflow or pause its schedule in the shown workspace; the window
 * reads that for itself. Reset is this device's own and stays.
 *
 * A workflow's header leads here for a run its own button cannot stop:
 * the row it names is brought into view and lit for two seconds.
 *
 * Intended UX: "the dashboard power users open to see why a workflow
 * isn't refreshing." Matches v4 `CircuitBreakerStatus` semantics
 * (state pill, countdown, manual bypass) but scaled to the extension's
 * per-env cache shape. Polled at 1-second intervals only when at
 * least one row is OPEN with a future `nextAttemptAt` — otherwise no
 * timer runs.
 */

import {
  CaretRightOutlined,
  PauseCircleOutlined,
  PauseOutlined,
  PlayCircleOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useAllLiveCaches } from '@openheaders/ui/shared/hooks/readers/useLiveCache';
import { useLiveWorkflows } from '@openheaders/ui/shared/hooks/readers/useLiveWorkflows';
import { hostBridge, type LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import { isWorkflowSchedulePaused } from '@openheaders/core/live';
import type { RefreshPolicy } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { RollbackIcon } from '@openheaders/ui/shared/icons';
import { App, Badge, Button, Empty, Space, Tag, Tooltip, Typography, theme } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPanelHeaderWiring, PanelHeader } from '@openheaders/ui/shared/dock-layout';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { getKeptWorkflowRuns, subscribeWorkflowRuns } from '../../data/workflow-run-store';
import { subscribeWorkflowStatusReveal, takeWorkflowStatusReveal } from '../../data/workflow-status-reveal';
import { useWorkspaceServer } from '../../execution-place/useWorkspaceServer';
import { useWorkflowStatusOffers } from '../../offers/useWorkflowStatusOffers';
import {
  classifyRun,
  describeCircuit,
  describePlaceWait,
  describeRunSchedule,
  describeSchedulePause,
  formatCountdown,
  isScheduleDue,
  type ScheduleChunk,
  serverWaitFireAt,
  statusColor,
} from './live-display';
import { canRunWorkflowHere } from './run-availability';
import { describeRowRun } from './run-display';
import StepGlyph from './StepGlyph';
import { useRunByHand } from './use-run-by-hand';
import { useSchedulePause } from './use-schedule-pause';
import { useSchedulePausedBy } from './use-schedule-paused-by';
import WorkflowStopButton, { heldLabel } from './WorkflowStopButton';

const { Text } = Typography;

interface Props {
  /** Title-bar `(i)` popover copy. */
  info: InfoPopoverContent;
  /** Close handler wired by the shell so the X button toggles the tool window. */
  onClose: () => void;
  /** Double-click handler → open the matching Live Workflow editor tab. */
  onOpenWorkflow?: (workflowUid: string) => void;
  /** Empty-state CTA — same action as the Workflows navigator's Create button. */
  onCreateWorkflow?: () => void;
}

interface Row {
  workflowUid: string;
  workflowName: string;
  /**
   * Refresh policy carried through so the row can word the schedule
   * chunks policy-aware ("auto-refresh in 3h" for interval vs.
   * "expires in 3h" for expires-in/at).
   */
  refreshPolicy: RefreshPolicy;
  /** A person paused the workflow's schedule: the row says so and promises no next run. */
  schedulePaused: boolean;
  /** When — the row's "paused · 2h ago". */
  schedulePausedAt: number | undefined;
  environmentId: string | null;
  environmentName: string;
  run: LiveWorkflowRunSnapshot;
  /** Whether a press runs this workflow on this surface — the editor header's answer. */
  canRun: boolean;
}

/** A row's key: one workflow in one environment. */
function rowKeyOf(workflowUid: string, environmentId: string | null): string {
  return `${workflowUid}:${environmentId ?? '__none__'}`;
}

/** How long a row a workflow's header led to stays lit: held, then faded. */
const ROW_LIT_MS = 2200;

const WorkflowStatusPanel: React.FC<Props> = ({ info, onClose, onOpenWorkflow, onCreateWorkflow }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message } = App.useApp();
  const { workflows } = useLiveWorkflows();
  // Editing-scope workspace: in workbench per-tab mode this is the
  // tab's workspace (RuleProvider's override prop); otherwise it's
  // runtime-Active. Threaded into the SW so refresh + circuit-reset
  // act on the workspace the user is looking at, not runtime-Active
  // (MWPT-FULL session #11).
  const { activeWorkspaceId } = useRules();
  const editingWorkspaceId = activeWorkspaceId ?? undefined;
  const offers = useWorkflowStatusOffers(activeWorkspaceId ?? null);
  const { environments, activeEnvironmentId } = useEnvironments();
  const workflowUids = useMemo(() => workflows.map((w) => w.uid), [workflows]);
  const { byWorkflowUid, isReady } = useAllLiveCaches(workflowUids);
  // A waiting row's mark names one reason for a server that is down and a workspace that has none.
  const workspaceHasServer = useWorkspaceServer() !== null;

  const envName = useCallback(
    (envId: string | null): string => {
      if (envId === null) return t('workbench.editors.live.status.noEnvironment');
      return environments.find((e) => e.uid === envId)?.name ?? t('workbench.editors.live.status.unknownEnv');
    },
    [environments, t],
  );

  // Flatten the nested map into one row per (workflow, env) cache
  // entry. Sort: active env first within each workflow, then by
  // severity (open → half-open → failing closed → healthy).
  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const wf of workflows) {
      const runs = byWorkflowUid[wf.uid] ?? [];
      const canRun = canRunWorkflowHere(wf);
      for (const run of runs) {
        out.push({
          workflowUid: wf.uid,
          workflowName: wf.name,
          refreshPolicy: wf.refresh,
          schedulePaused: isWorkflowSchedulePaused(wf),
          schedulePausedAt: wf.schedulePausedAt,
          environmentId: run.environmentId,
          environmentName: envName(run.environmentId),
          run,
          canRun,
        });
      }
    }
    const severity = (r: Row): number => {
      const c = r.run.circuit;
      if (!c) return 3;
      if (c.state === 'open') return 0;
      if (c.state === 'half-open') return 1;
      if (c.consecutiveFailures > 0) return 2;
      return 3;
    };
    return out.sort((a, b) => {
      const byName = a.workflowName.localeCompare(b.workflowName);
      if (byName !== 0) return byName;
      const sev = severity(a) - severity(b);
      if (sev !== 0) return sev;
      // Active env wins ties — first row under a workflow is the one
      // whose env matches the user's current context.
      if (a.environmentId === activeEnvironmentId && b.environmentId !== activeEnvironmentId) return -1;
      if (b.environmentId === activeEnvironmentId && a.environmentId !== activeEnvironmentId) return 1;
      return a.environmentName.localeCompare(b.environmentName);
    });
  }, [workflows, byWorkflowUid, envName, activeEnvironmentId]);

  // A workflow header's "Stop in Workflow Status": the row it names,
  // taken once — the row brings itself into view and lights.
  const [revealedRow, setRevealedRow] = useState<string | null>(null);
  useEffect(() => {
    const take = (): void => {
      const intent = takeWorkflowStatusReveal();
      if (intent !== null) setRevealedRow(rowKeyOf(intent.workflowUid, intent.environmentId));
    };
    take();
    return subscribeWorkflowStatusReveal(take);
  }, []);
  const endReveal = useCallback(() => setRevealedRow(null), []);
  // A row the panel does not hold is not waited for.
  useEffect(() => {
    if (revealedRow === null || !isReady) return;
    if (!rows.some((row) => rowKeyOf(row.workflowUid, row.environmentId) === revealedRow)) setRevealedRow(null);
  }, [revealedRow, isReady, rows]);

  // 1-second ticker — only lives while at least one row has a future
  // nextAttemptAt or server's wait to count down, or a wait for its
  // place to count up. No allocation on healthy-only dashboards, and
  // none for a paused row: no attempt of its own is coming.
  const needsTick = useMemo(() => {
    const now = Date.now();
    return rows.some(
      (r) =>
        !r.schedulePaused &&
        ((r.run.circuit?.state === 'open' && (r.run.circuit.nextAttemptAt ?? 0) > now) ||
          serverWaitFireAt(r.run, r.refreshPolicy, now) !== null ||
          r.run.placeWait !== undefined),
    );
  }, [rows]);
  const [, setNow] = useState(Date.now());
  useEffect(() => {
    if (!needsTick) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [needsTick]);

  const handleRefresh = useCallback(
    async (workflowUid: string, environmentId: string | null, runId: string) => {
      if (!offers.run) return;
      const resp = await hostBridge.call('refreshLiveWorkflowNow', {
        workflowUid,
        environmentId,
        workspaceId: editingWorkspaceId,
        runId,
      });
      // A run the person stopped neither passed nor failed: no toast.
      if (resp.success) {
        message.success(t('workbench.editors.live.workflow.runPassed'));
      } else if ('error' in resp) {
        message.error(t('workbench.editors.live.workflow.runFailed', { error: resp.error }));
      }
    },
    [offers.run, message, editingWorkspaceId, t],
  );

  const handleResetCircuit = useCallback(
    async (workflowUid: string, environmentId: string | null) => {
      const resp = await hostBridge.call('resetLiveWorkflowCircuit', {
        workflowUid,
        environmentId,
        workspaceId: editingWorkspaceId,
      });
      if (resp.success) {
        message.success(t('workbench.editors.live.status.circuitReset'));
      } else {
        message.error(t('workbench.editors.live.status.resetFailed', { error: resp.error }));
      }
    },
    [message, editingWorkspaceId, t],
  );

  // ── Shared panel header (title + summary chip, hide on right) ──
  const headerWiring = useMemo(() => createPanelHeaderWiring({ onHide: onClose }), [onClose]);
  const header = (
    <PanelHeader
      wiring={headerWiring}
      title={
        <>
          <strong>{t('workbench.editors.live.status.title')}</strong>
          <OverallSummary rows={rows} />
        </>
      }
      info={info}
    />
  );

  // ── Body ────────────────────────────────────────────────────────
  let body: React.ReactNode;
  if (!isReady) {
    body = (
      <div style={{ padding: 20, textAlign: 'center' }}>
        <Text type="secondary" style={{ fontSize: 12 }}>
          {t('workbench.editors.live.status.loading')}
        </Text>
      </div>
    );
  } else if (rows.length === 0) {
    body = (
      <div style={{ padding: 20, textAlign: 'center' }}>
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t('workbench.editors.live.status.empty')}
            </Text>
          }
        >
          {offers.createWorkflow && onCreateWorkflow && (
            <Button size="small" icon={<PlusOutlined />} onClick={onCreateWorkflow}>
              {t('workbench.editors.live.create.createWorkflow')}
            </Button>
          )}
        </Empty>
      </div>
    );
  } else {
    body = (
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {rows.map((row) => (
          <WorkflowStatusRow
            key={rowKeyOf(row.workflowUid, row.environmentId)}
            row={row}
            workspaceId={editingWorkspaceId}
            workspaceHasServer={workspaceHasServer}
            isActiveEnv={row.environmentId === activeEnvironmentId}
            revealed={rowKeyOf(row.workflowUid, row.environmentId) === revealedRow}
            onRevealed={endReveal}
            mayRun={offers.run}
            mayStop={offers.stop}
            mayPauseSchedule={offers.pauseSchedule}
            onRefresh={(runId) => handleRefresh(row.workflowUid, row.environmentId, runId)}
            onResetCircuit={() => void handleResetCircuit(row.workflowUid, row.environmentId)}
            onOpenWorkflow={onOpenWorkflow ? () => onOpenWorkflow(row.workflowUid) : undefined}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className="rules-bottom-panel rules-bottom-panel--workflow-status"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: token.colorBgContainer,
        overflow: 'hidden',
      }}
    >
      {header}
      <div style={{ flex: 1, overflow: 'auto', overscrollBehavior: 'none' }}>{body}</div>
    </div>
  );
};

export default WorkflowStatusPanel;

// ── Overall summary (N healthy / M failing / K backing off / P paused / J waiting) ──

const OverallSummary: React.FC<{ rows: Row[] }> = ({ rows }) => {
  const t = useT();
  const counts = useMemo(() => {
    let open = 0;
    let halfOpen = 0;
    let failing = 0;
    let healthy = 0;
    let waiting = 0;
    let paused = 0;
    for (const r of rows) {
      const c = r.run.circuit;
      // A row counts once, by its pill: one a person paused as paused alone, one that waits for
      // its place as waiting alone.
      if (r.schedulePaused) paused++;
      else if (r.run.placeWait !== undefined) waiting++;
      else if (c?.state === 'open') open++;
      else if (c?.state === 'half-open') halfOpen++;
      else if (c && c.consecutiveFailures > 0) failing++;
      else healthy++;
    }
    return { open, halfOpen, failing, healthy, waiting, paused, total: rows.length };
  }, [rows]);
  if (counts.total === 0) return null;
  return (
    <Space size={4}>
      {counts.healthy > 0 && (
        <Tag color="success" style={{ fontSize: 10, marginInlineEnd: 0 }}>
          {t('workbench.editors.live.status.summaryHealthy', { count: counts.healthy })}
        </Tag>
      )}
      {counts.failing > 0 && (
        <Tag color="warning" style={{ fontSize: 10, marginInlineEnd: 0 }}>
          {t('workbench.editors.live.status.summaryRetrying', { count: counts.failing })}
        </Tag>
      )}
      {counts.halfOpen > 0 && (
        <Tag color="warning" style={{ fontSize: 10, marginInlineEnd: 0 }}>
          {t('workbench.editors.live.status.summaryProbing', { count: counts.halfOpen })}
        </Tag>
      )}
      {counts.open > 0 && (
        <Tag color="error" style={{ fontSize: 10, marginInlineEnd: 0 }}>
          {t('workbench.editors.live.status.summaryBackingOff', { count: counts.open })}
        </Tag>
      )}
      {counts.paused > 0 && (
        <Tag data-testid="wf-status-summary-paused" style={{ fontSize: 10, marginInlineEnd: 0 }}>
          {t('workbench.editors.live.status.summaryPaused', { count: counts.paused })}
        </Tag>
      )}
      {counts.waiting > 0 && (
        <Tag data-testid="wf-status-summary-waiting" style={{ fontSize: 10, marginInlineEnd: 0 }}>
          {t('workbench.editors.live.status.summaryWaiting', { count: counts.waiting })}
        </Tag>
      )}
    </Space>
  );
};

// ── Single row ─────────────────────────────────────────────────────

interface RowProps {
  row: Row;
  /** The workspace the panel shows — where the row's run by hand is looked for. */
  workspaceId: string | undefined;
  /** Whether that workspace has a server — what a row that waits for one says. */
  workspaceHasServer: boolean;
  isActiveEnv: boolean;
  /** A workflow's header led here: the row brings itself into view and lights, once. */
  revealed: boolean;
  onRevealed: () => void;
  /** Run now is drawn only for who may run a workflow. */
  mayRun: boolean;
  /** The Stop a going run's Run now turns into is drawn only for who may stop a run. */
  mayStop: boolean;
  /** Pause and Resume are drawn only for who may pause a workflow's schedule. */
  mayPauseSchedule: boolean;
  /** Run the row's workflow under the id the row minted for the run. */
  onRefresh: (runId: string) => Promise<void>;
  onResetCircuit: () => void;
  onOpenWorkflow?: () => void;
}

const WorkflowStatusRow: React.FC<RowProps> = ({
  row,
  workspaceId,
  workspaceHasServer,
  isActiveEnv,
  revealed,
  onRevealed,
  mayRun,
  mayStop,
  mayPauseSchedule,
  onRefresh,
  onResetCircuit,
  onOpenWorkflow,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const rowRef = useRef<HTMLDivElement>(null);
  const restBackground = isActiveEnv ? token.colorFillAlter : 'transparent';
  useEffect(() => {
    const element = rowRef.current;
    if (!revealed || element === null) return;
    element.scrollIntoView({ block: 'nearest' });
    if (typeof element.animate === 'function') {
      const lit = { backgroundColor: token.colorPrimaryBg, boxShadow: `inset 2px 0 0 ${token.colorPrimary}` };
      element.animate(
        [lit, { ...lit, offset: 0.55 }, { backgroundColor: restBackground, boxShadow: 'inset 2px 0 0 transparent' }],
        { duration: ROW_LIT_MS, easing: 'ease-out' },
      );
    }
    onRevealed();
  }, [revealed, onRevealed, token.colorPrimaryBg, token.colorPrimary, restBackground]);
  // The row's Stop reaches a run of any trigger: a press here or elsewhere, a schedule's fire, an agent's run.
  const rowRun = useRunByHand(workspaceId, row.workflowUid, row.environmentId, 'any');
  const stopsTheRun = mayStop && rowRun.stoppableRunId !== null;
  // The page's newest run in the row's environment — going, or the one a person stopped.
  const latestRun = useSyncExternalStore(subscribeWorkflowRuns, () =>
    workspaceId === undefined
      ? null
      : (getKeptWorkflowRuns(workspaceId, row.workflowUid).find(
          ({ record }) => record.environmentId === row.environmentId,
        ) ?? null),
  );
  const runLine = describeRowRun(
    latestRun?.record ?? null,
    Math.max(row.run.extractedAt, row.run.lastErrorAt ?? 0),
    t,
  );
  // A fire a person stopped wrote nothing: the row is still due, and its host tries again at its alarm floor.
  const triesAgain =
    runLine?.state === 'stopped' &&
    latestRun?.record.trigger === 'schedule' &&
    !row.schedulePaused &&
    isScheduleDue(row.run, row.refreshPolicy);
  const scheduleChunks = describeRunSchedule(row.run, row.refreshPolicy, t, Date.now(), row.schedulePaused);
  // The run's line stands after "last …", where the row has one.
  const leadChunks = row.run.extractedAt > 0 ? 1 : 0;
  const scheduleChunk = (chunk: ScheduleChunk): React.ReactNode => (
    <Text key={chunk.text} type={chunk.tone} style={{ fontSize: 11 }}>
      {chunk.text}
    </Text>
  );
  const runNow = t('workbench.editors.live.status.runNow');
  // Pause and Resume are the workflow's, pressed from any of its rows: the app's own pair of words.
  const pause = useSchedulePause(workspaceId, mayPauseSchedule);
  const pausedBy = useSchedulePausedBy(workspaceId, row.workflowUid);
  const pauseWord = t('workbench.overview.action.pause');
  const resumeWord = t('workbench.overview.action.resume');
  const level = classifyRun(row.run);
  const descriptor = describeCircuit(row.run, t);
  const c = row.run.circuit;
  // Reset is offered while the circuit holds something to clear.
  const offersReset =
    c != null && (c.state !== 'closed' || c.consecutiveFailures > 0 || c.consecutiveOpenings > 0);
  // The schedule's own line already counts down to the later of the two.
  const waitsOnServer = serverWaitFireAt(row.run, row.refreshPolicy) !== null;
  // The row's scheduled fires wait for the workflow's place: the pill says so, the line says how long
  // and why. A paused schedule has no fire coming, so none waits.
  const placeWaitLine = row.schedulePaused ? null : describePlaceWait(row.run, workspaceHasServer, t);

  const statePillColor = (): 'success' | 'warning' | 'error' | 'default' => {
    if (!c) return 'default';
    if (c.state === 'open') return 'error';
    if (c.state === 'half-open') return 'warning';
    if (c.consecutiveFailures > 0) return 'warning';
    return 'success';
  };

  const stateLabel = (): string => {
    if (!c) return t('workbench.editors.live.circuit.idleLabel');
    if (c.state === 'open') return t('workbench.editors.live.status.pillBackingOff');
    if (c.state === 'half-open') return t('workbench.editors.live.status.pillProbing');
    if (c.consecutiveFailures > 0) return t('workbench.editors.live.status.pillRetrying');
    return t('workbench.editors.live.status.pillHealthy');
  };

  // One pill a row: a person's pause first — health stays on the row's dot and line — then a wait
  // for the workflow's place, then the circuit's own word.
  let pill: React.ReactNode;
  if (row.schedulePaused) {
    pill = (
      <span data-testid="wf-status-paused" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <PauseOutlined aria-hidden style={{ fontSize: 9, color: token.colorTextTertiary }} />
        <Text style={{ fontSize: 10, letterSpacing: 0.4 }}>{t('workbench.editors.live.status.pillPaused')}</Text>
      </span>
    );
  } else if (placeWaitLine !== null) {
    pill = (
      <span data-testid="wf-status-waiting" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <StepGlyph kind="waiting" label={t('workbench.editors.live.status.pillWaiting')} size={9} />
        <Text style={{ fontSize: 10, letterSpacing: 0.4 }}>{t('workbench.editors.live.status.pillWaiting')}</Text>
      </span>
    );
  } else {
    pill = (
      <Tooltip title={descriptor.hint}>
        <Badge
          status={statePillColor()}
          text={<Text style={{ fontSize: 10, letterSpacing: 0.4 }}>{stateLabel()}</Text>}
        />
      </Tooltip>
    );
  }

  // When an `onOpenWorkflow` handler is wired the row becomes a
  // keyboard-navigable button (double-click OR Enter/Space opens the
  // matching Live Workflow editor tab). Without a handler it stays a
  // plain presentational div. Biome's a11y rule requires the role +
  // keydown handler to co-exist with the pointer handler.
  const interactiveProps = onOpenWorkflow
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onDoubleClick: onOpenWorkflow,
        onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenWorkflow();
          }
        },
      }
    : {};

  return (
    <div
      ref={rowRef}
      data-testid="wf-status-row"
      data-workflow-uid={row.workflowUid}
      data-environment-id={row.environmentId ?? ''}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        padding: '8px 10px',
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        background: restBackground,
      }}
      {...interactiveProps}
    >
      {/* Row 1 — workflow name, env, state pill, dot */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: statusColor(level),
            flexShrink: 0,
          }}
        />
        <Text strong style={{ fontSize: 12 }}>
          {row.workflowName}
        </Text>
        <Text type="secondary" style={{ fontSize: 11 }}>
          · {row.environmentName}
          {isActiveEnv && ` ${t('workbench.editors.live.status.activeSuffix')}`}
        </Text>
        <div style={{ flex: 1 }} />
        {pill}
      </div>

      {/* Row 2 — meta: the pause, counts, schedule chunks, circuit countdown, last-error */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11, color: token.colorTextSecondary }}>
        {row.schedulePausedAt !== undefined && (
          <Text data-testid="wf-status-paused-line" style={{ fontSize: 11, color: token.colorText }}>
            {describeSchedulePause({ at: row.schedulePausedAt, by: pausedBy }, t)}
          </Text>
        )}
        {c && c.consecutiveFailures > 0 && (
          <Tooltip title={t('workbench.editors.live.status.failuresTooltip')}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {t('workbench.editors.live.status.failuresCount', { count: c.consecutiveFailures })}
            </Text>
          </Tooltip>
        )}
        {c && c.consecutiveOpenings > 0 && (
          <Tooltip title={t('workbench.editors.live.status.openingsTooltip')}>
            <Text type="secondary" style={{ fontSize: 11 }}>
              {t('workbench.editors.live.status.openingsCount', { count: c.consecutiveOpenings })}
            </Text>
          </Tooltip>
        )}
        {scheduleChunks.slice(0, leadChunks).map(scheduleChunk)}
        {runLine !== null && (
          <Text
            data-testid="wf-status-run-line"
            data-run-state={runLine.state}
            style={{ fontSize: 11, color: runLine.state === 'going' ? token.colorPrimary : token.colorText }}
          >
            {runLine.text}
          </Text>
        )}
        {triesAgain && (
          <Text type="secondary" style={{ fontSize: 11 }}>
            {t('workbench.editors.live.schedule.runsAgainSoon')}
          </Text>
        )}
        {placeWaitLine !== null && (
          <Text data-testid="wf-status-wait-line" style={{ fontSize: 11, color: token.colorText }}>
            {placeWaitLine}
          </Text>
        )}
        {scheduleChunks.slice(leadChunks).map(scheduleChunk)}
        {c?.state === 'open' && c.nextAttemptAt !== null && !waitsOnServer && !row.schedulePaused && (
          <Tooltip title={t('workbench.editors.live.status.nextAttemptTooltip')}>
            <Text type="danger" style={{ fontSize: 11 }}>
              {t('workbench.editors.live.status.nextAttempt', { countdown: formatCountdown(c.nextAttemptAt) })}
            </Text>
          </Tooltip>
        )}
        {row.run.lastErrorMessage && (
          <Tooltip title={row.run.lastErrorMessage}>
            <Text type="danger" ellipsis style={{ fontSize: 11, maxWidth: 260 }}>
              {row.run.lastErrorMessage}
              {row.run.lastErrorStepId ? ` (${row.run.lastErrorStepId})` : ''}
            </Text>
          </Tooltip>
        )}
      </div>

      {/* Row 3 — actions: none is drawn where the person holds none and the circuit needs no reset */}
      {(mayRun || stopsTheRun || mayPauseSchedule || offersReset) && (
        <div style={{ display: 'flex', gap: 6 }}>
          {stopsTheRun ? (
            <WorkflowStopButton
              testId="wf-status-stop"
              disabled={rowRun.stopping}
              onStop={rowRun.stop}
              runWord={runNow}
            />
          ) : mayRun ? (
            <Button
              type="primary"
              size="small"
              icon={<CaretRightOutlined />}
              data-testid="wf-status-run"
              disabled={!row.canRun}
              onClick={() => void rowRun.press(onRefresh)}
            >
              {mayStop && rowRun.stopsHere ? (
                <span {...heldLabel('run', t('workbench.editors.live.workflow.stop'))}>{runNow}</span>
              ) : (
                runNow
              )}
            </Button>
          ) : null}
          {mayPauseSchedule && (
            <Button
              size="small"
              icon={row.schedulePaused ? <PlayCircleOutlined /> : <PauseCircleOutlined />}
              data-testid="wf-status-pause"
              data-paused={row.schedulePaused}
              disabled={pause.pressing}
              onClick={() => void pause.press(row.workflowUid, !row.schedulePaused)}
            >
              <span {...heldLabel('even', row.schedulePaused ? pauseWord : resumeWord)}>
                {row.schedulePaused ? resumeWord : pauseWord}
              </span>
            </Button>
          )}
          {offersReset && (
            <Tooltip title={t('workbench.editors.live.status.resetCircuitTooltip')}>
              <Button size="small" icon={<RollbackIcon />} data-testid="wf-status-reset" onClick={onResetCircuit}>
                {t('workbench.editors.live.status.resetCircuit')}
              </Button>
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
};
