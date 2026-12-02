/**
 * The prompt a person gets when they close a tab whose draft is changed
 * — `useTabLifecycle`, in a mounted app frame.
 *
 * A draft is guarded whether or not its tab offers a save; the prompt
 * never names a Save it cannot offer.
 *
 * Pins:
 *   - a tab that offers a save asks "Save changes?" with Don't save,
 *     Cancel and Save changes, and Save changes runs the tab's save;
 *   - a tab that offers none asks "Close this tab?", says its changes
 *     are not saved, and offers Close tab and Cancel alone;
 *   - Close tab closes the tab, Cancel leaves it open;
 *   - a tab with nothing changed closes with no prompt;
 *   - closing several tabs asks each in the words of its own tab.
 */

import { useTabLifecycle } from '@openheaders/ui/workbench/hooks/useTabLifecycle';
import type { WorkbenchTab } from '@openheaders/ui/workbench/types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import type { FC } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const closeTab = vi.fn();
const switchTab = vi.fn();

function tab(id: string, label: string, dirty: boolean): WorkbenchTab {
  return { id, label, ruleType: '', dirty, mode: 'request-edit' };
}

const TOKEN = tab('tab-token', 'Bearer token', true);
const USERS = tab('tab-users', 'List users', true);
const CLEAN = tab('tab-clean', 'Health check', false);
const TABS = [TOKEN, USERS, CLEAN];

/** The two gestures a person closes with: one tab's ×, and Close All. */
const Closer: FC<{ saves: Map<string, () => void> }> = ({ saves }) => {
  const { handleCloseTab, handleCloseAll } = useTabLifecycle({
    allTabs: TABS,
    rules: [],
    workspaceId: 'ws-1',
    getLeafTabs: () => TABS,
    getFocusedLeafTabs: () => TABS,
    closeTab,
    switchTab,
    saveRefMap: { current: saves },
  });
  return (
    <>
      {TABS.map((each) => (
        <button key={each.id} type="button" onClick={() => void handleCloseTab(each.id)}>
          close {each.label}
        </button>
      ))}
      <button type="button" onClick={handleCloseAll}>
        close all
      </button>
    </>
  );
};

// Motion off: jsdom never ends an animation, and a prompt that closed would stay drawn.
function mount(saves: Map<string, () => void>) {
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <Closer saves={saves} />
      </App>
    </ConfigProvider>,
  );
}

const closes = (label: string) => fireEvent.click(screen.getByRole('button', { name: `close ${label}` }));
const promptButtons = (): string[] =>
  [...(screen.getByRole('dialog').querySelectorAll('button') ?? [])]
    .map((button) => button.textContent ?? '')
    .filter((text) => text !== '');

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('closing a tab whose draft is changed', () => {
  it('asks to save where the tab offers a save, and Save changes runs it', async () => {
    const save = vi.fn();
    mount(new Map([[TOKEN.id, save]]));

    closes('Bearer token');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Save changes?');
    expect(prompt.textContent).toContain('Bearer token has unsaved changes.');
    expect(promptButtons()).toEqual(['Don’t save', 'Cancel', 'Save changes']);

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it('asks whether to close where the tab offers no save, and names no Save', async () => {
    mount(new Map());

    closes('Bearer token');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Close this tab?');
    expect(prompt.textContent).toContain('Bearer token has changes that are not saved.');
    expect(prompt.textContent).not.toContain('Save changes');
    expect(promptButtons()).toEqual(['Close tab', 'Cancel']);
  });

  it('Close tab closes it, the draft let go', async () => {
    mount(new Map());
    closes('Bearer token');

    fireEvent.click(await screen.findByRole('button', { name: 'Close tab' }));

    await waitFor(() => expect(closeTab).toHaveBeenCalledWith(TOKEN.id, true));
  });

  it('Cancel leaves it open', async () => {
    mount(new Map());
    closes('Bearer token');

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(closeTab).not.toHaveBeenCalled();
  });

  it('closes a tab with nothing changed with no prompt', () => {
    mount(new Map());

    closes('Health check');

    expect(closeTab).toHaveBeenCalledWith(CLEAN.id, true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('closing several tabs', () => {
  it('asks each changed tab in the words of its own: one offers a save, the other none', async () => {
    mount(new Map([[TOKEN.id, vi.fn()]]));

    fireEvent.click(screen.getByRole('button', { name: 'close all' }));

    const first = await screen.findByRole('dialog');
    expect(closeTab).toHaveBeenCalledWith(CLEAN.id, true);
    expect(first.textContent).toContain('Save changes?');
    fireEvent.click(screen.getByRole('button', { name: 'Don’t save' }));

    await waitFor(() => expect(screen.getByRole('dialog').textContent).toContain('Close this tab?'));
    expect(screen.getByRole('dialog').textContent).toContain('List users has changes that are not saved.');
    expect(promptButtons()).toEqual(['Close tab', 'Cancel']);
  });
});
