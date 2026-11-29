/**
 * WorkflowSettingsCard — a card of the workflow's own panel (the
 * workflows redesign, Workflow panel): whether the workflow is enabled,
 * and the switch for parallel steps, shown off until the runner has
 * them. When the workflow runs is its header's to say and to set (the
 * workflow runs plan, Decisions log, S42).
 *
 * The foot of a workflow that holds a session step says what such a
 * workflow gives.
 */

import { InfoCircleOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { LIVE_WORKFLOW_FIELD } from '@openheaders/ui/shared/awareness/live-paths';
import { ConfigProvider, Switch, Tooltip } from 'antd';
import type React from 'react';
import WorkflowCard from './WorkflowCard';
import { workflowSectionInfo } from './workflow-section-info';

interface Props {
  enabled: boolean;
  onEnabledChange: (next: boolean) => void;
  /** The workflow holds a session step. */
  holdsSession: boolean;
}

const WorkflowSettingsCard: React.FC<Props> = ({ enabled, onEnabledChange, holdsSession }) => {
  const t = useT();
  const parallelLabel = t('workbench.editors.live.form.parallelLabel');
  const enabledWord = enabled ? t('workbench.editors.live.form.enabled') : t('workbench.editors.live.form.disabled');

  return (
    <WorkflowCard
      testId="wf-panel-policy"
      title={t('workbench.editors.live.overview.settingsTitle')}
      info={workflowSectionInfo(t, 'settings')}
      fold={{ id: 'settings', summary: enabledWord }}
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
    </WorkflowCard>
  );
};

export default WorkflowSettingsCard;
