/**
 * MockSettingsTab — a mock's key and its port, each a row of the
 * request Settings tab's shape: a label, a control, one line under it.
 * Neither has a default to return to, so a row carries no undo.
 *
 * The key is held as it is typed. Its line says, first that holds: the
 * characters a key is made of, where the text is no key; "duplicate
 * key", where another mock of the workspace holds it; that requests
 * name the saved key, where the key was changed — nothing rewrites a
 * reference; else the reference a request names the mock by.
 */

import { mockReference, namesMockKey } from '@openheaders/core/mock';
import { isValidMockKey, MOCK_KEY_MAX_LENGTH } from '@openheaders/core/schemas';
import type { Mock } from '@openheaders/core/types';
import { MAX_PORT, MIN_UNPRIVILEGED_PORT } from '@openheaders/core/utils';
import { collectTemplateStringsDeep } from '@openheaders/core/variables';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useRequests } from '@openheaders/ui/shared/hooks/readers/useRequests';
import { CONTROL_WIDTH, ModifiedDot } from '@openheaders/ui/shared/settings-rows';
import { Input, InputNumber, Typography } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import { keyStanding, type MockSettings } from './mock-draft';

const { Text } = Typography;

interface MockSettingsTabProps {
  mockUid: string;
  /** The workspace's mocks — where a key is looked for. */
  mocks: readonly Mock[];
  value: MockSettings;
  saved: MockSettings;
  onChange: (patch: Partial<MockSettings>) => void;
}

interface SettingRowProps {
  label: string;
  unsaved: boolean;
  error?: string;
  warnings?: readonly string[];
  hint: string;
  testId: string;
  children: React.ReactNode;
}

const SettingRow: React.FC<SettingRowProps> = ({ label, unsaved, error, warnings = [], hint, testId, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }} data-testid={testId}>
    <div className="rules-settings-row" style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 28 }}>
      <Text style={{ fontSize: 13 }}>{label}</Text>
      {unsaved && <ModifiedDot unsaved />}
      <span style={{ flex: 1 }} />
      {children}
    </div>
    {error !== undefined && (
      <Text type="danger" style={{ fontSize: 11, marginBottom: 4 }} data-testid={`${testId}-error`}>
        {error}
      </Text>
    )}
    {error === undefined &&
      warnings.map((warning) => (
        <Text key={warning} type="warning" style={{ fontSize: 11, marginBottom: 4 }} data-testid={`${testId}-warning`}>
          {warning}
        </Text>
      ))}
    {error === undefined && warnings.length === 0 && (
      <Text
        type="secondary"
        style={{ fontSize: 11, marginBottom: 4, alignSelf: 'flex-end', width: CONTROL_WIDTH, overflowWrap: 'anywhere' }}
        data-testid={`${testId}-hint`}
      >
        {hint}
      </Text>
    )}
  </div>
);

const MockSettingsTab: React.FC<MockSettingsTabProps> = ({ mockUid, mocks, value, saved, onChange }) => {
  const t = useT();
  const { requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests } = useRequests();

  const keyValid = isValidMockKey(value.key);
  // Two keys that differ only by case are one key: such a change breaks no reference.
  const keyChanged = value.key.toLowerCase() !== saved.key.toLowerCase();
  const naming = useMemo(() => {
    if (!keyChanged) return 0;
    const all = [requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests].flat();
    return all.filter((request) => namesMockKey(collectTemplateStringsDeep(request), saved.key)).length;
  }, [keyChanged, saved.key, requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests]);

  const standing = keyValid ? keyStanding(mocks, mockUid, value.key) : { is: 'alone' as const };
  const reference = mockReference(value.key);
  const keyWarnings: string[] = [];
  if (standing.is === 'duplicate') {
    keyWarnings.push(t('workbench.editors.mock.settings.keyDuplicate', { reference, name: standing.other.name }));
  }
  if (standing.is === 'shared') {
    keyWarnings.push(t('workbench.editors.mock.settings.keyShared', { reference, name: standing.other.name }));
  }
  if (naming > 0) {
    keyWarnings.push(
      t('workbench.editors.mock.settings.keyInUse', { count: naming, reference: mockReference(saved.key) }),
    );
  }

  const keyLabel = t('workbench.editors.mock.key');
  const portLabel = t('workbench.editors.mock.port');

  return (
    <div className="oh-mock-settings" data-testid="mock-settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 560 }}>
        <SettingRow
          label={keyLabel}
          unsaved={value.key !== saved.key}
          error={keyValid ? undefined : t('workbench.editors.mock.settings.keyInvalid')}
          warnings={keyWarnings}
          hint={t('workbench.editors.mock.settings.keyHint', { reference })}
          testId="mock-settings-key-row"
        >
          <Input
            size="small"
            className="oh-wf-code"
            aria-label={keyLabel}
            data-testid="mock-settings-key"
            value={value.key}
            onChange={(e) => onChange({ key: e.target.value })}
            maxLength={MOCK_KEY_MAX_LENGTH}
            status={keyValid ? undefined : 'error'}
            style={{ width: CONTROL_WIDTH }}
          />
        </SettingRow>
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
