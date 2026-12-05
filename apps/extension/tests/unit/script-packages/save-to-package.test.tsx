/**
 * "Save to Package Library" on a script's selection: the entry in the
 * editor's own menu, and the popover it opens.
 *
 * The editor is a stand-in that records what the Scripts tab asks of it
 * at its mount — its menu's entries and its keys. The menu itself is the
 * editor's own and is not drawn here.
 *
 * Pins:
 *   - the entry is registered behind a selection and the editor's key,
 *     and its neighbour, "Set as variable", behind a selection alone;
 *   - the key starts off; it is off for a read-only member, on for who
 *     holds either act and on a surface handed no answers, and follows
 *     the answer when it changes;
 *   - the popover draws "New Package" for who may make a package and a
 *     package's row for who may add to one — the line between them only
 *     where both are drawn;
 *   - a row's press adds the selection to the end of that package's
 *     source, and "New Package" makes a package of the selection;
 *   - the name form goes when the create's answer is lost, and the open
 *     popover when the last answer is.
 */

import '../../helpers/resize-observer';
// Side-effect imports: the setting defs the Scripts tab's toolbar reads.
import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/editor';
import type { ScriptPackage } from '@openheaders/core/types';
import {
  applyScriptPackageCreate,
  applyScriptPackageUpdate,
} from '@openheaders/ui/shared/sync/script-package-write-client';
import ScriptsTab from '@openheaders/ui/workbench/components/request-editor/ScriptsTab';
import SaveToPackagePopover from '@openheaders/ui/workbench/components/script-editor/SaveToPackagePopover';
import { emptyScriptSlotValues } from '@openheaders/ui/workbench/components/script-editor/script-slots';
import { SaveToPackageOffersProvider } from '@openheaders/ui/workbench/offers/SaveToPackageOffersContext';
import type { SaveToPackageOffers } from '@openheaders/ui/workbench/offers/save-to-package-offers';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SELECTION = 'const total = 1 + 2;';

interface MenuEntry {
  id: string;
  precondition?: string;
  run: () => void;
}

const { editor, key } = vi.hoisted(() => {
  const key = { set: vi.fn<(value: boolean) => void>() };
  const entries = new Map<string, MenuEntry>();
  const editor = {
    entries,
    addAction: (entry: MenuEntry) => {
      entries.set(entry.id, entry);
    },
    createContextKey: vi.fn((_name: string, _initial: boolean) => key),
    getContainerDomNode: () => document.createElement('div'),
    getDomNode: () => null,
    getModel: () => ({ getValueInRange: () => 'const total = 1 + 2;' }),
    getSelection: () => ({ isEmpty: () => false, getEndPosition: () => ({ lineNumber: 1, column: 21 }) }),
    getScrolledVisiblePosition: () => null,
  };
  return { editor, key };
});

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', async () => {
  const { useEffect, useRef } = await import('react');
  return {
    default: ({ onEditorMount }: { onEditorMount?: (mounted: typeof editor) => void }) => {
      const mounted = useRef(false);
      useEffect(() => {
        if (mounted.current) return;
        mounted.current = true;
        onEditorMount?.(editor);
      }, [onEditorMount]);
      return <textarea data-testid="code-editor" />;
    },
  };
});

const HELPERS: ScriptPackage = {
  schemaVersion: 5,
  uid: 'pkg00001',
  path: 'packages/helpers-pkg00001',
  name: 'helpers',
  description: 'Shared helpers',
  source: 'module.exports = {};\n',
};

vi.mock('@openheaders/ui/shared/hooks/readers/useScriptPackages', () => ({
  useScriptPackages: () => [HELPERS],
}));
vi.mock('@openheaders/ui/shared/sync/script-package-write-client', () => ({
  applyScriptPackageCreate: vi.fn(),
  applyScriptPackageUpdate: vi.fn(),
  applyScriptPackageDelete: vi.fn(),
}));

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const WRITES_TO = { workspaceId: WORKSPACE, surfaceId: 'workbench' };
const KEY = 'ohMaySaveToPackage';
const ENTRY = 'oh.save-to-package';
const NEIGHBOUR = 'oh.set-as-variable';
const LINE = 'Or append to an existing package:';

const NEITHER: SaveToPackageOffers = { newPackage: false, append: false };
const NEW_PACKAGE_ALONE: SaveToPackageOffers = { newPackage: true, append: false };
const APPEND_ALONE: SaveToPackageOffers = { newPackage: false, append: true };
const BOTH: SaveToPackageOffers = { newPackage: true, append: true };

const scriptsTab = (
  <App>
    <ScriptsTab
      scope="request"
      requestKind="http"
      scripts={emptyScriptSlotValues()}
      onScriptChange={() => {}}
      workspaceId={WORKSPACE}
    />
  </App>
);

const tabFor = (offers: SaveToPackageOffers) => (
  <SaveToPackageOffersProvider offers={offers}>{scriptsTab}</SaveToPackageOffersProvider>
);

const onClose = vi.fn();

function popoverFor({ newPackage, append }: SaveToPackageOffers) {
  return (
    <App>
      <SaveToPackagePopover
        anchorEl={document.body}
        workspaceId={WORKSPACE}
        selectionText={SELECTION}
        mayCreate={newPackage}
        mayAppend={append}
        onClose={onClose}
      />
    </App>
  );
}

const newPackage = (): HTMLElement | null => screen.queryByRole('button', { name: 'New Package' });
const helpersRow = (): HTMLElement | null => screen.queryByRole('button', { name: 'helpers' });
const line = (): HTMLElement | null => screen.queryByText(LINE);
const nameField = (): HTMLElement | null => screen.queryByLabelText('New package name');
const popover = (): HTMLElement | null => screen.queryByRole('dialog');

beforeEach(() => {
  vi.mocked(applyScriptPackageUpdate).mockResolvedValue({ ok: true, scriptPackage: HELPERS });
  vi.mocked(applyScriptPackageCreate).mockResolvedValue({ ok: true, scriptPackage: HELPERS });
});

afterEach(() => {
  cleanup();
  editor.entries.clear();
  vi.clearAllMocks();
});

describe("the entry in the script editor's menu", () => {
  it('is registered behind a selection and the key, its neighbour behind a selection alone', () => {
    render(tabFor(BOTH));

    expect(editor.entries.get(NEIGHBOUR)?.precondition).toBe('editorHasSelection');
    expect(editor.entries.get(ENTRY)?.precondition).toBe(`editorHasSelection && ${KEY}`);
    expect(editor.createContextKey).toHaveBeenCalledWith(KEY, false);
  });

  it('has its key off for a read-only member', () => {
    render(tabFor(NEITHER));

    expect(editor.createContextKey).toHaveBeenCalledWith(KEY, false);
    expect(key.set).toHaveBeenLastCalledWith(false);
  });

  it.each([
    ['may make a package and may not add to one', NEW_PACKAGE_ALONE],
    ['may add to a package and may not make one', APPEND_ALONE],
    ['may do both', BOTH],
  ])('has its key on for who %s', (_who, offers) => {
    render(tabFor(offers));

    expect(key.set).toHaveBeenLastCalledWith(true);
  });

  it('has its key on where the surface hands the tab no answers', () => {
    render(scriptsTab);

    expect(key.set).toHaveBeenLastCalledWith(true);
  });

  it('has its key follow the answer when it changes', () => {
    const { rerender } = render(tabFor(NEITHER));
    expect(key.set).toHaveBeenLastCalledWith(false);

    rerender(tabFor(APPEND_ALONE));
    expect(key.set).toHaveBeenLastCalledWith(true);

    rerender(tabFor(NEITHER));
    expect(key.set).toHaveBeenLastCalledWith(false);
  });

  it('opens the popover, which goes when the last answer is lost', async () => {
    const { rerender } = render(tabFor(APPEND_ALONE));

    act(() => editor.entries.get(ENTRY)?.run());
    await waitFor(() => expect(popover()).toBeTruthy());
    expect(helpersRow()).toBeTruthy();
    expect(newPackage()).toBeNull();

    rerender(tabFor(NEITHER));

    expect(popover()).toBeNull();
  });
});

describe('the "Save to Package Library" popover', () => {
  it('draws "New Package", the line and the packages for who may do both', () => {
    render(popoverFor(BOTH));

    expect(newPackage()).toBeTruthy();
    expect(line()).toBeTruthy();
    expect(helpersRow()).toBeTruthy();
  });

  it('draws "New Package" alone for who may not add to a package', () => {
    render(popoverFor(NEW_PACKAGE_ALONE));

    expect(newPackage()).toBeTruthy();
    expect(line()).toBeNull();
    expect(helpersRow()).toBeNull();
  });

  it('draws the packages alone for who may not make one', () => {
    render(popoverFor(APPEND_ALONE));

    expect(helpersRow()).toBeTruthy();
    expect(line()).toBeNull();
    expect(newPackage()).toBeNull();
  });

  it("adds the selection to the end of a package's source at its row's press", async () => {
    render(popoverFor(APPEND_ALONE));

    const row = helpersRow();
    expect(row).toBeTruthy();
    if (row) fireEvent.click(row);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(applyScriptPackageUpdate).toHaveBeenCalledWith(
      HELPERS.uid,
      { source: `module.exports = {};\n\n${SELECTION}` },
      WRITES_TO,
    );
    expect(applyScriptPackageCreate).not.toHaveBeenCalled();
  });

  it('makes a package of the selection from "New Package"', async () => {
    render(popoverFor(NEW_PACKAGE_ALONE));

    const start = newPackage();
    expect(start).toBeTruthy();
    if (start) fireEvent.click(start);
    const field = nameField();
    expect(field).toBeTruthy();
    if (field) fireEvent.change(field, { target: { value: 'sums' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(applyScriptPackageCreate).toHaveBeenCalledWith(
      { scriptPackage: { name: 'sums', source: SELECTION } },
      WRITES_TO,
    );
    expect(applyScriptPackageUpdate).not.toHaveBeenCalled();
  });

  it("loses its name form when the create's answer is lost, the packages staying", () => {
    const { rerender } = render(popoverFor(BOTH));
    const start = newPackage();
    if (start) fireEvent.click(start);
    expect(nameField()).toBeTruthy();

    rerender(popoverFor(APPEND_ALONE));

    expect(nameField()).toBeNull();
    expect(newPackage()).toBeNull();
    expect(helpersRow()).toBeTruthy();
  });
});
