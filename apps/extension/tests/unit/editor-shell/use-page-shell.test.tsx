/**
 * `usePageShell` — the editor shell's wiring for a tab that edits no
 * workspace entity. The tab hears whether the page holds unsaved work,
 * the save is registered for the keyboard and the close prompt only
 * while the page's own plane offers it, and the header wiring is the one
 * the editors' header takes.
 */

import { usePageShell } from '@openheaders/ui/shared/editor-shell';
import type { ActStanding } from '@openheaders/ui/shared/permissions/standing';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

interface Page {
  isDirty: boolean;
  saveStanding: ActStanding;
}

afterEach(() => {
  cleanup();
});

describe('usePageShell — the tab’s gate for a page with a draft of its own', () => {
  it('tells the tab when the page comes to hold unsaved work, and when it no longer does', () => {
    const onDirtyChange = vi.fn();
    const onSave = vi.fn();
    const { rerender } = renderHook(
      ({ isDirty, saveStanding }: Page) => usePageShell({ isDirty, onSave, saveStanding, onDirtyChange }),
      { initialProps: { isDirty: false, saveStanding: 'held' } },
    );
    expect(onDirtyChange.mock.calls).toEqual([[false]]);
    rerender({ isDirty: true, saveStanding: 'held' });
    rerender({ isDirty: true, saveStanding: 'held' });
    rerender({ isDirty: false, saveStanding: 'held' });
    expect(onDirtyChange.mock.calls).toEqual([[false], [true], [false]]);
  });

  it('registers the save only while it is offered, and withdraws it when it no longer is', () => {
    const withdraw = vi.fn();
    const registerSaveRef = vi.fn((_save: () => void) => withdraw);
    const onSave = vi.fn();
    const { rerender, unmount } = renderHook(
      ({ isDirty, saveStanding }: Page) => usePageShell({ isDirty, onSave, saveStanding, registerSaveRef }),
      { initialProps: { isDirty: false, saveStanding: 'unknown' } },
    );
    expect(registerSaveRef).not.toHaveBeenCalled();

    rerender({ isDirty: false, saveStanding: 'held' });
    expect(registerSaveRef).toHaveBeenCalledTimes(1);
    registerSaveRef.mock.calls[0][0]();
    expect(onSave).toHaveBeenCalledTimes(1);

    rerender({ isDirty: false, saveStanding: 'not-held' });
    expect(withdraw).toHaveBeenCalledTimes(1);
    expect(registerSaveRef).toHaveBeenCalledTimes(1);

    rerender({ isDirty: true, saveStanding: 'held' });
    unmount();
    expect(withdraw).toHaveBeenCalledTimes(2);
  });

  it('hands the header the page’s draft and standing, with no lifecycle of an entity', () => {
    const onSave = vi.fn();
    const { result } = renderHook(() => usePageShell({ isDirty: true, onSave, saveStanding: 'held' }));
    const { headerProps } = result.current;
    expect(headerProps.isDirty).toBe(true);
    expect(headerProps.saveStanding).toBe('held');
    expect(headerProps.status).toBeNull();
    headerProps.onSave();
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
