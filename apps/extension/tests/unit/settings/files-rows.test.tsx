// @vitest-environment jsdom
/**
 * Settings › Data › Files — the three rows around the list: "Upload…",
 * "Export manifest" and "Clear all".
 *
 * Pins:
 *   - on a surface that hands the rows no answers, all three are drawn;
 *   - a read-only member keeps "Export manifest" alone;
 *   - each write follows its own answer: the upload with no "Clear all",
 *     "Clear all" with no upload;
 *   - "Upload…" opens the picker of the device and hands the picked file
 *     to the page's files provider;
 *   - "Clear all" asks first, then removes every listed file through the
 *     provider, and none when the answer is no;
 *   - "Export manifest" downloads the list the provider holds.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/data';
import type { FileRef } from '@openheaders/core/files';
import { FileOffersProvider } from '@openheaders/ui/workbench/offers/FileOffersContext';
import type { FileOffers } from '@openheaders/ui/workbench/offers/file-offers';
import SettingRow from '@openheaders/ui/workbench/settings/fields/SettingRow';
import { getDef } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import type { SettingKey } from '@openheaders/ui/workbench/settings/types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUploadFile, mockDeleteFile, mockDownloadJson } = vi.hoisted(() => ({
  mockUploadFile: vi.fn(),
  mockDeleteFile: vi.fn(),
  mockDownloadJson: vi.fn(),
}));

const NOTES: FileRef = {
  fileId: 'file:00000000-0000-4000-8000-000000000001',
  hash: `sha256:${'ab'.repeat(32)}`,
  filename: 'team-notes.txt',
  mimeType: 'text/plain',
  size: 22,
};
const TERMS: FileRef = { ...NOTES, fileId: 'file:00000000-0000-4000-8000-000000000002', filename: 'team-terms.txt' };

vi.mock('@openheaders/ui/shared/hooks/readers/useFiles', () => ({
  useFiles: () => ({
    files: [NOTES, TERMS],
    isReady: true,
    uploadFile: mockUploadFile,
    deleteFile: mockDeleteFile,
    renameFile: vi.fn(),
    readFile: vi.fn(),
  }),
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

const ROWS: readonly SettingKey[] = ['data.uploadFile', 'data.exportFilesManifest', 'data.clearAllFiles'];
const CLEAR_CONFIRM = 'Delete every file in this workspace? Multipart parts referencing them will error on send.';

const NEITHER: FileOffers = { upload: false, rename: false, delete: false };
const UPLOAD_ALONE: FileOffers = { upload: true, rename: false, delete: false };
const DELETE_ALONE: FileOffers = { upload: false, rename: false, delete: true };

const Rows: React.FC = () => (
  <>
    {ROWS.map((key) => {
      const def = getDef(key);
      if (!def) throw new Error(`${key} not registered`);
      return <SettingRow key={key} def={def} />;
    })}
  </>
);

function renderRows(offers?: FileOffers) {
  const rows = <Rows />;
  return render(<App>{offers ? <FileOffersProvider offers={offers}>{rows}</FileOffersProvider> : rows}</App>);
}

// Each read by its text: a lookup by role costs seconds here.
const upload = (): HTMLElement | null => screen.queryByText('Upload…');
const exportManifest = (): HTMLElement | null => screen.queryByText('Export manifest');
const clearAll = (): HTMLElement | null => screen.queryByText('Clear all');

function press(control: HTMLElement | null): void {
  if (!control) throw new Error('the control is not drawn');
  fireEvent.click(control);
}

beforeEach(async () => {
  mockUploadFile.mockReset();
  mockUploadFile.mockResolvedValue(null);
  mockDeleteFile.mockReset();
  mockDeleteFile.mockResolvedValue(true);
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

describe("the rows around Settings' Files list, by what may be written to the workspace's files", () => {
  it('on a surface handed no answers all three rows are drawn', () => {
    renderRows();

    expect(screen.getByText('Upload File:')).toBeTruthy();
    expect(upload()).toBeTruthy();
    expect(exportManifest()).toBeTruthy();
    expect(screen.getByText('Clear All Files:')).toBeTruthy();
    expect(clearAll()).toBeTruthy();
  });

  it('a read-only member keeps "Export manifest" alone: no upload row, no "Clear all" row', () => {
    renderRows(NEITHER);

    expect(exportManifest()).toBeTruthy();
    expect(upload()).toBeNull();
    expect(screen.queryByText('Upload File:')).toBeNull();
    expect(clearAll()).toBeNull();
    expect(screen.queryByText('Clear All Files:')).toBeNull();
  });

  it('who may add a file and not remove one has the upload and no "Clear all"', () => {
    renderRows(UPLOAD_ALONE);

    expect(upload()).toBeTruthy();
    expect(exportManifest()).toBeTruthy();
    expect(clearAll()).toBeNull();
  });

  it('who may remove a file and not add one has "Clear all" and no upload', () => {
    renderRows(DELETE_ALONE);

    expect(clearAll()).toBeTruthy();
    expect(exportManifest()).toBeTruthy();
    expect(upload()).toBeNull();
  });

  it('"Upload…" opens the picker of the device and hands the picked file to the files provider', async () => {
    const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    const { container } = renderRows();
    const picker = container.querySelector('input[type="file"]');
    if (!picker) throw new Error('the upload row draws no picker');

    press(upload());
    expect(opened).toHaveBeenCalledTimes(1);

    const picked = new File(['team notes\n'], 'team-notes.txt', { type: 'text/plain' });
    fireEvent.change(picker, { target: { files: [picked] } });

    await waitFor(() => expect(mockUploadFile).toHaveBeenCalledWith(picked, 'team-notes.txt'));
    expect(mockUploadFile).toHaveBeenCalledTimes(1);
  });

  it('"Clear all" asks first, then removes every listed file through the files provider', async () => {
    const asked = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderRows();

    press(clearAll());

    await waitFor(() => expect(mockDeleteFile).toHaveBeenCalledTimes(2));
    expect(asked).toHaveBeenCalledWith(CLEAR_CONFIRM);
    expect(mockDeleteFile.mock.calls).toEqual([[NOTES.fileId], [TERMS.fileId]]);
  });

  it('"Clear all" removes nothing when the answer is no', async () => {
    const asked = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderRows();

    press(clearAll());

    await waitFor(() => expect(asked).toHaveBeenCalledTimes(1));
    expect(mockDeleteFile).not.toHaveBeenCalled();
  });

  it('"Export manifest" downloads the list the files provider holds', () => {
    renderRows(NEITHER);

    press(exportManifest());

    expect(mockDownloadJson).toHaveBeenCalledTimes(1);
    expect(mockDownloadJson).toHaveBeenCalledWith(expect.stringMatching(/^openheaders-files-.+\.json$/), {
      exportedAt: expect.any(String),
      files: [NOTES, TERMS],
    });
  });
});
