/**
 * MockSettingsTab — a mock's port, a row of the request Settings tab's
 * shape: a label, a control, one line under it. It has no default to
 * return to, so the row carries no undo.
 */

import { MAX_PORT, MIN_UNPRIVILEGED_PORT } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { CONTROL_WIDTH, ModifiedDot } from '@openheaders/ui/shared/settings-rows';
import { InputNumber, Typography } from 'antd';
import type React from 'react';
import type { MockSettings } from './mock-draft';

const { Text } = Typography;

interface MockSettingsTabProps {
  value: MockSettings;
  saved: MockSettings;
  onChange: (patch: Partial<MockSettings>) => void;
}

interface SettingRowProps {
  label: string;
  unsaved: boolean;
  hint: string;
  testId: string;
  children: React.ReactNode;
}

const SettingRow: React.FC<SettingRowProps> = ({ label, unsaved, hint, testId, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }} data-testid={testId}>
    <div className="rules-settings-row" style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 28 }}>
      <Text style={{ fontSize: 13 }}>{label}</Text>
      {unsaved && <ModifiedDot unsaved />}
      <span style={{ flex: 1 }} />
      {children}
    </div>
    <Text
      type="secondary"
      style={{ fontSize: 11, marginBottom: 4, alignSelf: 'flex-end', width: CONTROL_WIDTH, overflowWrap: 'anywhere' }}
      data-testid={`${testId}-hint`}
    >
      {hint}
    </Text>
  </div>
);

const MockSettingsTab: React.FC<MockSettingsTabProps> = ({ value, saved, onChange }) => {
  const t = useT();
  const portLabel = t('workbench.editors.mock.port');

  return (
    <div className="oh-mock-settings" data-testid="mock-settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 560 }}>
        <SettingRow
          label={portLabel}
          unsaved={value.port !== saved.port}
          hint={t('workbench.editors.mock.settings.portHint')}
          testId="mock-settings-port-row"
        >
          <InputNumber
            size="small"
            className="oh-wf-code"
            aria-label={portLabel}
            data-testid="mock-settings-port"
            min={MIN_UNPRIVILEGED_PORT}
            max={MAX_PORT}
            precision={0}
            value={value.port}
            onChange={(port) => {
              if (port !== null) onChange({ port });
            }}
            style={{ width: CONTROL_WIDTH }}
          />
        </SettingRow>
      </div>
    </div>
  );
};

export default MockSettingsTab;
