/**
 * WorkflowSettingsCard — a card of the workflow's own panel (the
 * workflows redesign, Workflow panel): whether the workflow is enabled,
 * the switch for parallel steps, shown off until the runner has them,
 * and the wait it leaves between two calls. When the workflow runs is
 * its header's to say and to set (the workflow runs plan, Decisions log,
 * S42).
 *
 * The foot of a workflow that holds a session step says what such a
 * workflow gives.
 */

import { InfoCircleOutlined } from '@ant-design/icons';
import { MAX_WAIT_BETWEEN_CALLS_MS } from '@openheaders/core/schemas';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { ComboKnob, durationMsInterpreter, formatDurationMs, numericPresets } from '@openheaders/ui/shared/combo-knob';
import { ConfigProvider, Switch, Tooltip } from 'antd';
import type React from 'react';
import WorkflowCard, { CardField } from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';

const interpretWait = durationMsInterpreter({ min: 0, max: MAX_WAIT_BETWEEN_CALLS_MS });
const WAIT_PRESETS = numericPresets([500, 1_000, 2_000, 5_000, 10_000, 30_000], formatDurationMs);

interface Props {
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
  /** The wait between calls; 0 = none. */
  waitBetweenCallsMs: number;
  onWaitBetweenCallsChange: (next: number) => void;
  /** The workflow holds a session step. */
  holdsSession: boolean;
}

const WorkflowSettingsCard: React.FC<Props> = ({
  enabled,
  onEnabledChange,
  waitBetweenCallsMs,
  onWaitBetweenCallsChange,
  holdsSession,
}) => {
  const t = useT();
  const parallelLabel = t('workbench.editors.live.form.parallelLabel');
  const enabledWord = enabled ? t('workbench.editors.live.form.enabled') : t('workbench.editors.live.form.disabled');
  const waitLabel = t('workbench.editors.live.overview.waitBetweenCalls');

  return (
    <WorkflowCard
      testId="wf-panel-policy"
      title={t('workbench.editors.live.overview.settingsTitle')}
      info={workflowSectionInfo(t, 'settings')}
      fold={{
        id: 'settings',
        summary:
          waitBetweenCallsMs > 0
            ? `${enabledWord} · ${waitLabel} ${formatDurationMs(waitBetweenCallsMs)}`
            : enabledWord,
      }}
      footer={
        holdsSession ? (
          <span data-testid="wf-form-session-verdict">
            {t('workbench.editors.live.form.sessionNoLiveVariables')}
          </span>
        ) : undefined
      }
    >
      <div className="oh-wf-switches">
        <span className="oh-wf-check" data-field-path={LIVE_WORKFLOW_FIELD.enabled}>
          {/* A read-only workflow can still be switched off. */}
          <ConfigProvider componentDisabled={false}>
            <Switch
              size="small"
              aria-label={t('workbench.editors.live.form.enabledAria')}
              checked={enabled}
              onChange={onEnabledChange}
            />
          </ConfigProvider>
          <span>{enabledWord}</span>
        </span>
        <Tooltip title={t('workbench.editors.live.form.parallelTooltip')}>
          <span className="oh-wf-check oh-wf-quiet">
            <Switch size="small" aria-label={parallelLabel} checked={false} disabled />
            <span>{parallelLabel}</span>
            <InfoCircleOutlined />
          </span>
        </Tooltip>
      </div>
      <div className="oh-wf-field-grid oh-stated-default" data-field-path={LIVE_WORKFLOW_FIELD.waitBetweenCallsMs}>
        <CardField label={waitLabel}>
          <ComboKnob
            value={waitBetweenCallsMs > 0 ? waitBetweenCallsMs : undefined}
            onChange={(ms) => onWaitBetweenCallsChange(ms ?? 0)}
            presets={WAIT_PRESETS}
            interpret={interpretWait}
            format={formatDurationMs}
            placeholder={t('workbench.editors.live.sections.saidDefault', {
              value: t('workbench.editors.live.overview.waitBetweenCallsNone'),
            })}
            ariaLabel={waitLabel}
            testId="wf-wait-between-calls"
          />
        </CardField>
      </div>
    </WorkflowCard>
  );
};

export default WorkflowSettingsCard;
