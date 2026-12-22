/**
 * What the engine does on its own for a workspace's repository: when it
 * commits, whether each commit is pushed, and whether its commits skip
 * the hooks. Each is written at once.
 */

import type { WorkspaceTreeCommitCadence, WorkspaceTreeGitStatusWire } from '@openheaders/core/bridge';
import { Select, Switch, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { GitSeat } from '../../git/gestures/seat';
import { useAutomation } from '../../git/gestures/use-automation';
import OpenCard from '../OpenCard';
import CardLine from './CardLine';

const TIMED: ReadonlyArray<{ value: WorkspaceTreeCommitCadence; minutes: number }> = [
  { value: 'every-5m', minutes: 5 },
  { value: 'every-15m', minutes: 15 },
  { value: 'every-30m', minutes: 30 },
];

const AutomationCard: React.FC<{ seat: GitSeat; status: WorkspaceTreeGitStatusWire }> = ({ seat, status }) => {
  const t = useT();
  const { token } = theme.useToken();
  const automation = useAutomation(seat);

  return (
    <OpenCard title={t('workbench.settings.category.gitAutomation.label')}>
      <CardLine
        label={t('workbench.settings.gitPane.git.cadenceLabel')}
        note={t('workbench.settings.gitPane.git.cadenceDescription')}
      >
        <Select<WorkspaceTreeCommitCadence>
          size="small"
          value={status.cadence}
          onChange={(value) => void automation.setCadence(value)}
          style={{ width: 200 }}
          options={[
            { value: 'off', label: t('workbench.settings.gitPane.git.cadenceOff') },
            { value: 'auto', label: t('workbench.settings.gitPane.git.cadenceAuto') },
            { value: 'on-blur', label: t('workbench.settings.gitPane.git.cadenceOnBlur') },
            ...TIMED.map(({ value, minutes }) => ({
              value,
              label: t('workbench.settings.gitPane.git.cadenceEvery', { minutes }),
            })),
          ]}
          data-testid="git-pane-cadence-select"
        />
      </CardLine>
      <CardLine
        label={t('workbench.settings.gitPane.git.autoPushLabel')}
        note={t('workbench.settings.gitPane.git.autoPushDescription')}
      >
        <Switch
          size="small"
          checked={status.autoPushOnCommit}
          onChange={(checked) => void automation.setAutoPush(checked)}
          data-testid="git-pane-auto-push-switch"
        />
      </CardLine>
      <CardLine
        label={t('workbench.settings.gitPane.git.bypassHooksLabel')}
        note={t('workbench.settings.gitPane.git.bypassHooksDescription')}
      >
        <Switch
          size="small"
          checked={status.bypassHooks}
          onChange={(checked) => void automation.setBypassHooks(checked)}
          data-testid="git-pane-bypass-hooks-switch"
        />
      </CardLine>
      {status.bypassHooks && (
        <div style={{ fontSize: 12, color: token.colorWarningText }} data-testid="git-pane-bypass-hooks-warning">
          {t('workbench.settings.gitPane.git.bypassHooksWarning')}
        </div>
      )}
    </OpenCard>
  );
};

export default AutomationCard;
