/**
 * A call's sections beside its Request (the workflows redesign, Step
 * panel; the workflow runs plan, Decisions log, S20 and S39): in its
 * Setup what its response is held to — Success criteria; on its Settings
 * the Poll that sends it again until they hold, then how one attempt is
 * sent — Retry policy and Timeout.
 *
 * A field with nothing typed says what is in force, as a request's
 * Settings say theirs (the workflow runs plan, Decisions log, S41 and
 * S44). An attempts field counts sends, the first included: one is the
 * call sent once, so it is the field's default and its section is unset.
 * An unset section starts shut, its other fields are off and still say
 * their defaults, and Clear at its head removes it whole.
 */

import type { DraftCallStep, StructuralError } from '@openheaders/core/live';
import {
  DEFAULT_RETRY_DELAY_MS,
  MAX_POLL_ATTEMPTS,
  MAX_POLL_DELAY_MS,
  MAX_RETRY_ATTEMPTS,
  MAX_RETRY_DELAY_MS,
  MAX_STEP_TIMEOUT_MS,
  MIN_POLL_DELAY_MS,
  MIN_STEP_TIMEOUT_MS,
} from '@openheaders/core/schemas';
import type { Criterion, RetryBackoff, StatusMatch, StepPoll, StepRetryPolicy } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  ComboKnob,
  countInterpreter,
  durationMsInterpreter,
  formatDurationMs,
  numericPresets,
} from '@openheaders/ui/shared/combo-knob';
import { Button, ConfigProvider, Select, theme } from 'antd';
import type React from 'react';
import CriteriaEditor from './CriteriaEditor';
import { offSummary } from './section-summary';
import WorkflowCard, { CardField } from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';

/** A call that is not sent again: the count an attempts field holds with nothing typed. */
const ONE_SEND = 1;
/** The wait a poll has until another is typed — the editor's; the step stores its own. */
const DEFAULT_POLL_DELAY_MS = 1_000;

const interpretPollSends = countInterpreter({ min: ONE_SEND, max: MAX_POLL_ATTEMPTS });
const POLL_SEND_PRESETS = numericPresets([2, 3, 5, 10, 20], String);
const interpretPollWait = durationMsInterpreter({ min: MIN_POLL_DELAY_MS, max: MAX_POLL_DELAY_MS });
const POLL_WAIT_PRESETS = numericPresets([500, 1_000, 2_000, 5_000, 10_000, 30_000], formatDurationMs);
const interpretRetrySends = countInterpreter({ min: ONE_SEND, max: MAX_RETRY_ATTEMPTS });
const RETRY_SEND_PRESETS = numericPresets([2, 3, 5], String);
const interpretRetryDelay = durationMsInterpreter({ min: 0, max: MAX_RETRY_DELAY_MS });
const RETRY_DELAY_PRESETS = numericPresets([0, 500, 1_000, 2_000, 5_000, 10_000], formatDurationMs);
const interpretTimeout = durationMsInterpreter({ min: MIN_STEP_TIMEOUT_MS, max: MAX_STEP_TIMEOUT_MS });
const TIMEOUT_PRESETS = numericPresets([1_000, 5_000, 10_000, 30_000, 60_000, 300_000], formatDurationMs);

/** A section's fields, each saying its default where nothing is typed. */
const FIELDS_CLASS = 'oh-wf-field-grid oh-stated-default';

// ── Retry-on encoding — the UI's picklist over the StatusMatch union ──

type RetryOnChoice = 'network' | '5xx' | '4xx' | '429' | 'custom';

/** Map a persisted `retryOn` to the UI picklist. YAML-authored shapes the
 *  picker doesn't produce (`ne` / `in` / other `eq` codes) render as a
 *  read-only "Custom" entry so the picker never destroys them silently. */
function encodeRetryOn(retryOn: StatusMatch | undefined): RetryOnChoice {
  if (retryOn === undefined) return 'network';
  if (retryOn === '5xx' || retryOn === '4xx') return retryOn;
  if (Array.isArray(retryOn) && retryOn[0] === 'eq' && retryOn[1] === 429) return '429';
  return 'custom';
}

function decodeRetryOn(choice: RetryOnChoice | undefined): StatusMatch | undefined {
  switch (choice) {
    case '5xx':
    case '4xx':
      return choice;
    case '429':
      return ['eq', 429];
    default:
      return undefined;
  }
}

interface Props {
  step: DraftCallStep;
  index: number;
  onChange: (next: DraftCallStep) => void;
  /** The step's errors, from the validators. */
  errors: readonly StructuralError[];
}

/** A call's Success criteria: what its response is held to. */
export const CallSuccessCriteria: React.FC<Props> = ({ step, index, onChange, errors }) => {
  const t = useT();

  // An emptied list deletes the field: absent is "any response that
  // arrived passes", and an empty array would say the same twice.
  const setSuccessCriteria = (next: Criterion[]) => {
    const nextStep = { ...step };
    if (next.length === 0) {
      delete nextStep.successCriteria;
    } else {
      nextStep.successCriteria = next;
    }
    onChange(nextStep);
  };

  return (
    <CriteriaEditor
      cardTestId={`wf-step-${index}-criteria`}
      section="successCriteria"
      value={step.successCriteria ?? []}
      onChange={setSuccessCriteria}
      emptyText={t('workbench.editors.live.criteria.noneForCall')}
      errors={errors.filter((e) => e.issue === 'criterion-invalid-regex')}
      testId={`wf-step-${index}-criterion`}
    />
  );
};

/** A call's Settings: its Poll, its Retry policy and its Timeout. */
const CallPolicyCards: React.FC<Props> = ({ step, index, onChange, errors }) => {
  const t = useT();
  const { token } = theme.useToken();
  // A read-only form switches every control off through the provider;
  // the controls below that set their own `disabled` must agree with it.
  const readOnly = ConfigProvider.useConfig().componentDisabled === true;
  const { retry, poll, timeoutMs } = step;
  const retryOnChoice = encodeRetryOn(retry?.retryOn);
  const pollError = errors.find((e) => e.issue === 'poll-without-criteria' || e.issue === 'poll-exceeds-limit');
  const pollStatus = pollError !== undefined ? 'error' : undefined;

  const setPoll = (next: StepPoll | undefined) => {
    const nextStep = { ...step };
    if (next === undefined) {
      delete nextStep.poll;
    } else {
      nextStep.poll = next;
    }
    onChange(nextStep);
  };

  const setRetry = (next: StepRetryPolicy | undefined) => {
    const nextStep = { ...step };
    if (next === undefined) {
      delete nextStep.retry;
    } else {
      nextStep.retry = next;
    }
    onChange(nextStep);
  };

  const setTimeoutMs = (next: number | undefined) => {
    const nextStep = { ...step };
    if (next === undefined) {
      delete nextStep.timeoutMs;
    } else {
      nextStep.timeoutMs = next;
    }
    onChange(nextStep);
  };

  const clearButton = (onClear: () => void) => (
    <Button type="link" onClick={onClear}>
      {t('workbench.editors.live.sections.clear')}
    </Button>
  );

  /** What is in force where nothing is typed. */
  const said = (value: string) => t('workbench.editors.live.sections.saidDefault', { value });

  const attemptsLabel = t('workbench.editors.live.sections.attempts');
  const pollWaitLabel = t('workbench.editors.live.sections.pollWait');
  const retryDelayLabel = t('workbench.editors.live.sections.retryDelay');
  const backoffLabel = t('workbench.editors.live.sections.backoff');
  const retryOnLabel = t('workbench.editors.live.sections.retryOn');
  const perAttemptLabel = t('workbench.editors.live.sections.timeoutPerAttempt');
  const backoffFixed = t('workbench.editors.live.sections.backoffFixed');
  const retryOnNetwork = t('workbench.editors.live.sections.retryOnNetwork');

  return (
    // A default reads as what is in force, not as a field left empty: the text's own ink.
    <ConfigProvider theme={{ components: { Select: { colorTextPlaceholder: token.colorText } } }}>
      <WorkflowCard
        testId={`wf-step-${index}-poll`}
        title={t('workbench.editors.live.sections.poll')}
        info={workflowSectionInfo(t, 'poll')}
        fold={{
          id: 'poll',
          unset: poll === undefined,
          error: pollError !== undefined,
          summary:
            poll === undefined
              ? offSummary(t)
              : `${attemptsLabel} ${poll.maxAttempts} · ${pollWaitLabel} ${formatDurationMs(poll.delayMs)}`,
        }}
        extra={poll !== undefined ? clearButton(() => setPoll(undefined)) : undefined}
      >
        <div className={FIELDS_CLASS}>
          <CardField label={attemptsLabel}>
            <ComboKnob
              value={poll?.maxAttempts}
              onChange={(sends) => {
                if (sends === undefined || sends <= ONE_SEND) {
                  setPoll(undefined);
                  return;
                }
                setPoll({ maxAttempts: sends, delayMs: poll?.delayMs ?? DEFAULT_POLL_DELAY_MS });
              }}
              presets={POLL_SEND_PRESETS}
              interpret={interpretPollSends}
              format={String}
              placeholder={said(String(ONE_SEND))}
              status={pollStatus}
              ariaLabel={attemptsLabel}
              testId={`wf-step-${index}-poll-attempts`}
            />
          </CardField>
          <CardField label={pollWaitLabel}>
            <ComboKnob
              value={poll !== undefined && poll.delayMs !== DEFAULT_POLL_DELAY_MS ? poll.delayMs : undefined}
              onChange={(delayMs) => {
                if (!poll) return;
                setPoll({ ...poll, delayMs: delayMs ?? DEFAULT_POLL_DELAY_MS });
              }}
              presets={POLL_WAIT_PRESETS}
              interpret={interpretPollWait}
              format={formatDurationMs}
              placeholder={said(formatDurationMs(DEFAULT_POLL_DELAY_MS))}
              disabled={readOnly || !poll}
              status={pollStatus}
              ariaLabel={pollWaitLabel}
              testId={`wf-step-${index}-poll-delay`}
            />
          </CardField>
        </div>
        {pollError && <div className="oh-wf-card-note oh-wf-card-note--error">{pollError.message}</div>}
      </WorkflowCard>

      <WorkflowCard
        testId={`wf-step-${index}-retry`}
        title={t('workbench.editors.live.sections.retryPolicy')}
        info={workflowSectionInfo(t, 'retry')}
        fold={{
          id: 'retry',
          unset: retry === undefined,
          summary: retry === undefined ? offSummary(t) : `${attemptsLabel} ${retry.maxAttempts}`,
        }}
        extra={retry !== undefined ? clearButton(() => setRetry(undefined)) : undefined}
      >
        <div className={FIELDS_CLASS}>
          <CardField label={attemptsLabel}>
            <ComboKnob
              value={retry?.maxAttempts}
              onChange={(sends) => {
                if (sends === undefined || sends <= ONE_SEND) {
                  setRetry(undefined);
                  return;
                }
                setRetry({ ...(retry ?? {}), maxAttempts: sends });
              }}
              presets={RETRY_SEND_PRESETS}
              interpret={interpretRetrySends}
              format={String}
              placeholder={said(String(ONE_SEND))}
              ariaLabel={attemptsLabel}
              testId={`wf-step-${index}-retry-attempts`}
            />
          </CardField>
          <CardField label={retryDelayLabel}>
            <ComboKnob
              value={retry?.delayMs}
              onChange={(delayMs) => {
                if (!retry) return;
                const next = { ...retry };
                if (delayMs === undefined) {
                  delete next.delayMs;
                } else {
                  next.delayMs = delayMs;
                }
                setRetry(next);
              }}
              presets={RETRY_DELAY_PRESETS}
              interpret={interpretRetryDelay}
              format={formatDurationMs}
              placeholder={said(formatDurationMs(DEFAULT_RETRY_DELAY_MS))}
              disabled={readOnly || !retry}
              ariaLabel={retryDelayLabel}
              testId={`wf-step-${index}-retry-delay`}
            />
          </CardField>
          <CardField label={backoffLabel}>
            <Select<RetryBackoff>
              allowClear
              disabled={readOnly || !retry}
              data-testid={`wf-step-${index}-retry-backoff`}
              aria-label={backoffLabel}
              placeholder={said(backoffFixed)}
              value={retry?.backoff === 'exponential' ? retry.backoff : undefined}
              options={[
                { value: 'fixed', label: backoffFixed },
                { value: 'exponential', label: t('workbench.editors.live.sections.backoffExponential') },
              ]}
              onChange={(backoff: RetryBackoff | undefined) => {
                if (!retry) return;
                const next = { ...retry };
                if (backoff === 'exponential') {
                  next.backoff = backoff;
                } else {
                  delete next.backoff;
                }
                setRetry(next);
              }}
            />
          </CardField>
          <CardField label={retryOnLabel}>
            <Select<RetryOnChoice>
              allowClear
              disabled={readOnly || !retry}
              data-testid={`wf-step-${index}-retry-on`}
              aria-label={retryOnLabel}
              placeholder={said(retryOnNetwork)}
              value={retryOnChoice === 'network' ? undefined : retryOnChoice}
              options={[
                { value: 'network', label: retryOnNetwork },
                { value: '5xx', label: t('workbench.editors.live.sections.retryOn5xx') },
                { value: '429', label: t('workbench.editors.live.sections.retryOn429') },
                { value: '4xx', label: t('workbench.editors.live.sections.retryOn4xx') },
                ...(retryOnChoice === 'custom'
                  ? [{ value: 'custom', label: t('workbench.editors.live.sections.retryOnCustom') }]
                  : []),
              ]}
              onChange={(choice: RetryOnChoice | undefined) => {
                if (!retry) return;
                const next = { ...retry };
                const decoded = decodeRetryOn(choice);
                if (decoded === undefined) {
                  delete next.retryOn;
                } else {
                  next.retryOn = decoded;
                }
                setRetry(next);
              }}
            />
          </CardField>
        </div>
      </WorkflowCard>

      <WorkflowCard
        testId={`wf-step-${index}-timeout-section`}
        title={t('workbench.editors.live.sections.timeout')}
        info={workflowSectionInfo(t, 'timeout')}
        fold={{
          id: 'timeout',
          unset: timeoutMs === undefined,
          summary: timeoutMs === undefined ? offSummary(t) : `${perAttemptLabel} ${formatDurationMs(timeoutMs)}`,
        }}
        extra={timeoutMs !== undefined ? clearButton(() => setTimeoutMs(undefined)) : undefined}
      >
        <div className={FIELDS_CLASS}>
          <CardField label={perAttemptLabel}>
            <ComboKnob
              value={timeoutMs}
              onChange={setTimeoutMs}
              presets={TIMEOUT_PRESETS}
              interpret={interpretTimeout}
              format={formatDurationMs}
              placeholder={t('workbench.editors.live.sections.timeoutRequestOwn')}
              ariaLabel={perAttemptLabel}
              testId={`wf-step-${index}-timeout`}
            />
          </CardField>
        </div>
      </WorkflowCard>
    </ConfigProvider>
  );
};

export default CallPolicyCards;
