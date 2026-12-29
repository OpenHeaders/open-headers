/**
 * Data category — the settings as one file, diagnostics and import
 * reports.
 *
 * An action row lists its buttons; each handler works on the live
 * settings store or the host bridge and says what the page shows once
 * it has run. A button that wipes something carries its question, which
 * the row asks in the app's small confirm before the handler runs.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { lazy } from 'react';
import * as v from 'valibot';
import { saveDiagnosticsBundle } from '../diagnostics-bundle';
import { downloadJson } from '../download-json';
import { allDefs, registerSetting } from '../registry';
import { isPersistedSetting, snapshotSettings } from '../settings-snapshot';
import { set as setStoreValue } from '../store';
import type { SayOutcome, SettingKey, SettingsMap } from '../types';

const LocalDataRemovalRow = lazy(() => import('../components/local-data-removal-row'));

const logLevelSchema = v.picklist(['error', 'warn', 'info', 'debug']);
export type LogLevel = v.InferOutput<typeof logLevelSchema>;

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'data.logLevel': LogLevel;
    'data.settingsBackup': string;
    'data.saveDiagnosticsBundle': string;
    'data.diagnosticLog': string;
    'data.importReports': string;
    'data.removeLocalData': string;
  }
}

// ── Real preference ──────────────────────────────────────────────────

registerSetting({
  key: 'data.logLevel',
  subcategory: 'diagnostics',
  type: 'enum',
  default: 'info',
  schema: logLevelSchema,
  labelKey: 'workbench.settings.def.data.logLevel.label',
  descriptionKey: 'workbench.settings.def.data.logLevel.description',
  category: 'data',
  tags: ['log', 'debug', 'verbose', 'diagnostics'],
  scope: 'user',
  enumOptions: [
    {
      value: 'error',
      labelKey: 'workbench.settings.def.data.logLevel.option.error.label',
      descriptionKey: 'workbench.settings.def.data.logLevel.option.error.description',
    },
    {
      value: 'warn',
      labelKey: 'workbench.settings.def.data.logLevel.option.warn.label',
      descriptionKey: 'workbench.settings.def.data.logLevel.option.warn.description',
    },
    {
      value: 'info',
      labelKey: 'workbench.settings.def.data.logLevel.option.info.label',
      descriptionKey: 'workbench.settings.def.data.logLevel.option.info.description',
    },
    {
      value: 'debug',
      labelKey: 'workbench.settings.def.data.logLevel.option.debug.label',
      descriptionKey: 'workbench.settings.def.data.logLevel.option.debug.description',
    },
  ],
});

// ── Action helpers ───────────────────────────────────────────────────

const actionSchema = v.string();
const settingsFileSchema = v.record(v.string(), v.unknown());

/** A picked file's JSON, or `unreadable` where its text is none. Never settles while the picker is left open. */
function pickJsonFile(): Promise<{ value: unknown } | 'unreadable'> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve({ value: JSON.parse(String(reader.result)) });
        } catch {
          resolve('unreadable');
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}

/** A file name's time: the moment to the second, with no colon. */
function fileStamp(): string {
  return new Date().toISOString().slice(0, 19).replace(/:/g, '-');
}

/**
 * Write every setting a file names over the store's: a value its
 * setting's own schema refuses is left out, and the count of both says
 * so. A file that names no setting is not a settings export.
 */
async function importSettings(t: Translate, say: SayOutcome): Promise<void> {
  const picked = await pickJsonFile();
  const dict = picked === 'unreadable' ? undefined : v.safeParse(settingsFileSchema, picked.value);
  let found = 0;
  let applied = 0;
  if (dict?.success) {
    for (const def of allDefs()) {
      if (!isPersistedSetting(def.type) || !(def.key in dict.output)) continue;
      found += 1;
      const result = v.safeParse(def.schema, dict.output[def.key]);
      if (!result.success) continue;
      setStoreValue(def.key as SettingKey, result.output as SettingsMap[SettingKey]);
      applied += 1;
    }
  }
  if (found === 0) {
    say({ kind: 'error', text: t('workbench.settings.def.data.settingsBackup.import.invalid') });
    return;
  }
  say({
    kind: applied === found ? 'success' : 'warning',
    text: t('workbench.settings.def.data.settingsBackup.import.done', { applied, found }),
  });
}

// ── Settings ─────────────────────────────────────────────────────────

registerSetting({
  key: 'data.settingsBackup',
  subcategory: 'settings',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.settingsBackup.label',
  descriptionKey: 'workbench.settings.def.data.settingsBackup.description',
  category: 'data',
  tags: ['export', 'import', 'backup', 'restore', 'download', 'upload', 'json'],
  scope: 'user',
  actions: [
    {
      labelKey: 'workbench.settings.def.data.settingsBackup.export.label',
      descriptionKey: 'workbench.settings.def.data.settingsBackup.export.description',
      run: () => {
        downloadJson(`openheaders-settings-${new Date().toISOString().slice(0, 10)}.json`, snapshotSettings());
      },
    },
    {
      labelKey: 'workbench.settings.def.data.settingsBackup.import.label',
      descriptionKey: 'workbench.settings.def.data.settingsBackup.import.description',
      run: importSettings,
    },
  ],
});

// ── Diagnostics ──────────────────────────────────────────────────────

// The diagnostic bundle (the error reports plan §4.5): one zip with the
// host's log files, the diagnostic log, the status snapshot, this
// session's telemetry as the inspector shows it, the settings snapshot
// and the system facts — composed here, saved where the person chooses,
// sent nowhere.
registerSetting({
  key: 'data.saveDiagnosticsBundle',
  subcategory: 'diagnostics',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.saveDiagnosticsBundle.label',
  descriptionKey: 'workbench.settings.def.data.saveDiagnosticsBundle.description',
  category: 'data',
  tags: ['diagnostics', 'bundle', 'zip', 'logs', 'bug-report', 'support', 'triage', 'crash'],
  scope: 'user',
  actions: [
    {
      labelKey: 'workbench.settings.def.data.saveDiagnosticsBundle.action.label',
      run: () => saveDiagnosticsBundle(),
    },
  ],
});

registerSetting({
  key: 'data.diagnosticLog',
  subcategory: 'diagnostics',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.diagnosticLog.label',
  descriptionKey: 'workbench.settings.def.data.diagnosticLog.description',
  category: 'data',
  tags: ['export', 'clear', 'log', 'diagnostic', 'observability', 'bug-report', 'triage', 'reset'],
  scope: 'user',
  actions: [
    {
      labelKey: 'workbench.settings.def.data.diagnosticLog.export.label',
      descriptionKey: 'workbench.settings.def.data.diagnosticLog.export.description',
      run: async () => {
        const resp = await hostBridge.call('getObservabilityLog').catch(() => null);
        downloadJson(`openheaders-log-${fileStamp()}.json`, {
          exportedAt: new Date().toISOString(),
          entries: resp?.entries ?? [],
        });
      },
    },
    {
      labelKey: 'workbench.settings.def.data.diagnosticLog.clear.label',
      descriptionKey: 'workbench.settings.def.data.diagnosticLog.clear.description',
      confirmKey: 'workbench.settings.def.data.diagnosticLog.clear.confirm',
      danger: true,
      run: async (t, say) => {
        const resp = await hostBridge.call('clearObservabilityLog').catch(() => null);
        if (resp?.success) say({ kind: 'success', text: t('workbench.settings.def.data.diagnosticLog.clear.done') });
      },
    },
  ],
});

// ── Import reports ───────────────────────────────────────────────────

registerSetting({
  key: 'data.importReports',
  subcategory: 'importReports',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.importReports.label',
  descriptionKey: 'workbench.settings.def.data.importReports.description',
  category: 'data',
  tags: ['export', 'clear', 'import', 'curl', 'har', 'report', 'audit', 'reset'],
  scope: 'user',
  actions: [
    {
      labelKey: 'workbench.settings.def.data.importReports.export.label',
      descriptionKey: 'workbench.settings.def.data.importReports.export.description',
      run: async () => {
        const resp = await hostBridge.call('listImportReports', {}).catch(() => null);
        downloadJson(`openheaders-import-reports-${fileStamp()}.json`, {
          exportedAt: new Date().toISOString(),
          reports: resp?.reports ?? [],
        });
      },
    },
    {
      labelKey: 'workbench.settings.def.data.importReports.clear.label',
      descriptionKey: 'workbench.settings.def.data.importReports.clear.description',
      confirmKey: 'workbench.settings.def.data.importReports.clear.confirm',
      danger: true,
      run: async (t, say) => {
        const resp = await hostBridge.call('clearImportReports').catch(() => null);
        if (resp?.success) say({ kind: 'success', text: t('workbench.settings.def.data.importReports.clear.done') });
      },
    },
  ],
});

// A host that keeps data its uninstall leaves behind offers to remove it:
// the desktop app installed as a Windows package registers the
// capability, and no other host shows the row or its section. The row
// owns its two steps and what it says when the run is refused.
registerSetting({
  key: 'data.removeLocalData',
  subcategory: 'removal',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.removeLocalData.label',
  descriptionKey: 'workbench.settings.def.data.removeLocalData.description',
  category: 'data',
  tags: ['remove', 'delete', 'uninstall', 'data', 'secrets', 'certificate', 'trust', 'capture'],
  scope: 'user',
  when: () => hasCapability('removeLocalData'),
  customEditor: LocalDataRemovalRow,
});
