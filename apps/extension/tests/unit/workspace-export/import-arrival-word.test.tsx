/**
 * Which of the import windows make their collection with the word of
 * arrival — read off the create each is handed where they are mounted.
 * A file brings a collection in: a capture, another tool's collection
 * and a sectioned import say so, and the device holds what they make.
 * A command the person pastes is their own, and says nothing.
 */

import { RequestsContext, type RequestsContextValue } from '@openheaders/ui/context';
import { cleanup, render, renderHook } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { type FC, useContext, useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type HandedCreate = (name: string) => Promise<unknown>;

const { handed, windowNamed } = vi.hoisted(() => {
  // The merge editor reaches Monaco, which probes this at import time;
  // jsdom does not ship it, and an import outruns any top-level statement.
  if (typeof document.queryCommandSupported !== 'function') {
    document.queryCommandSupported = () => false;
  }
  const handed = new Map<string, HandedCreate>();
  /** A window that draws nothing and keeps the create it was handed. */
  const windowNamed = (name: string) => ({
    default: (props: { createCollection: HandedCreate }) => {
      handed.set(name, props.createCollection);
      return null;
    },
  });
  return { handed, windowNamed };
});

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@openheaders/ui/workbench/components/import/ImportCurlModal', () => windowNamed('a pasted command'));
vi.mock('@openheaders/ui/workbench/components/import/ImportHarModal', () => windowNamed('a capture'));
vi.mock('@openheaders/ui/workbench/components/import/ImportPostmanModal', () =>
  windowNamed("another tool's collection"),
);
vi.mock('@openheaders/ui/workbench/components/import/ImportSectionedModal', () => windowNamed('a sectioned import'));

import ImportExportModals from '@openheaders/ui/workbench/components/workspace-export/ImportExportModals';

const noop = (): void => {};

const createCollection = vi.fn<RequestsContextValue['createCollection']>(async (name) => ({
  schemaVersion: 5,
  uid: 'col00001',
  path: `requests/${name}`,
  name,
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
}));

const Shell: FC<{ requests: RequestsContextValue }> = ({ requests }) => {
  const shell = useRef<HTMLDivElement>(null);
  return (
    <AntApp>
      <RequestsContext.Provider value={requests}>
        <div ref={shell}>
          <ImportExportModals mayImport onSwitchWorkspace={noop} onOpenRequest={noop} dropTargetRef={shell} />
        </div>
      </RequestsContext.Provider>
    </AntApp>
  );
};

/** Mount the import windows and make a collection through the create the window named `door` was handed. */
async function madeThrough(door: string): Promise<unknown[]> {
  const standing = renderHook(() => useContext(RequestsContext));
  const requests: RequestsContextValue = { ...standing.result.current, createCollection };
  standing.unmount();
  render(<Shell requests={requests} />);
  const create = handed.get(door);
  if (create === undefined) throw new Error(`no window was handed a create as ${door}`);
  expect(await create('Brought in')).toMatchObject({ uid: 'col00001' });
  return createCollection.mock.calls[0];
}

afterEach(() => {
  cleanup();
  handed.clear();
  createCollection.mockClear();
});

describe('the import windows: who says a collection arrives', () => {
  it.each(['a capture', "another tool's collection", 'a sectioned import'])(
    '%s makes its collection with the word',
    async (door) => {
      expect(await madeThrough(door)).toEqual(['Brought in', { arrival: true }]);
    },
  );

  it('a pasted command makes its collection with no word: it is the person’s own', async () => {
    expect(await madeThrough('a pasted command')).toEqual(['Brought in']);
  });
});
