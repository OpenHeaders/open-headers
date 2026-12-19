// @vitest-environment jsdom
/**
 * The two rules that stand between a render and what is built from what
 * it hands down: an action crosses through a door that stands still and
 * calls the newest function; data keeps its identity while its content
 * is equal.
 */

import { sameSet, useSameWhileEqual, useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { useViewExpandedKeys } from '@openheaders/ui/workbench/components/sidebar/frame/use-view-expansion';
import type { SidebarView } from '@openheaders/ui/workbench/components/sidebar/types';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

interface Handed {
  open: (uid: string) => string;
  remove?: (uid: string) => void;
}

describe('the door', () => {
  it('hands back the same actions when every function is another one', () => {
    const { result, rerender } = renderHook(({ handed }: { handed: Handed }) => useSteadyActions(handed), {
      initialProps: { handed: { open: () => 'first', remove: vi.fn() } },
    });
    const first = result.current;

    rerender({ handed: { open: () => 'second', remove: vi.fn() } });

    expect(result.current).toBe(first);
    expect(result.current.open).toBe(first.open);
  });

  it('calls the function handed last, with what it was called with, and hands back its answer', () => {
    const built = vi.fn((uid: string) => `built ${uid}`);
    const newest = vi.fn((uid: string) => `newest ${uid}`);
    const { result, rerender } = renderHook(({ handed }: { handed: Handed }) => useSteadyActions(handed), {
      initialProps: { handed: { open: built } },
    });
    const { open } = result.current;
    rerender({ handed: { open: newest } });

    expect(open('rule0001')).toBe('newest rule0001');
    expect(built).not.toHaveBeenCalled();
  });

  it('leaves out an action that is not handed, and is another object once it is', () => {
    const { result, rerender } = renderHook(({ handed }: { handed: Handed }) => useSteadyActions(handed), {
      initialProps: { handed: { open: () => 'open', remove: undefined } as Handed },
    });
    const without = result.current;
    expect(without.remove).toBeUndefined();

    rerender({ handed: { open: () => 'open', remove: vi.fn() } });

    expect(result.current).not.toBe(without);
    expect(result.current.remove).toBeDefined();
  });

  it('does nothing through a member whose action has left', () => {
    const remove = vi.fn();
    const { result, rerender } = renderHook(({ handed }: { handed: Handed }) => useSteadyActions(handed), {
      initialProps: { handed: { open: () => 'open', remove } as Handed },
    });
    const held = result.current.remove;
    rerender({ handed: { open: () => 'open' } });

    held?.('rule0001');

    expect(remove).not.toHaveBeenCalled();
  });
});

describe('a value kept while it is equal', () => {
  it('is the set held before while the members are the same, and the new one once they differ', () => {
    const { result, rerender } = renderHook(({ uids }) => useSameWhileEqual(uids, sameSet), {
      initialProps: { uids: new Set(['a', 'b']) },
    });
    const first = result.current;

    rerender({ uids: new Set(['b', 'a']) });
    expect(result.current).toBe(first);

    const grown = new Set(['a', 'b', 'c']);
    rerender({ uids: grown });
    expect(result.current).toBe(grown);

    rerender({ uids: new Set(['a', 'b']) });
    expect(result.current).not.toBe(grown);
    expect([...result.current].sort()).toEqual(['a', 'b']);
  });
});

describe("a view's slice of the expanded keys", () => {
  const sliceFor = (first: Set<string>, view: SidebarView) =>
    renderHook(({ keys }) => useViewExpandedKeys(keys, view), { initialProps: { keys: first } });

  it("holds the view's own keys and the keys no view owns, and no other view's", () => {
    const { result } = sliceFor(new Set(['col-c1', 'tpl-col-t1', 'req-col-r1', 'spec-s1', 'mock-m1']), 'http-rules');

    expect([...result.current].sort()).toEqual(['col-c1', 'mock-m1', 'tpl-col-t1']);
  });

  it("is the same set at a fold in another view's tree, and another at a fold in its own", () => {
    const { result, rerender } = sliceFor(new Set(['col-c1', 'req-col-r1']), 'http-rules');
    const first = result.current;

    rerender({ keys: new Set(['col-c1', 'req-col-r1', 'req-folder-f1']) });
    expect(result.current).toBe(first);

    rerender({ keys: new Set(['col-c1', 'folder-f1', 'req-col-r1']) });
    expect(result.current).not.toBe(first);
    expect([...result.current].sort()).toEqual(['col-c1', 'folder-f1']);
  });
});
