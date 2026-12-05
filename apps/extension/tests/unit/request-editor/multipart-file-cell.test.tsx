/**
 * A multipart body's file cell, by what the person may write to the
 * workspace's files.
 *
 * Pins:
 *   - on a surface handed no answers, and for who holds both writes, the
 *     menu leads with "New file from local machine" and a listed file
 *     carries its bin;
 *   - without the upload the menu has no "New file from local machine",
 *     without the delete a listed file has no bin, and each leaves the
 *     other where it was;
 *   - a read-only member still finds the list, picks a file into the
 *     draft and takes a chip out of it, and neither asks the host;
 *   - the bin asks the host for that file and picks nothing;
 *   - where the menu would hold nothing its trigger is greyed, and a
 *     press on it opens nothing.
 */

import '../../helpers/resize-observer';
// For its effect: the table's fields read a setting this module defines.
import '@openheaders/ui/workbench/settings/schema/rules-engine';
import type { FileRef } from '@openheaders/core/files';
import type { MultipartPart } from '@openheaders/core/types';
import { FilesContext, type FilesContextValue } from '@openheaders/ui/context/FilesContext';
import MultipartEditor from '@openheaders/ui/workbench/components/request-editor/MultipartEditor';
import { FileOffersProvider } from '@openheaders/ui/workbench/offers/FileOffersContext';
import type { FileOffers } from '@openheaders/ui/workbench/offers/file-offers';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const NEW_FILE = 'New file from local machine';
const UPLOADED_FILES = 'Uploaded files';

const ATTACHED: FileRef = {
  fileId: 'file:00000000-0000-4000-8000-000000000001',
  hash: `sha256:${'ab'.repeat(32)}`,
  filename: 'avatar.png',
  mimeType: 'image/png',
  size: 2048,
};
const LISTED: FileRef = {
  fileId: 'file:00000000-0000-4000-8000-000000000002',
  hash: `sha256:${'cd'.repeat(32)}`,
  filename: 'report.pdf',
  mimeType: 'application/pdf',
  size: 4096,
};
const BIN = `Delete ${LISTED.filename} from workspace`;

// The cell has no rename: its answer is left out of every shape here.
const BOTH: FileOffers = { upload: true, rename: false, delete: true };
const UPLOAD_ALONE: FileOffers = { upload: true, rename: false, delete: false };
const DELETE_ALONE: FileOffers = { upload: false, rename: false, delete: true };
const NEITHER: FileOffers = { upload: false, rename: false, delete: false };

const uploadFile = vi.fn<FilesContextValue['uploadFile']>(() => Promise.resolve(null));
const deleteFile = vi.fn<FilesContextValue['deleteFile']>(() => Promise.resolve(true));
const onChange = vi.fn<(parts: MultipartPart[]) => void>();

function filesOf(files: FileRef[]): FilesContextValue {
  return {
    files,
    isReady: true,
    uploadFile,
    deleteFile,
    renameFile: () => Promise.resolve({ ok: false, reason: 'not-found' }),
    readFile: () => Promise.resolve(null),
  };
}

const aFilePart = (fileRefs: FileRef[]): MultipartPart => ({
  kind: 'file',
  uid: 'part-avatar',
  name: 'avatar',
  fileRefs,
  description: '',
  enabled: true,
});

interface Mount {
  offers?: FileOffers;
  files?: FileRef[];
  attached?: FileRef[];
}

/** Mount the editor over one file row; no `offers` is a surface that hands the cell no answers. */
function mount({ offers, files = [ATTACHED, LISTED], attached = [ATTACHED] }: Mount = {}) {
  const editor = <MultipartEditor parts={[aFilePart(attached)]} onChange={onChange} />;
  return render(
    <FilesContext.Provider value={filesOf(files)}>
      {offers ? <FileOffersProvider offers={offers}>{editor}</FileOffersProvider> : editor}
    </FilesContext.Provider>,
  );
}

const trigger = (): HTMLElement => screen.getByRole('button', { name: /^(\+ Add file|Select files)$/ });

/** Open the cell's menu and wait for its list. */
async function openMenu(): Promise<void> {
  fireEvent.click(trigger());
  await screen.findByText(UPLOADED_FILES);
}

/** The file parts the draft was last handed. */
function draftedRefs(): string[] {
  const parts = onChange.mock.lastCall?.[0] ?? [];
  return parts.flatMap((part) => (part.kind === 'file' ? (part.fileRefs ?? []).map((ref) => ref.filename) : []));
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("a multipart body's file cell", () => {
  it.each([
    ['on a surface handed no answers', undefined],
    ['for who holds both writes', BOTH],
  ])('leads with the upload and gives a listed file its bin, %s', async (_who, offers) => {
    mount({ offers });
    await openMenu();

    expect(screen.getByText(NEW_FILE)).toBeTruthy();
    expect(screen.getByText(LISTED.filename)).toBeTruthy();
    expect(screen.getByRole('button', { name: BIN })).toBeTruthy();
  });

  it('has the upload and no bin for who may add a file and may not remove one', async () => {
    mount({ offers: UPLOAD_ALONE });
    await openMenu();

    expect(screen.getByText(NEW_FILE)).toBeTruthy();
    expect(screen.getByText(LISTED.filename)).toBeTruthy();
    expect(screen.queryByRole('button', { name: BIN })).toBeNull();
  });

  it('has the bin and no upload for who may remove a file and may not add one', async () => {
    mount({ offers: DELETE_ALONE });
    await openMenu();

    expect(screen.getByRole('button', { name: BIN })).toBeTruthy();
    expect(screen.queryByText(NEW_FILE)).toBeNull();
  });

  it('has neither for a read-only member, and the list stays', async () => {
    mount({ offers: NEITHER });
    await openMenu();

    expect(screen.getByText(LISTED.filename)).toBeTruthy();
    expect(screen.queryByText(NEW_FILE)).toBeNull();
    expect(screen.queryByRole('button', { name: BIN })).toBeNull();
  });

  it("lets a read-only member pick a listed file into the draft, the host's own writes not asked", async () => {
    mount({ offers: NEITHER });
    await openMenu();

    fireEvent.click(screen.getByText(LISTED.filename));

    expect(draftedRefs()).toEqual([ATTACHED.filename, LISTED.filename]);
    expect(uploadFile).not.toHaveBeenCalled();
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it("lets a read-only member take a chip out of the draft, the host's own writes not asked", () => {
    const { container } = mount({ offers: NEITHER });
    const remove = container.querySelector('.ant-tag-close-icon');
    expect(remove).not.toBeNull();

    if (remove) fireEvent.click(remove);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(draftedRefs()).toEqual([]);
    expect(deleteFile).not.toHaveBeenCalled();
  });

  it('asks the host to remove the file its bin is on, and picks nothing', async () => {
    mount({ offers: DELETE_ALONE });
    await openMenu();

    fireEvent.click(screen.getByRole('button', { name: BIN }));

    expect(deleteFile).toHaveBeenCalledTimes(1);
    expect(deleteFile).toHaveBeenCalledWith(LISTED.fileId);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens on the upload alone where no file is listed', async () => {
    mount({ offers: UPLOAD_ALONE, files: [], attached: [] });
    expect(trigger().hasAttribute('disabled')).toBe(false);

    fireEvent.click(trigger());

    expect(await screen.findByText(NEW_FILE)).toBeTruthy();
    expect(screen.queryByText(UPLOADED_FILES)).toBeNull();
  });

  it('greys its trigger where the menu would hold nothing, and a press opens nothing', () => {
    mount({ offers: NEITHER, files: [], attached: [] });
    expect(trigger().hasAttribute('disabled')).toBe(true);

    fireEvent.click(trigger());

    expect(screen.queryByText(NEW_FILE)).toBeNull();
    expect(screen.queryByText(UPLOADED_FILES)).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps its trigger live for a read-only member where a file is listed', () => {
    mount({ offers: NEITHER });

    expect(trigger().hasAttribute('disabled')).toBe(false);
  });
});
