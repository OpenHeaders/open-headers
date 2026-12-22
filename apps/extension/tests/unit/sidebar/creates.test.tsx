/**
 * A new request collection opens its Overview with the name ready to
 * type, as a new rule collection does: the section and the new row are
 * opened, then the tab. A create that fails opens nothing, and where the
 * create is not offered there is no handler to call.
 */

import type { Collection } from '@openheaders/core/types';
import { useNewRequestCollection } from '@openheaders/ui/workbench/components/sidebar/writes/use-creates';
import { cleanup, renderHook } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

function makeCollection(overrides: Partial<Collection> = {}): Collection {
  return {
    schemaVersion: 5,
    uid: 'col00001',
    path: 'requests/new-requests-collection-col00001',
    name: 'New Requests Collection',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...overrides,
  };
}

const wrapper = ({ children }: { children: React.ReactNode }) => <AntApp>{children}</AntApp>;

function mount(created: Collection | null, existing: readonly Collection[] = [], offered = true) {
  const createRequestCollection = vi.fn(async (_name: string) => created);
  const setSectionsExpanded = vi.fn<React.Dispatch<React.SetStateAction<Record<string, boolean>>>>();
  const setExpandedKeys = vi.fn<React.Dispatch<React.SetStateAction<Set<string>>>>();
  const onOpenRequestCollectionOverview = vi.fn();
  const { result } = renderHook(
    () =>
      useNewRequestCollection({
        offered,
        requestCollections: existing,
        createRequestCollection,
        setSectionsExpanded,
        setExpandedKeys,
        onOpenRequestCollectionOverview,
      }),
    { wrapper },
  );
  return {
    create: result.current,
    createRequestCollection,
    setSectionsExpanded,
    setExpandedKeys,
    onOpenRequestCollectionOverview,
  };
}

/** What a state setter was told, read by running its updater on a start value. */
function told<T>(setter: { mock: { calls: [React.SetStateAction<T>][] } }, start: T): T {
  return setter.mock.calls.reduce((value, [next]) => (next instanceof Function ? next(value) : next), start);
}

afterEach(cleanup);

describe('a new request collection', () => {
  it('opens its Overview with the name ready to type', async () => {
    const made = makeCollection();
    const { create, onOpenRequestCollectionOverview } = mount(made);
    await create?.();
    expect(onOpenRequestCollectionOverview).toHaveBeenCalledTimes(1);
    expect(onOpenRequestCollectionOverview).toHaveBeenCalledWith(made.uid, made.name, true);
  });

  it('opens its section and its own row', async () => {
    const made = makeCollection();
    const { create, setSectionsExpanded, setExpandedKeys } = mount(made);
    await create?.();
    expect(told(setSectionsExpanded, { 'api-requests': false })).toEqual({ 'api-requests': true });
    expect([...told(setExpandedKeys, new Set<string>())]).toEqual([`req-col-${made.uid}`]);
  });

  it('takes a name no other collection holds, and its tab carries the name it was given', async () => {
    const made = makeCollection({ uid: 'col00002', name: 'New Requests Collection (2)' });
    const { create, createRequestCollection, onOpenRequestCollectionOverview } = mount(made, [makeCollection()]);
    await create?.();
    expect(createRequestCollection).toHaveBeenCalledWith('New Requests Collection (2)');
    expect(onOpenRequestCollectionOverview).toHaveBeenCalledWith('col00002', 'New Requests Collection (2)', true);
  });

  it('opens nothing when the create fails', async () => {
    const { create, setSectionsExpanded, setExpandedKeys, onOpenRequestCollectionOverview } = mount(null);
    await create?.();
    expect(onOpenRequestCollectionOverview).not.toHaveBeenCalled();
    expect(setSectionsExpanded).not.toHaveBeenCalled();
    expect(setExpandedKeys).not.toHaveBeenCalled();
  });

  it('has no handler where the create is not offered', () => {
    expect(mount(makeCollection(), [], false).create).toBeUndefined();
  });
});
