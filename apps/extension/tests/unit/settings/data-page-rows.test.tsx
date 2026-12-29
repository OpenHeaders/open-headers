// @vitest-environment jsdom
/**
 * Settings › Application › Data — one row a subject, its buttons side by
 * side.
 *
 * Pins:
 *   - the page's rows are these and no other: no row of its own for an
 *     export, a clear or a reset, and no list of the workspace's files;
 *   - a row draws its buttons in the order the setting lists them, and
 *     its `(i)` lists each by the button's name;
 *   - a button that wipes asks in the app's confirm over it, never the
 *     browser's: nothing runs on the no, and on the yes the host is
 *     asked and its answer said — a host that does not answer says
 *     nothing;
 *   - Export hands the host's list to the download;
 *   - Import writes each setting the file names through that setting's
 *     own schema and says how many of them it took; a file that names
 *     no setting, or is no JSON, is said to be no settings export;
 *   - the search finds a row by a button's name and by a button's own
 *     sentence.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/data';
import '@openheaders/ui/workbench/settings/schema/files';
import SettingRow from '@openheaders/ui/workbench/settings/fields/SettingRow';
import { byCategory, requireDef } from '@openheaders/ui/workbench/settings/registry';
import { searchSettings } from '@openheaders/ui/workbench/settings/search';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get as getSetting,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import type { SettingKey } from '@openheaders/ui/workbench/settings/types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, mockDownloadJson } = vi.hoisted(() => ({ mockCall: vi.fn(), mockDownloadJson: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: { call: mockCall, subscribe: vi.fn(), broadcast: vi.fn(), presence: vi.fn() },
}));

vi.mock('@openheaders/ui/workbench/settings/download-json', () => ({ downloadJson: mockDownloadJson }));

// The row resolver reaches every field kind; the code field's editor is
// Monaco, which probes the clipboard at module load — not this pin's subject.
vi.mock('@openheaders/ui/workbench/settings/fields/CodeField', () => ({ default: () => null }));

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const LOG_QUESTION = 'Clear the diagnostic log? This drops every buffered event.';
const NO_EXPORT = 'That file is not a settings export.';

function renderRow(key: SettingKey) {
  return render(
    <App>
      <SettingRow def={requireDef(key)} />
    </App>,
  );
}

function press(control: HTMLElement | null | undefined): void {
  if (!control) throw new Error('the control is not drawn');
  fireEvent.click(control);
}

/** The row's own buttons, by their words, in the order they are drawn. */
const rowButtons = (container: HTMLElement): string[] =>
  [...container.querySelectorAll('.settings-field-row button.ant-btn')].map((button) => button.textContent ?? '');

/**
 * Press Import and hand its picker a file: the row makes its own file
 * input and opens it, so the input is caught at that click.
 */
async function importFile(text: string): Promise<void> {
  let picker: HTMLInputElement | undefined;
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (this: HTMLInputElement) {
    picker = this;
  });
  press(screen.getByText('Import…'));
  await waitFor(() => expect(picker).toBeDefined());
  if (!picker) throw new Error('Import opened no picker');
  Object.defineProperty(picker, 'files', { value: [new File([text], 'settings.json', { type: 'application/json' })] });
  picker.onchange?.(new Event('change'));
}

beforeEach(async () => {
  mockCall.mockReset();
  mockDownloadJson.mockReset();
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  __resetStoreForTests();
});

describe('the Data page, one row a subject', () => {
  it('holds these rows and no other', () => {
    expect(byCategory('data').map((def) => `${def.subcategory}/${def.key}`)).toEqual([
      'diagnostics/data.logLevel',
      'settings/data.settingsBackup',
      'diagnostics/data.saveDiagnosticsBundle',
      'diagnostics/data.diagnosticLog',
      'importReports/data.importReports',
      'removal/data.removeLocalData',
    ]);
  });

  it('a row draws its buttons in the order the setting lists them, under its own short label', () => {
    const backup = renderRow('data.settingsBackup');
    expect(screen.getByText('Backup:')).toBeTruthy();
    expect(rowButtons(backup.container)).toEqual(['Export', 'Import…']);
    cleanup();

    const log = renderRow('data.diagnosticLog');
    expect(screen.getByText('Log:')).toBeTruthy();
    expect(rowButtons(log.container)).toEqual(['Export', 'Clear']);
    cleanup();

    const reports = renderRow('data.importReports');
    expect(screen.getByText('Reports:')).toBeTruthy();
    expect(rowButtons(reports.container)).toEqual(['Export', 'Clear']);
  });

  it("a row's (i) lists each button by its name, with the button's own sentence", async () => {
    renderRow('data.settingsBackup');

    press(screen.getByLabelText('About Backup'));

    expect(await screen.findByText('Download all settings as a JSON file.')).toBeTruthy();
    expect(screen.getByText('Load settings from a previously exported JSON file.')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });
});

describe('a button that wipes, on the Data page', () => {
  it("asks in the app's confirm, never the browser's, and runs nothing on the no", async () => {
    const browserAsked = vi.spyOn(window, 'confirm');
    renderRow('data.diagnosticLog');

    press(screen.getByText('Clear'));
    expect(await screen.findByText(LOG_QUESTION)).toBeTruthy();
    press(screen.getByText('Cancel'));

    expect(mockCall).not.toHaveBeenCalled();
    expect(browserAsked).not.toHaveBeenCalled();
  });

  it("on the yes asks the host and says the host's answer", async () => {
    mockCall.mockResolvedValue({ success: true });
    renderRow('data.diagnosticLog');

    press(screen.getByText('Clear'));
    await screen.findByText(LOG_QUESTION);
    // The confirm's yes carries the button's name: the second "Clear" while it is open.
    press(screen.getAllByText('Clear').at(-1));

    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('clearObservabilityLog'));
    expect(await screen.findByText('Diagnostic log cleared.')).toBeTruthy();
  });

  it('says nothing where the host does not answer the clear', async () => {
    mockCall.mockRejectedValue(new Error('no such call'));
    renderRow('data.importReports');

    press(screen.getByText('Clear'));
    await screen.findByText('Clear import reports for this workspace? This cannot be undone.');
    press(screen.getAllByText('Clear').at(-1));

    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('clearImportReports'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText('Import reports cleared.')).toBeNull();
  });
});

describe('Export, on the Data page', () => {
  it("hands the host's diagnostic log to the download", async () => {
    const entries = [{ at: 1, kind: 'rule-rebuild' }];
    mockCall.mockResolvedValue({ entries });
    renderRow('data.diagnosticLog');

    press(screen.getByText('Export'));

    await waitFor(() => expect(mockDownloadJson).toHaveBeenCalledTimes(1));
    expect(mockCall).toHaveBeenCalledWith('getObservabilityLog');
    expect(mockDownloadJson).toHaveBeenCalledWith(expect.stringMatching(/^openheaders-log-[^:]+\.json$/), {
      exportedAt: expect.any(String),
      entries,
    });
  });

  it('hands the settings to the download by their keys, a row that holds no value not among them', () => {
    renderRow('data.settingsBackup');

    press(screen.getByText('Export'));

    expect(mockDownloadJson).toHaveBeenCalledTimes(1);
    const [filename, settings] = mockDownloadJson.mock.calls[0];
    expect(filename).toMatch(/^openheaders-settings-\d{4}-\d\d-\d\d\.json$/);
    expect(settings).toMatchObject({ 'data.logLevel': 'info' });
    expect(Object.keys(settings)).not.toContain('data.settingsBackup');
    expect(Object.keys(settings)).not.toContain('data.diagnosticLog');
    expect(Object.keys(settings)).not.toContain('data.filesBrowser');
  });
});

describe('Import, on the Data page', () => {
  it('writes a setting the file names and says how many it took', async () => {
    renderRow('data.settingsBackup');

    await importFile(JSON.stringify({ 'data.logLevel': 'debug', 'not.a.setting': true }));

    expect(await screen.findByText('Settings imported: 1 of 1.')).toBeTruthy();
    expect(getSetting('data.logLevel')).toBe('debug');
  });

  it('does not count the files list an older export still names', async () => {
    renderRow('data.settingsBackup');

    await importFile(JSON.stringify({ 'data.logLevel': 'debug', 'data.filesBrowser': '' }));

    expect(await screen.findByText('Settings imported: 1 of 1.')).toBeTruthy();
  });

  it("leaves out a value its setting's own schema refuses, and the count says so", async () => {
    renderRow('data.settingsBackup');

    await importFile(JSON.stringify({ 'data.logLevel': 'loudest' }));

    expect(await screen.findByText('Settings imported: 0 of 1.')).toBeTruthy();
    expect(getSetting('data.logLevel')).toBe('info');
  });

  it.each([
    ['names no setting', JSON.stringify({ rules: [] })],
    ['is a list', JSON.stringify(['data.logLevel'])],
    ['is no JSON', 'data.logLevel = debug'],
  ])('says a file that %s is no settings export', async (_what, text) => {
    renderRow('data.settingsBackup');

    await importFile(text);

    expect(await screen.findByText(NO_EXPORT)).toBeTruthy();
    expect(getSetting('data.logLevel')).toBe('info');
  });
});

describe("the search over the Data page's joined rows", () => {
  const found = (query: string): string[] => searchSettings(query).map((result) => result.def.key);

  it("finds a row by a button's name and by a button's own sentence", () => {
    expect(found('import')).toContain('data.settingsBackup');
    expect(found('previously exported')).toContain('data.settingsBackup');
    expect(found('buffered')).toContain('data.diagnosticLog');
  });

  it("finds the Files list, on its own page, by its buttons' subjects", () => {
    expect(found('upload')).toContain('data.filesBrowser');
    expect(found('manifest')).toContain('data.filesBrowser');
  });
});
