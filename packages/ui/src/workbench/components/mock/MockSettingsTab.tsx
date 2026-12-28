/**
 * MockSettingsTab — a mock's port and who may call it, each a row of
 * the request Settings tab's shape: a label, a control, one line under
 * it. The port has no default to return to, so no row carries an undo.
 *
 * The pages are written as a person writes them and kept as a browser
 * sends them; an entry that names no page is left out and the row says
 * so. A key is asked by the switch; the row under it picks the vault
 * secret that holds it — the mock keeps the secret's name alone. A key
 * asked with no secret picked is a draft that does not save.
 *
 * Whether the devices on the network are answered is this device's own
 * word, no part of the draft: its row carries no unsaved mark, and
 * shows only where the mock's place is one a Start can ask it of.
 */

import { callerKeyForSecret, callerKeySecret, MOCK_CALLER_KEY_HEADER } from '@openheaders/core/mock';
import { MAX_PORT, MIN_UNPRIVILEGED_PORT } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useVault } from '@openheaders/ui/shared/hooks/readers/useVault';
import { CONTROL_WIDTH, DependentRows, ModifiedDot } from '@openheaders/ui/shared/settings-rows';
import { InputNumber, Select, Switch, Typography } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { type MockSettings, namedOrigins, sameOrigins } from './mock-draft';
import type { MockOtherDevices } from './use-mock-other-devices';

const { Text } = Typography;

/** The vault's secrets a key can be: a value that stays as it is from Start to Stop. */
const KEY_SECRET_KINDS: ReadonlySet<string> = new Set(['string', 'secret-manager']);

interface MockSettingsTabProps {
  value: MockSettings;
  saved: MockSettings;
  onChange: (settings: MockSettings) => void;
  /** This device's word for the mock; absent where the mock's place is not one a Start can ask it of. */
  otherDevices?: MockOtherDevices;
}

interface SettingRowProps {
  label: string;
  unsaved: boolean;
  hint: string;
  /** The line under the row says what was not taken. */
  refused?: boolean;
  testId: string;
  children: React.ReactNode;
}

const SettingRow: React.FC<SettingRowProps> = ({ label, unsaved, hint, refused, testId, children }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }} data-testid={testId}>
    <div className="rules-settings-row" style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 28 }}>
      <Text style={{ fontSize: 13 }}>{label}</Text>
      {unsaved && <ModifiedDot unsaved />}
      <span style={{ flex: 1 }} />
      {children}
    </div>
    <Text
      type={refused === true ? 'warning' : 'secondary'}
      style={{ fontSize: 11, marginBottom: 4, alignSelf: 'flex-end', width: CONTROL_WIDTH, overflowWrap: 'anywhere' }}
      data-testid={`${testId}-hint`}
    >
      {hint}
    </Text>
  </div>
);

const MockSettingsTab: React.FC<MockSettingsTabProps> = ({ value, saved, onChange, otherDevices }) => {
  const t = useT();
  const { vault } = useVault();
  const [refusedOrigin, setRefusedOrigin] = useState<string | null>(null);
  const portLabel = t('workbench.editors.mock.port');
  const originsLabel = t('workbench.editors.mock.settings.origins');
  const keyLabel = t('workbench.editors.mock.settings.callerKey');
  const secretLabel = t('workbench.editors.mock.settings.callerKeySecret');
  const otherDevicesLabel = t('workbench.editors.mock.settings.otherDevices');

  const { port, allowedOrigins, callerKey } = value;
  const settings = (next: { port?: number; allowedOrigins?: string[] }, key: string | undefined): MockSettings => ({
    port: next.port ?? port,
    allowedOrigins: next.allowedOrigins ?? allowedOrigins,
    ...(key !== undefined ? { callerKey: key } : {}),
  });

  const secret = callerKey === undefined ? null : callerKeySecret(callerKey);
  const secrets = vault.secrets.filter((held) => KEY_SECRET_KINDS.has(held.kind)).map((held) => held.name);
  // A secret the mock names and this vault does not hold stays picked: it may be another person's to have.
  const secretOptions = (secret === null || secrets.includes(secret) ? secrets : [secret, ...secrets]).map((name) => ({
    value: name,
    label: name,
  }));

  return (
    <div className="oh-mock-settings" data-testid="mock-settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxWidth: 560 }}>
        <SettingRow
          label={portLabel}
          unsaved={port !== saved.port}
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
            value={port}
            onChange={(next) => {
              if (next !== null) onChange(settings({ port: next }, callerKey));
            }}
            style={{ width: CONTROL_WIDTH }}
          />
        </SettingRow>
        <SettingRow
          label={originsLabel}
          unsaved={!sameOrigins(allowedOrigins, saved.allowedOrigins)}
          hint={
            refusedOrigin === null
              ? t('workbench.editors.mock.settings.originsHint')
              : t('workbench.editors.mock.settings.originRefused', { entry: refusedOrigin })
          }
          refused={refusedOrigin !== null}
          testId="mock-settings-origins-row"
        >
          <Select
            mode="tags"
            size="small"
            className="oh-wf-code"
            aria-label={originsLabel}
            data-testid="mock-settings-origins"
            value={allowedOrigins}
            onChange={(entries: string[]) => {
              const { origins, refused } = namedOrigins(entries);
              setRefusedOrigin(refused);
              onChange(settings({ allowedOrigins: origins }, callerKey));
            }}
            placeholder={t('workbench.editors.mock.settings.originsPlaceholder')}
            open={false}
            suffixIcon={null}
            tokenSeparators={[',', ' ']}
            style={{ width: CONTROL_WIDTH }}
          />
        </SettingRow>
        <SettingRow
          label={keyLabel}
          unsaved={(callerKey === undefined) !== (saved.callerKey === undefined)}
          hint={t('workbench.editors.mock.settings.callerKeyHint', { header: MOCK_CALLER_KEY_HEADER })}
          testId="mock-settings-caller-key-row"
        >
          <Switch
            size="small"
            aria-label={keyLabel}
            data-testid="mock-settings-caller-key"
            checked={callerKey !== undefined}
            onChange={(asked) => onChange(settings({}, asked ? (saved.callerKey ?? '') : undefined))}
            checkedChildren={t('shared.settingsRows.enabled')}
            unCheckedChildren={t('shared.settingsRows.disabled')}
          />
        </SettingRow>
        {callerKey !== undefined && (
          <DependentRows>
            <SettingRow
              label={secretLabel}
              unsaved={callerKey !== saved.callerKey}
              hint={t('workbench.editors.mock.settings.callerKeySecretHint')}
              testId="mock-settings-caller-key-secret-row"
            >
              <Select
                size="small"
                aria-label={secretLabel}
                data-testid="mock-settings-caller-key-secret"
                value={secret ?? undefined}
                onChange={(name: string) => onChange(settings({}, callerKeyForSecret(name)))}
                options={secretOptions}
                showSearch
                optionFilterProp="label"
                placeholder={t('workbench.editors.mock.settings.callerKeySecretPlaceholder')}
                notFoundContent={t('workbench.editors.mock.settings.callerKeyNoSecrets')}
                popupMatchSelectWidth={false}
                style={{ width: CONTROL_WIDTH }}
              />
            </SettingRow>
          </DependentRows>
        )}
        {otherDevices !== undefined && (
          <SettingRow
            label={otherDevicesLabel}
            unsaved={false}
            hint={t('workbench.editors.mock.settings.otherDevicesHint')}
            testId="mock-settings-other-devices-row"
          >
            <Switch
              size="small"
              aria-label={otherDevicesLabel}
              data-testid="mock-settings-other-devices"
              checked={otherDevices.on}
              onChange={otherDevices.turn}
              checkedChildren={t('shared.settingsRows.enabled')}
              unCheckedChildren={t('shared.settingsRows.disabled')}
            />
          </SettingRow>
        )}
      </div>
    </div>
  );
};

export default MockSettingsTab;
