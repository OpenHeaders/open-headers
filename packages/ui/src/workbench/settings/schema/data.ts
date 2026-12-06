/**
 * Data category — diagnostics and destructive maintenance actions.
 *
 * The action handlers operate on the live settings store via its
 * public API. Anything that would wipe user-visible data prompts
 * through window.confirm first; ActionField styles destructive
 * buttons via `action.danger`.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { hasCapability } from '@openheaders/core/capabilities';
import { lazy } from 'react';
import * as v from 'valibot';
import ClearAllFilesRow from '../components/files/clear-all-files-row';
import ExportFilesManifestRow from '../components/files/export-files-manifest-row';
import UploadFileRow from '../components/files/upload-file-row';
import { saveDiagnosticsBundle } from '../diagnostics-bundle';
import { downloadJson } from '../download-json';
import { allDefs, registerSetting } from '../registry';
import { isPersistedSetting, snapshotSettings } from '../settings-snapshot';
import { reset as resetSetting, set as setStoreValue } from '../store';
import type { SettingKey, SettingsMap } from '../types';

const LocalDataRemovalRow = lazy(() => import('../components/local-data-removal-row'));

const logLevelSchema = v.picklist(['error', 'warn', 'info', 'debug']);
export type LogLevel = v.InferOutput<typeof logLevelSchema>;

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'data.logLevel': LogLevel;
    'data.exportSettings': string;
    'data.importSettings': string;
    'data.resetAllSettings': string;
    'data.saveDiagnosticsBundle': string;
    'data.exportObservabilityLog': string;
    'data.clearObservabilityLog': string;
    'data.exportImportReports': string;
    'data.clearImportReports': string;
    'data.uploadFile': string;
    'data.exportFilesManifest': string;
    'data.clearAllFiles': string;
    'data.filesBrowser': string;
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

function pickJsonFile(): Promise<unknown | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve(JSON.parse(String(reader.result)));
        } catch {
          resolve(null);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}

// ── Action fields ────────────────────────────────────────────────────

registerSetting({
  key: 'data.exportSettings',
  subcategory: 'settings',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.exportSettings.label',
  descriptionKey: 'workbench.settings.def.data.exportSettings.description',
  category: 'data',
  tags: ['export', 'backup', 'download', 'json'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.exportSettings.action.label',
    run: () => {
      downloadJson(`openheaders-settings-${new Date().toISOString().slice(0, 10)}.json`, snapshotSettings());
    },
  },
});

registerSetting({
  key: 'data.importSettings',
  subcategory: 'settings',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.importSettings.label',
  descriptionKey: 'workbench.settings.def.data.importSettings.description',
  category: 'data',
  tags: ['import', 'restore', 'upload', 'json'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.importSettings.action.label',
    run: async () => {
      const parsed = await pickJsonFile();
      if (!parsed || typeof parsed !== 'object') return;
      const dict = parsed as Record<string, unknown>;
      for (const def of allDefs()) {
        if (!isPersistedSetting(def.type)) continue;
        if (!(def.key in dict)) continue;
        const result = v.safeParse(def.schema, dict[def.key]);
        if (result.success) {
          setStoreValue(def.key as SettingKey, result.output as SettingsMap[SettingKey]);
        }
      }
    },
  },
});

// The diagnostic bundle (the error reports plan §4.5): one zip with the
// host's log files, the diagnostic log, the status snapshot, this
// session's telemetry as the inspector shows it, the settings snapshot
// and the system facts — composed here, saved where the person chooses,
// sent nowhere. Registered first so it leads the Diagnostics group.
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
  action: {
    labelKey: 'workbench.settings.def.data.saveDiagnosticsBundle.action.label',
    run: () => saveDiagnosticsBundle(),
  },
});

registerSetting({
  key: 'data.exportObservabilityLog',
  subcategory: 'diagnostics',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.exportObservabilityLog.label',
  descriptionKey: 'workbench.settings.def.data.exportObservabilityLog.description',
  category: 'data',
  tags: ['export', 'log', 'diagnostic', 'observability', 'bug-report', 'triage'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.exportObservabilityLog.action.label',
    run: async () => {
      const resp = await hostBridge.call('getObservabilityLog').catch(() => null);
      const entries = resp?.entries ?? [];
      downloadJson(`openheaders-log-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`, {
        exportedAt: new Date().toISOString(),
        entries,
      });
    },
  },
});

registerSetting({
  key: 'data.clearObservabilityLog',
  subcategory: 'diagnostics',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.clearObservabilityLog.label',
  descriptionKey: 'workbench.settings.def.data.clearObservabilityLog.description',
  category: 'data',
  tags: ['clear', 'log', 'diagnostic', 'observability', 'reset'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.clearObservabilityLog.action.label',
    danger: true,
    run: async (t) => {
      if (!window.confirm(t('workbench.settings.def.data.clearObservabilityLog.confirm'))) return;
      await hostBridge.call('clearObservabilityLog').catch(() => null);
    },
  },
});

registerSetting({
  key: 'data.exportImportReports',
  subcategory: 'importReports',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.exportImportReports.label',
  descriptionKey: 'workbench.settings.def.data.exportImportReports.description',
  category: 'data',
  tags: ['export', 'import', 'curl', 'har', 'report', 'audit'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.exportImportReports.action.label',
    run: async () => {
      const resp = await hostBridge.call('listImportReports', {}).catch(() => null);
      const reports = resp?.reports ?? [];
      downloadJson(`openheaders-import-reports-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`, {
        exportedAt: new Date().toISOString(),
        reports,
      });
    },
  },
});

registerSetting({
  key: 'data.clearImportReports',
  subcategory: 'importReports',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.clearImportReports.label',
  descriptionKey: 'workbench.settings.def.data.clearImportReports.description',
  category: 'data',
  tags: ['clear', 'import', 'curl', 'har', 'report', 'reset'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.clearImportReports.action.label',
    danger: true,
    run: async (t) => {
      if (!window.confirm(t('workbench.settings.def.data.clearImportReports.confirm'))) return;
      await hostBridge.call('clearImportReports').catch(() => null);
    },
  },
});

// The Files section reads and writes the workspace's files through the
// page's files provider, which a plain handler cannot reach: each of the
// three rows around the list owns its button.
registerSetting({
  key: 'data.uploadFile',
  subcategory: 'files',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.uploadFile.label',
  descriptionKey: 'workbench.settings.def.data.uploadFile.description',
  category: 'data',
  tags: ['file', 'blob', 'upload', 'multipart', 'attachment'],
  scope: 'user',
  customEditor: UploadFileRow,
});

registerSetting({
  key: 'data.exportFilesManifest',
  subcategory: 'files',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.exportFilesManifest.label',
  descriptionKey: 'workbench.settings.def.data.exportFilesManifest.description',
  category: 'data',
  tags: ['file', 'blob', 'export', 'manifest', 'audit'],
  scope: 'user',
  customEditor: ExportFilesManifestRow,
});

registerSetting({
  key: 'data.filesBrowser',
  subcategory: 'files',
  type: 'files-browser',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.filesBrowser.label',
  descriptionKey: 'workbench.settings.def.data.filesBrowser.description',
  category: 'data',
  tags: ['file', 'blob', 'browser', 'download', 'preview', 'attachment'],
  scope: 'user',
});

registerSetting({
  key: 'data.clearAllFiles',
  subcategory: 'files',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.clearAllFiles.label',
  descriptionKey: 'workbench.settings.def.data.clearAllFiles.description',
  category: 'data',
  tags: ['file', 'blob', 'clear', 'delete', 'reset'],
  scope: 'user',
  customEditor: ClearAllFilesRow,
});

registerSetting({
  key: 'data.resetAllSettings',
  subcategory: 'settings',
  type: 'action',
  default: '',
  schema: actionSchema,
  labelKey: 'workbench.settings.def.data.resetAllSettings.label',
  descriptionKey: 'workbench.settings.def.data.resetAllSettings.description',
  category: 'data',
  tags: ['reset', 'defaults', 'restore'],
  scope: 'user',
  action: {
    labelKey: 'workbench.settings.def.data.resetAllSettings.action.label',
    danger: true,
    run: (t) => {
      if (!window.confirm(t('workbench.settings.def.data.resetAllSettings.confirm'))) return;
      for (const def of allDefs()) {
        if (!isPersistedSetting(def.type)) continue;
        resetSetting(def.key as SettingKey);
      }
    },
  },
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
