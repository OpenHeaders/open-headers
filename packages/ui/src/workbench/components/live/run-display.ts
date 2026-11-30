/**
 * Display helpers for the workflow Run view (the workflow runs plan,
 * The Run view — the row vocabulary). Pure: a row's facts and its one
 * sentence derive here from the run record alone.
 */

import {
  type RunTrigger,
  runTotals,
  runVerdict,
  type SessionClose,
  type SessionOpenFacts,
  type WorkflowRunRecord,
  type WorkflowRunStepRow,
  type WorkflowRunVerdict,
} from '@openheaders/core/live';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { formatDurationRolled } from '../request-editor/response/response-meta';

export type RunRowTone = 'waiting' | 'running' | 'passed' | 'failed' | 'skipped' | 'stopped' | 'not-run' | 'cannot-run';

export type RunStepAction = 'call' | 'listen' | 'send' | 'expect';

export interface RunRowDisplay {
  tone: RunRowTone;
  /** Short facts, shown joined on the row's right. */
  facts: string[];
  /** The line under the row — a failure's sentence, a skip's reason, how a session opened. */
  sub?: { text: string; tone: 'secondary' | 'danger' | 'warning' };
}

/** What a row's words need beyond the row itself. */
export interface RunRowContext {
  /** The step's action, where the workflow still holds the step. */
  action?: RunStepAction;
  /** The clock, for a wait that says how far into its deadline it is. */
  now?: number;
  /** A `listen`'s session: open while the run goes, then how it closed. */
  session?: 'open' | SessionClose;
}

/** A `listen` row's session: open while the run goes, then how it closed. */
export function sessionOfRow(row: WorkflowRunStepRow, record: WorkflowRunRecord): RunRowContext['session'] {
  if (row.state !== 'settled' || row.settlement.state !== 'ready') return undefined;
  if (record.ended === null) return 'open';
  return record.ended.sessions?.find((close) => close.stepId === row.id);
}

export function describeRunRow(row: WorkflowRunStepRow, t: Translate, context: RunRowContext = {}): RunRowDisplay {
  if (row.state === 'waiting') return { tone: 'waiting', facts: [t('workbench.editors.live.run.row.waiting')] };
  if (row.state === 'running') {
    const attempt =
      row.maxAttempts > 1
        ? [t('workbench.editors.live.run.row.attempt', { attempt: row.attempt, max: row.maxAttempts })]
        : [];
    if (row.held === true) {
      const held =
        row.heldBy?.kind === 'server'
          ? t('workbench.editors.live.run.row.heldByServer', { duration: formatDurationRolled(row.heldBy.waitMs) })
          : row.heldBy?.kind === 'pace'
            ? t('workbench.editors.live.run.row.heldByPace', { duration: formatDurationRolled(row.heldBy.waitMs) })
            : t('workbench.editors.live.run.row.heldByTurn');
      return { tone: 'running', facts: [held, ...attempt] };
    }
    if (row.awaiting !== undefined) {
      const { address, since, timeoutMs } = row.awaiting;
      return {
        tone: 'running',
        facts: [
          address === null
            ? t('workbench.editors.live.run.row.waitingForMessage')
            : t('workbench.editors.live.run.row.waitingFor', { address }),
          ...(context.now !== undefined
            ? [
                t('workbench.editors.live.run.row.elapsedOf', {
                  elapsed: formatDurationRolled(Math.min(context.now - since, timeoutMs)),
                  deadline: formatDurationRolled(timeoutMs),
                }),
              ]
            : []),
        ],
      };
    }
    if (context.action === 'listen') {
      return { tone: 'running', facts: [t('workbench.editors.live.run.row.connecting')] };
    }
    return { tone: 'running', facts: [t('workbench.editors.live.run.row.sending'), ...attempt] };
  }
  const { settlement } = row;
  const captures = (names: readonly string[]): string[] =>
    names.length > 0 ? [t('workbench.editors.live.run.row.captures', { count: names.length })] : [];
  switch (settlement.state) {
    case 'ready': {
      const { session } = context;
      const opened = settlement.facts === undefined ? [] : describeOpenFacts(settlement.facts, t);
      return {
        tone: 'passed',
        facts: [
          t('workbench.editors.live.run.row.readyIn', { duration: formatDurationRolled(settlement.readyMs) }),
          ...(session === undefined
            ? []
            : session === 'open'
              ? [t('workbench.editors.live.run.row.open')]
              : [
                  t('workbench.editors.live.run.row.closedAfter', {
                    duration: formatDurationRolled(session.openForMs),
                  }),
                ]),
        ],
        ...(session !== undefined && session !== 'open' && session.warning !== undefined
          ? { sub: { text: session.warning, tone: 'warning' } }
          : opened.length > 0
            ? { sub: { text: opened.join(' · '), tone: 'secondary' } }
            : {}),
      };
    }
    case 'sent':
      return {
        tone: 'passed',
        facts: [
          t('workbench.editors.live.run.row.sent'),
          ...(settlement.ackMs !== undefined
            ? [t('workbench.editors.live.run.row.acknowledgedIn', { duration: formatDurationRolled(settlement.ackMs) })]
            : []),
          ...captures(settlement.captureNames),
        ],
      };
    case 'matched':
      return {
        tone: 'passed',
        facts: [
          t('workbench.editors.live.run.row.matchedAfter', { duration: formatDurationRolled(settlement.afterMs) }),
          ...captures(settlement.captureNames),
        ],
      };
    case 'passed':
      return {
        tone: 'passed',
        facts: [
          String(settlement.status),
          ...(settlement.durationMs !== undefined ? [formatDurationRolled(settlement.durationMs)] : []),
          ...captures(settlement.captureNames),
          ...(settlement.attempts > 1
            ? [
                t('workbench.editors.live.run.row.passedOnAttempt', {
                  attempt: settlement.attempts,
                  max: settlement.maxAttempts,
                }),
              ]
            : []),
        ],
      };
    case 'failed': {
      const facts = [
        ...(settlement.status !== undefined ? [String(settlement.status)] : []),
        ...(settlement.durationMs !== undefined ? [formatDurationRolled(settlement.durationMs)] : []),
      ];
      return {
        tone: 'failed',
        facts:
          settlement.timedOut === true
            ? [t('workbench.editors.live.run.row.timedOut')]
            : facts.length > 0
              ? facts
              : [t('workbench.editors.live.run.row.failed')],
        sub: { text: settlement.reason, tone: 'danger' },
      };
    }
    case 'skipped':
      return {
        tone: 'skipped',
        facts: [t('workbench.editors.live.run.row.skipped')],
        sub: { text: t('workbench.editors.live.run.row.skippedReason'), tone: 'secondary' },
      };
    case 'stopped':
      return { tone: 'stopped', facts: [t('workbench.editors.live.run.row.stopped')] };
    case 'not-run':
      return { tone: 'not-run', facts: [t('workbench.editors.live.run.row.notRun')] };
    case 'cannot-run':
      return {
        tone: 'cannot-run',
        facts: [t('workbench.editors.live.run.row.cannotRun')],
        sub: { text: settlement.reason, tone: 'warning' },
      };
  }
}

/** How a session opened, in the order a person reads it: who it is, what it started from, what it was granted. */
function describeOpenFacts(facts: SessionOpenFacts, t: Translate): string[] {
  return [
    ...(facts.identityGenerated === undefined
      ? []
      : [
          t(
            facts.identityGenerated
              ? 'workbench.editors.live.run.row.identityGenerated'
              : 'workbench.editors.live.run.row.identityOwn',
          ),
        ]),
    ...(facts.resumed === true
      ? [t('workbench.editors.live.run.row.resumed')]
      : facts.cleanStart === true
        ? [t('workbench.editors.live.run.row.cleanStart')]
        : []),
    ...(facts.granted !== undefined && facts.granted > 0
      ? [t('workbench.editors.live.run.row.granted', { count: facts.granted })]
      : []),
  ];
}

export function describeRunVerdict(verdict: WorkflowRunVerdict, t: Translate): string {
  switch (verdict) {
    case 'running':
      return t('workbench.editors.live.run.verdict.running');
    case 'passed':
      return t('workbench.editors.live.run.verdict.passed');
    case 'failed':
      return t('workbench.editors.live.run.verdict.failed');
    case 'stopped':
      return t('workbench.editors.live.run.verdict.stopped');
    case 'cannot-run':
      return t('workbench.editors.live.run.verdict.cannotRun');
  }
}

export interface RunStatusPhrase {
  text: string;
  tone: 'secondary' | 'danger' | 'warning';
}

/** The step a failed run stopped at — a failed step ends the run, so there is one at most. */
function failedStepOf(record: WorkflowRunRecord): { id: string; timedOut: boolean } | undefined {
  for (const row of record.steps) {
    if (row.state === 'settled' && row.settlement.state === 'failed') {
      return { id: row.id, timedOut: row.settlement.timedOut === true };
    }
  }
  return undefined;
}

/** The step that was going when a person stopped the run — none where the stop came between two steps. */
function stoppedStepOf(record: WorkflowRunRecord): string | undefined {
  return record.steps.find((row) => row.state === 'settled' && row.settlement.state === 'stopped')?.id;
}

/** One phrase for a run — what a workflow's header says of the run its view shows. */
export function describeRunStatus(record: WorkflowRunRecord, t: Translate): RunStatusPhrase {
  const verdict = runVerdict(record);
  if (verdict === 'running') {
    const done = record.steps.filter((row) => row.state === 'settled').length;
    return {
      text: t('workbench.editors.live.workflow.statusRunning', { done, total: record.steps.length }),
      tone: 'secondary',
    };
  }
  if (verdict === 'failed') {
    const failed = failedStepOf(record);
    return {
      text:
        failed === undefined
          ? describeRunVerdict(verdict, t)
          : t('workbench.editors.live.workflow.statusFailedAt', { step: failed.id }),
      tone: 'danger',
    };
  }
  if (verdict === 'stopped') {
    const step = stoppedStepOf(record);
    return {
      text:
        step === undefined
          ? describeRunVerdict(verdict, t)
          : t('workbench.editors.live.workflow.statusStoppedAt', { step }),
      tone: 'secondary',
    };
  }
  return { text: describeRunVerdict(verdict, t), tone: verdict === 'cannot-run' ? 'warning' : 'secondary' };
}

/** What started a run, in a word — History's Trigger column, and a Workflow Status row's going run. */
export const RUN_TRIGGER_WORD: Record<RunTrigger, MessageKey> = {
  manual: 'workbench.editors.live.history.triggerManual',
  schedule: 'workbench.editors.live.history.triggerSchedule',
  agent: 'workbench.editors.live.history.triggerAgent',
};

export interface RowRunLine {
  text: string;
  /** `going` — the run goes now; `stopped` — a person stopped it, and nothing was written since. */
  state: 'going' | 'stopped';
}

/**
 * What a Workflow Status row says of the page's newest run in its
 * environment (the workflow runs plan, Decisions log, S57 and S58). A
 * going run reads as the workflow's header reads it, with what started
 * it where nobody pressed. A run a person stopped reads so until the
 * row is written again: a stopped run writes nothing, so the row's own
 * lines would say nothing of it. `rowWrittenAt` is the row's last
 * write, a success or an error.
 */
export function describeRowRun(
  record: WorkflowRunRecord | null,
  rowWrittenAt: number,
  t: Translate,
): RowRunLine | null {
  if (record === null) return null;
  const { text } = describeRunStatus(record, t);
  if (record.ended === null) {
    const { trigger } = record;
    const startedBy = trigger === 'schedule' || trigger === 'agent' ? ` · ${t(RUN_TRIGGER_WORD[trigger])}` : '';
    return { text: `${text}${startedBy}`, state: 'going' };
  }
  if (record.ended.stopped !== true) return null;
  return record.startedAt + record.ended.durationMs >= rowWrittenAt ? { text, state: 'stopped' } : null;
}

/** When a run began, on the clock: the time for a run of today, the day and the time for an earlier one. */
export function formatRunWhen(startedAt: number, now: number, locale: string): string {
  const at = new Date(startedAt);
  if (at.toDateString() === new Date(now).toDateString()) {
    return at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  return at.toLocaleString(locale, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** How a run's steps ended, each count under the word the Last run card gives it; while it goes, how many are done. */
export function describeRunSteps(record: WorkflowRunRecord, t: Translate): string {
  if (record.ended === null) {
    return t('workbench.editors.live.history.stepsDone', {
      done: record.steps.filter((row) => row.state === 'settled').length,
      total: record.steps.length,
    });
  }
  const totals = runTotals(record);
  const counts: Array<[string, number]> = [
    [t('workbench.editors.live.run.verdict.passed'), totals.passed],
    [t('workbench.editors.live.run.verdict.failed'), totals.failed],
    [t('workbench.editors.live.run.row.skipped'), totals.skipped],
    [t('workbench.editors.live.run.row.stopped'), totals.stopped],
    [t('workbench.editors.live.run.row.notRun'), totals.notRun],
    [t('workbench.editors.live.run.row.cannotRun'), totals.cannotRun],
  ];
  return counts
    .filter(([, count]) => count > 0)
    .map(([label, count]) => `${label} ${count}`)
    .join(' · ');
}

/** One sentence on what happened in a run — the line under the workflow's Last run. */
export function describeRunSentence(record: WorkflowRunRecord, t: Translate): string {
  const verdict = runVerdict(record);
  if (verdict === 'running') {
    const going = record.steps.find((row) => row.state === 'running');
    return going === undefined
      ? t('workbench.editors.live.overview.runningNow')
      : t('workbench.editors.live.overview.runningAt', { step: going.id });
  }
  if (verdict === 'cannot-run') return t('workbench.editors.live.run.footer.cannotRun');
  if (verdict === 'stopped') {
    const step = stoppedStepOf(record);
    return step === undefined
      ? t('workbench.editors.live.overview.stopped')
      : t('workbench.editors.live.overview.stoppedAt', { step });
  }
  if (verdict === 'failed') {
    const failed = failedStepOf(record);
    if (failed === undefined) return describeRunVerdict(verdict, t);
    return t(
      failed.timedOut ? 'workbench.editors.live.overview.timedOutAt' : 'workbench.editors.live.overview.failedAt',
      { step: failed.id },
    );
  }
  return runTotals(record).skipped > 0
    ? t('workbench.editors.live.overview.passedSkipped')
    : t('workbench.editors.live.overview.passedAll');
}
