// @vitest-environment jsdom
/**
 * Settings › API Requests › Files — the list's own buttons on its label
 * line: "Upload…", "Export manifest" and "Clear all", and what the list
 * says while it holds no file.
 *
 * Pins:
 *   - the three stand in the list's own row, on a surface that hands
 *     them no answers;
 *   - a read-only member keeps "Export manifest" alone;
 *   - each write follows its own answer: the upload with no "Clear all",
 *     "Clear all" with no upload;
 *   - "Upload…" opens the picker of the device and hands the picked file
 *     to the page's files provider;
 *   - "Clear all" asks in the app's confirm over the button, removes
 *     every listed file through the provider on the yes, none on the no,
 *     and is greyed over an empty list;
 *   - "Export manifest" downloads the list the provider holds;
 *   - a list with no file keeps its heads and says so where the rows
 *     would stand, with the way to a first file only where the person
 *     may add one.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/files';
import type { FileRef } from '@openheaders/core/files';
import { FileOffersProvider } from '@openheaders/ui/workbench/offers/FileOffersContext';
import type { FileOffers } from '@openheaders/ui/workbench/offers/file-offers';
import SettingRow from '@openheaders/ui/workbench/settings/fields/SettingRow';
import { requireDef } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The table's responsive observer asks matchMedia, which the test page lacks.
window.matchMedia = (query: string): MediaQueryList => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
});

const NOTES: FileRef = {
  fileId: 'file:00000000-0000-4000-8000-000000000001',
  hash: `sha256:${'ab'.repeat(32)}`,
  filename: 'team-notes.txt',
  mimeType: 'text/plain',
  size: 22,
};
const TERMS: FileRef = { ...NOTES, fileId: 'file:00000000-0000-4000-8000-000000000002', filename: 'team-terms.txt' };

const { mockUploadFile, mockDeleteFile, mockDownloadJson, listed } = vi.hoisted(() => ({
  mockUploadFile: vi.fn(),
  mockDeleteFile: vi.fn(),
  mockDownloadJson: vi.fn(),
  listed: { files: [] as FileRef[] },
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useFiles', () => ({
  useFiles: () => ({
    files: listed.files,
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

const CLEAR_CONFIRM = 'Delete every file in this workspace? Multipart parts referencing them will error on send.';

const NEITHER: FileOffers = { upload: false, rename: false, delete: false };
const UPLOAD_ALONE: FileOffers = { upload: true, rename: false, delete: false };
const DELETE_ALONE: FileOffers = { upload: false, rename: false, delete: true };

function renderList(offers?: FileOffers) {
  const row = <SettingRow def={requireDef('data.filesBrowser')} />;
  return render(<App>{offers ? <FileOffersProvider offers={offers}>{row}</FileOffersProvider> : row}</App>);
}

// Each read by its text: a lookup by role over a table costs seconds.
const upload = (): HTMLElement | null => screen.queryByText('Upload…');
const exportManifest = (): HTMLElement | null => screen.queryByText('Export manifest');
const clearAll = (): HTMLElement | null => screen.queryByText('Clear all');
const question = (): HTMLElement | null => screen.queryByText(CLEAR_CONFIRM);
const HEADS = ['Filename', 'Size', 'MIME', 'Hash', 'Actions'];
/** The words of the list's head cells: a scrolling table draws its head apart from its rows. */
const heads = (): string[] =>
  [...document.querySelectorAll('.ant-table-thead th')].map((cell) => cell.textContent ?? '');

function press(control: HTMLElement | null | undefined): void {
  if (!control) throw new Error('the control is not drawn');
  fireEvent.click(control);
}

/** The confirm's own yes carries the button's name: the second "Clear all" in the page while it is open. */
async function answerYes(): Promise<void> {
  await waitFor(() => expect(question()).toBeTruthy());
  press(screen.getAllByText('Clear all').at(-1));
}

beforeEach(async () => {
  listed.files = [NOTES, TERMS];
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

describe("the buttons on the line of Settings' Files list, by what may be written to the workspace's files", () => {
  it("on a surface handed no answers all three stand in the list's own row", () => {
    const { container } = renderList();

    const row = container.querySelector('[data-setting-key="data.filesBrowser"]');
    for (const control of [upload(), exportManifest(), clearAll()]) {
      expect(control).toBeTruthy();
      expect(row?.contains(control)).toBe(true);
    }
  });

  it('a read-only member keeps "Export manifest" alone', () => {
    renderList(NEITHER);

    expect(exportManifest()).toBeTruthy();
    expect(upload()).toBeNull();
    expect(clearAll()).toBeNull();
  });

  it('who may add a file and not remove one has the upload and no "Clear all"', () => {
    renderList(UPLOAD_ALONE);

    expect(upload()).toBeTruthy();
    expect(exportManifest()).toBeTruthy();
    expect(clearAll()).toBeNull();
  });

  it('who may remove a file and not add one has "Clear all" and no upload', () => {
    renderList(DELETE_ALONE);

    expect(clearAll()).toBeTruthy();
    expect(exportManifest()).toBeTruthy();
    expect(upload()).toBeNull();
  });

  it('"Upload…" opens the picker of the device and hands the picked file to the files provider', async () => {
    const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    const { container } = renderList();
    const picker = container.querySelector('input[type="file"]');
    if (!picker) throw new Error('the list draws no picker');

    press(upload());
    expect(opened).toHaveBeenCalledTimes(1);

    const picked = new File(['team notes\n'], 'team-notes.txt', { type: 'text/plain' });
    fireEvent.change(picker, { target: { files: [picked] } });

    await waitFor(() => expect(mockUploadFile).toHaveBeenCalledWith(picked, 'team-notes.txt'));
    expect(mockUploadFile).toHaveBeenCalledTimes(1);
  });

  it('"Clear all" asks in the app\'s confirm, never the browser\'s, and on the yes removes every listed file', async () => {
    const browserAsked = vi.spyOn(window, 'confirm');
    renderList();

    press(clearAll());
    expect(mockDeleteFile).not.toHaveBeenCalled();
    await answerYes();

    await waitFor(() => expect(mockDeleteFile).toHaveBeenCalledTimes(2));
    expect(mockDeleteFile.mock.calls).toEqual([[NOTES.fileId], [TERMS.fileId]]);
    expect(browserAsked).not.toHaveBeenCalled();
  });

  it('"Clear all" removes nothing when the answer is no', async () => {
    renderList();

    press(clearAll());
    await waitFor(() => expect(question()).toBeTruthy());
    press(screen.getByText('Cancel'));

    expect(mockDeleteFile).not.toHaveBeenCalled();
  });

  it('"Clear all" is greyed over an empty list and asks nothing', () => {
    listed.files = [];
    renderList();

    const button = clearAll()?.closest('button');
    expect(button?.disabled).toBe(true);
    press(button);
    expect(question()).toBeNull();
  });

  it('a list with no file keeps its heads and says so inside, with the way to a first file', () => {
    listed.files = [];
    renderList();

    for (const head of HEADS) expect(heads(), head).toContain(head);
    expect(screen.getByText('No files yet')).toBeTruthy();
    expect(screen.getByText('Upload… adds the first one.')).toBeTruthy();
  });

  it("a read-only member's empty list names no way to a first file", () => {
    listed.files = [];
    renderList(NEITHER);

    for (const head of HEADS) expect(heads(), head).toContain(head);
    expect(screen.getByText('No files yet')).toBeTruthy();
    expect(screen.queryByText('Upload… adds the first one.')).toBeNull();
  });

  it('"Export manifest" downloads the list the files provider holds', () => {
    renderList(NEITHER);

    press(exportManifest());

    expect(mockDownloadJson).toHaveBeenCalledTimes(1);
    expect(mockDownloadJson).toHaveBeenCalledWith(expect.stringMatching(/^openheaders-files-.+\.json$/), {
      exportedAt: expect.any(String),
      files: [NOTES, TERMS],
    });
  });
});
