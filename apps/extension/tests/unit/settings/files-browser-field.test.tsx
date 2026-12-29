// @vitest-environment jsdom
/**
 * Settings › API Requests › Files — the workspace's files listed, with the two
 * writes that land at once: a name edited in place and the bin.
 *
 * Pins:
 *   - on a surface that hands the field no answers, a name can be edited
 *     and a file has its bin, whose confirm removes it;
 *   - a read-only member keeps the list and Download, with no name to
 *     edit and no bin;
 *   - each write follows its own answer: the name's edit with no bin,
 *     the bin with a plain name.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/files';
import type { FileRef } from '@openheaders/core/files';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { FileOffersProvider } from '@openheaders/ui/workbench/offers/FileOffersContext';
import type { FileOffers } from '@openheaders/ui/workbench/offers/file-offers';
import FilesBrowserField from '@openheaders/ui/workbench/settings/fields/FilesBrowserField';
import { resolveSettingDef } from '@openheaders/ui/workbench/settings/localize';
import { getDef } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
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

const { mockDeleteFile, mockRenameFile } = vi.hoisted(() => ({
  mockDeleteFile: vi.fn(),
  mockRenameFile: vi.fn(),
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
    deleteFile: mockDeleteFile,
    renameFile: mockRenameFile,
    readFile: vi.fn(),
  }),
}));

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const NEITHER: FileOffers = { upload: false, rename: false, delete: false };
const RENAME_ALONE: FileOffers = { upload: false, rename: true, delete: false };
const DELETE_ALONE: FileOffers = { upload: false, rename: false, delete: true };

const Field: React.FC = () => {
  const t = useT();
  const def = getDef('data.filesBrowser');
  if (!def) throw new Error('data.filesBrowser not registered');
  return <FilesBrowserField def={resolveSettingDef(def, t)} />;
};

function renderField(offers?: FileOffers) {
  const field = <Field />;
  return render(<App>{offers ? <FileOffersProvider offers={offers}>{field}</FileOffersProvider> : field}</App>);
}

// Each read by its label or its text: a lookup by role over a table costs seconds.
const nameEdits = (): HTMLElement[] => screen.queryAllByLabelText('Rename file');
// The bin is an icon alone: the label is the icon's own.
const bins = (): HTMLElement[] => screen.queryAllByLabelText('delete');
const downloads = (): HTMLElement[] => screen.queryAllByText('Download');

beforeEach(async () => {
  mockDeleteFile.mockReset();
  mockDeleteFile.mockResolvedValue(true);
  mockRenameFile.mockReset();
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  __resetStoreForTests();
});

describe("Settings' Files, by what may be written to the workspace's files", () => {
  it('on a surface handed no answers a name can be edited and a file has its bin', async () => {
    renderField();

    expect(screen.getByText('team-notes.txt')).toBeTruthy();
    expect(screen.getByText('team-terms.txt')).toBeTruthy();
    expect(nameEdits()).toHaveLength(2);
    expect(bins()).toHaveLength(2);
    expect(downloads()).toHaveLength(2);

    fireEvent.click(bins()[0]);
    fireEvent.click(await screen.findByText('OK'));

    await waitFor(() => expect(mockDeleteFile).toHaveBeenCalledWith(NOTES.fileId));
  });

  it('a read-only member keeps the list and Download, with no name to edit and no bin', () => {
    renderField(NEITHER);

    expect(screen.getByText('team-notes.txt')).toBeTruthy();
    expect(screen.getByText('team-terms.txt')).toBeTruthy();
    expect(downloads()).toHaveLength(2);
    expect(nameEdits()).toHaveLength(0);
    expect(bins()).toHaveLength(0);
  });

  it('who may rename a file and not remove one edits a name and has no bin', () => {
    renderField(RENAME_ALONE);

    expect(downloads()).toHaveLength(2);
    expect(nameEdits()).toHaveLength(2);
    expect(bins()).toHaveLength(0);
  });

  it('who may remove a file and not rename one has the bin and a plain name', () => {
    renderField(DELETE_ALONE);

    expect(downloads()).toHaveLength(2);
    expect(bins()).toHaveLength(2);
    expect(nameEdits()).toHaveLength(0);
  });
});
