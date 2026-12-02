/**
 * WorkflowEnvironmentsCard — how a workflow's last run left each
 * environment (the workflows redesign, Workflow panel): the active
 * environment first, there even before its first run, then every other
 * environment that holds a run, newest first. A row says when the run
 * was, when the workflow runs again or its values expire, what its
 * circuit is doing, the error the last attempt ended on, and whether an
 * edit since made the values need another run.
 *
 * Distinct from `WorkflowStatusPanel`, the circuit dashboard over every
 * workflow: this card is one workflow's.
 */

import type { LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import type { RefreshPolicy } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useEnvironments } from '@openheaders/ui/shared/hooks/readers/useEnvironments';
import { Tooltip } from 'antd';
import type React from 'react';
import { Fragment, useEffect, useState } from 'react';
import { useWorkspaceServer } from '../../execution-place/useWorkspaceServer';
import {
  classifyRun,
  describeCircuit,
  describePlaceWait,
  describeRunSchedule,
  describeSchedulePause,
  formatCountdown,
  type PerEnvRunSummary,
  serverWaitFireAt,
  statusColor,
  summarizeRunsByEnv,
} from './live-display';
import { useEnvironmentName } from './use-environment-name';
import WorkflowCard from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';

const WARNING_INK = 'var(--oh-wf-blocked)';
const DANGER_INK = 'var(--oh-wf-failure)';
const PLAIN_INK = 'var(--oh-wf-text)';

interface Fact {
  key: string;
  node: React.ReactNode;
}

interface RowProps {
  entry: PerEnvRunSummary;
  name: string;
  refresh: RefreshPolicy;
  /** The workflow gives a verdict and publishes no live variable. */
  verdictOnly: boolean;
  /** A person paused the workflow's schedule: the row promises no next run. */
  schedulePaused: boolean;
  /** When — the row says "paused · 2h ago" where the next run's promise stood. */
  schedulePausedAt: number | undefined;
  /** Who, by name — the row says "paused by John Doe · 2h ago" where the pause names a person. */
  schedulePausedBy: string | undefined;
  /** Whether the workspace has a server — what a row that waits for one says. */
  workspaceHasServer: boolean;
}

const EnvironmentRow: React.FC<RowProps> = ({
  entry,
  name,
  refresh,
  verdictOnly,
  schedulePaused,
  schedulePausedAt,
  schedulePausedBy,
  workspaceHasServer,
}) => {
  const t = useT();
  const { run } = entry;
  const circuit = describeCircuit(run, t);
  // The schedule's own line counts down a server's wait, to the later of it and the circuit's.
  const waitsOnServer = serverWaitFireAt(run, refresh) !== null;
  // The row's scheduled fires wait for the workflow's place: the card says the row's own sentence.
  // A paused schedule has no fire coming, so none waits.
  const placeWaitLine = schedulePaused ? null : describePlaceWait(run, workspaceHasServer, t);
  // A circuit that backs off and a server's wait count down to the next attempt, a wait for the
  // place counts up; nothing else ticks — and no countdown ticks for a schedule a person paused:
  // no attempt is coming.
  const [, setNow] = useState(Date.now());
  const counting =
    placeWaitLine !== null ||
    (!schedulePaused && (waitsOnServer || (circuit.nextAttemptAt !== null && circuit.nextAttemptAt > Date.now())));
  useEffect(() => {
    if (!counting) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [counting]);

  const pauseFact: Fact | null =
    schedulePausedAt === undefined
      ? null
      : {
          key: 'paused',
          node: (
            <span data-testid="wf-env-paused" style={{ color: PLAIN_INK }}>
              {describeSchedulePause({ at: schedulePausedAt, by: schedulePausedBy }, t)}
            </span>
          ),
        };

  const facts: Fact[] = [];
  if (run === null) {
    facts.push({
      key: 'never',
      node: (
        <span style={{ color: WARNING_INK }}>
          {t(
            verdictOnly ? 'workbench.editors.live.status.notRunYet' : 'workbench.editors.live.status.neverRunForEnv',
          )}
        </span>
      ),
    });
    if (pauseFact !== null) facts.push(pauseFact);
  } else {
    const scheduleFacts: Fact[] = describeRunSchedule(run, refresh, t, Date.now(), schedulePaused).map((chunk) => ({
      key: chunk.text,
      node: <span style={chunk.tone === 'warning' ? { color: WARNING_INK } : undefined}>{chunk.text}</span>,
    }));
    // The pause stands where the next run's promise stood: after when the run was.
    if (pauseFact !== null) scheduleFacts.splice(run.extractedAt > 0 ? 1 : 0, 0, pauseFact);
    facts.push(...scheduleFacts);
    if (placeWaitLine !== null) {
      facts.push({
        key: 'place-wait',
        node: (
          <span data-testid="wf-env-wait" style={{ color: PLAIN_INK }}>
            {placeWaitLine}
          </span>
        ),
      });
    }
    // A healthy circuit says nothing: the row's dot already does.
    if (circuit.level === 'red' || circuit.level === 'yellow') {
      const countdown =
        circuit.nextAttemptAt !== null && !waitsOnServer && !schedulePaused
          ? formatCountdown(circuit.nextAttemptAt)
          : '';
      facts.push({
        key: 'circuit',
        node: (
          <Tooltip title={circuit.hint}>
            <span style={{ color: circuit.level === 'red' ? DANGER_INK : WARNING_INK }}>
              {circuit.label}
              {countdown !== '' ? ` · ${t('workbench.editors.live.status.nextAttempt', { countdown })}` : ''}
            </span>
          </Tooltip>
        ),
      });
    }
    if (run.lastErrorMessage) {
      facts.push({
        key: 'error',
        node: (
          <span style={{ color: DANGER_INK }}>
            {run.lastErrorMessage}
            {run.lastErrorStepId ? ` (${run.lastErrorStepId})` : ''}
          </span>
        ),
      });
    }
    if (run.definitionallyStale === true) {
      facts.push({
        key: 'stale',
        node: (
          <Tooltip title={t('workbench.editors.live.status.needsReRunTooltip')}>
            <span style={{ color: WARNING_INK }}>{t('workbench.editors.live.status.needsReRun')}</span>
          </Tooltip>
        ),
      });
    }
  }

  return (
    <div
      className="oh-wf-card-row oh-wf-env-grid"
      data-testid={`wf-env-${entry.environmentId ?? 'none'}`}
      data-active={entry.isActive ? 'true' : undefined}
    >
      <span className="oh-wf-env-name">
        <span className="oh-wf-env-dot" style={{ background: statusColor(classifyRun(run)) }} />
        <span className={entry.isActive ? 'oh-wf-mini-name' : 'oh-wf-capture-readers oh-wf-quiet'}>
          {name}
          {entry.isActive ? ` ${t('workbench.editors.live.status.activeSuffix')}` : ''}
        </span>
      </span>
      <span className="oh-wf-env-facts">
        {facts.map((fact, index) => (
          <Fragment key={fact.key}>
            {index > 0 && ' · '}
            {fact.node}
          </Fragment>
        ))}
      </span>
    </div>
  );
};

interface Props {
  /** Every environment's cache row of the workflow. */
  runs: LiveWorkflowRunSnapshot[];
  refresh: RefreshPolicy;
  /** How many live variables read the workflow. */
  boundCount: number;
  /** The workflow gives a verdict and publishes no live variable: the card says nothing of bindings. */
  verdictOnly: boolean;
  /** A person paused the workflow's schedule. */
  schedulePaused?: boolean;
  /** When they did: each row says it. */
  schedulePausedAt?: number;
  /** Who did, by name, where the pause names a person: each row says it. */
  schedulePausedBy?: string;
}

const WorkflowEnvironmentsCard: React.FC<Props> = ({
  runs,
  refresh,
  boundCount,
  verdictOnly,
  schedulePaused = false,
  schedulePausedAt,
  schedulePausedBy,
}) => {
  const t = useT();
  const { activeEnvironmentId } = useEnvironments();
  const nameOf = useEnvironmentName();
  const workspaceHasServer = useWorkspaceServer() !== null;
  const entries = summarizeRunsByEnv(runs, activeEnvironmentId ?? null);

  return (
    <WorkflowCard
      testId="wf-run-status-strip"
      title={t('workbench.editors.live.overview.environmentsTitle')}
      info={workflowSectionInfo(t, 'environments')}
      // The active environment stands first, there before its first run.
      fold={{ id: 'environments', summary: entries.length > 0 ? nameOf(entries[0].environmentId) : undefined }}
      extra={
        !verdictOnly && (
          <span className="oh-wf-label" data-testid="wf-env-bound">
            {t('workbench.editors.live.status.boundCount', { count: boundCount })}
          </span>
        )
      }
    >
      {entries.map((entry) => (
        <EnvironmentRow
          key={entry.environmentId ?? '__none__'}
          entry={entry}
          name={nameOf(entry.environmentId)}
          refresh={refresh}
          verdictOnly={verdictOnly}
          schedulePaused={schedulePaused}
          schedulePausedAt={schedulePausedAt}
          schedulePausedBy={schedulePausedBy}
          workspaceHasServer={workspaceHasServer}
        />
      ))}
    </WorkflowCard>
  );
};

export default WorkflowEnvironmentsCard;
