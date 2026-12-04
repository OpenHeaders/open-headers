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
 *   - closing several tabs asks each in the words of its own tab;
 *   - a new tab nobody typed in closes with no prompt, alone, among
 *     several and under Close Unmodified; one that was typed in asks,
 *     and Save changes hands it to its save without closing it;
 *   - an unpublished rule's tab offers Discard only to who may delete a
 *     rule; for who may not it closes as a saved rule's does, and
 *     nothing is deleted.
 */

import type { Rule } from '@openheaders/core/types';
import { useTabLifecycle } from '@openheaders/ui/workbench/hooks/useTabLifecycle';
import type { TabMode, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import type { FC } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { applyRuleDelete } = vi.hoisted(() => ({ applyRuleDelete: vi.fn() }));
vi.mock('@openheaders/ui/shared/sync/rule-write-client', () => ({ applyRuleDelete }));

const closeTab = vi.fn();
const switchTab = vi.fn();

function tab(id: string, label: string, dirty: boolean, mode: TabMode = 'request-edit'): WorkbenchTab {
  return { id, label, ruleType: '', dirty, mode };
}

const TOKEN = tab('tab-token', 'Bearer token', true);
const USERS = tab('tab-users', 'List users', true);
const CLEAN = tab('tab-clean', 'Health check', false);
const TABS = [TOKEN, USERS, CLEAN];

const UNTOUCHED = tab('tab-untouched', 'New Request', false, 'request-create');
const TYPED_IN = tab('tab-typed-in', 'Create invoice', true, 'request-create');
const NEW_TABS = [UNTOUCHED, TYPED_IN];

const DRAFT_RULE: Rule = {
  schemaVersion: 5,
  uid: 'ruldraft',
  path: 'rules/staging-col00001/tenant-ruldraft',
  name: 'Tenant header',
  type: 'header',
  enabled: true,
  published: false,
  conditions: [],
  action: { requestHeaders: [], responseHeaders: [] },
};
const draftRuleTab = (dirty: boolean): WorkbenchTab => ({
  ...tab('edit-ruldraft', 'Tenant header', dirty, 'edit'),
  ruleUid: DRAFT_RULE.uid,
});

interface Frame {
  saves?: Map<string, () => void>;
  tabs?: WorkbenchTab[];
  rules?: Rule[];
  mayDiscardDraftRule?: boolean;
}

/** The gestures a person closes with: one tab's ×, Close All and Close Unmodified. */
const Closer: FC<Required<Frame>> = ({ saves, tabs, rules, mayDiscardDraftRule }) => {
  const { handleCloseTab, handleCloseAll, handleCloseUnmodified } = useTabLifecycle({
    allTabs: tabs,
    rules,
    workspaceId: 'ws-1',
    mayDiscardDraftRule,
    getLeafTabs: () => tabs,
    getFocusedLeafTabs: () => tabs,
    closeTab,
    switchTab,
    saveRefMap: { current: saves },
  });
  return (
    <>
      {tabs.map((each) => (
        <button key={each.id} type="button" onClick={() => void handleCloseTab(each.id)}>
          close {each.label}
        </button>
      ))}
      <button type="button" onClick={handleCloseAll}>
        close all
      </button>
      <button type="button" onClick={handleCloseUnmodified}>
        close unmodified
      </button>
    </>
  );
};

// Motion off: jsdom never ends an animation, and a prompt that closed would stay drawn.
function mount({ saves = new Map(), tabs = TABS, rules = [], mayDiscardDraftRule = true }: Frame = {}) {
  render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <Closer saves={saves} tabs={tabs} rules={rules} mayDiscardDraftRule={mayDiscardDraftRule} />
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
    mount({ saves: new Map([[TOKEN.id, save]]) });

    closes('Bearer token');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Save changes?');
    expect(prompt.textContent).toContain('Bearer token has unsaved changes.');
    expect(promptButtons()).toEqual(['Don’t save', 'Cancel', 'Save changes']);

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it('asks whether to close where the tab offers no save, and names no Save', async () => {
    mount();

    closes('Bearer token');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Close this tab?');
    expect(prompt.textContent).toContain('Bearer token has changes that are not saved.');
    expect(prompt.textContent).not.toContain('Save changes');
    expect(promptButtons()).toEqual(['Close tab', 'Cancel']);
  });

  it('Close tab closes it, the draft let go', async () => {
    mount();
    closes('Bearer token');

    fireEvent.click(await screen.findByRole('button', { name: 'Close tab' }));

    await waitFor(() => expect(closeTab).toHaveBeenCalledWith(TOKEN.id, true));
  });

  it('Cancel leaves it open', async () => {
    mount();
    closes('Bearer token');

    fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(closeTab).not.toHaveBeenCalled();
  });

  it('closes a tab with nothing changed with no prompt', () => {
    mount();

    closes('Health check');

    expect(closeTab).toHaveBeenCalledWith(CLEAN.id, true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('closing several tabs', () => {
  it('asks each changed tab in the words of its own: one offers a save, the other none', async () => {
    mount({ saves: new Map([[TOKEN.id, vi.fn()]]) });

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

describe('closing a new tab', () => {
  it('closes one nobody typed in with no prompt', () => {
    mount({ tabs: NEW_TABS });

    closes('New Request');

    expect(closeTab).toHaveBeenCalledWith(UNTOUCHED.id, true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('asks about one that was typed in, and Save changes hands it to its save without closing it', async () => {
    const save = vi.fn();
    mount({ saves: new Map([[TYPED_IN.id, save]]), tabs: NEW_TABS });

    closes('Create invoice');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Create invoice has unsaved changes.');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(switchTab).toHaveBeenCalledWith(TYPED_IN.id);
    expect(closeTab).not.toHaveBeenCalled();
  });

  it('closing several lets the untouched one go and asks about the typed-in one alone', async () => {
    mount({ tabs: NEW_TABS });

    fireEvent.click(screen.getByRole('button', { name: 'close all' }));

    const prompt = await screen.findByRole('dialog');
    expect(closeTab).toHaveBeenCalledWith(UNTOUCHED.id, true);
    expect(closeTab).toHaveBeenCalledTimes(1);
    expect(prompt.textContent).toContain('Create invoice has changes that are not saved.');
  });

  it('Close Unmodified takes the untouched one and leaves the typed-in one', () => {
    mount({ tabs: NEW_TABS });

    fireEvent.click(screen.getByRole('button', { name: 'close unmodified' }));

    expect(closeTab).toHaveBeenCalledWith(UNTOUCHED.id, true);
    expect(closeTab).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('closing the tab of a rule not published yet', () => {
  it('offers Discard to who may delete a rule, and Discard deletes it', async () => {
    mount({ tabs: [draftRuleTab(false)], rules: [DRAFT_RULE] });

    closes('Tenant header');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Discard draft?');
    expect(promptButtons()).toEqual(['Discard', 'Cancel', 'Keep as draft']);
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(closeTab).toHaveBeenCalledWith('edit-ruldraft', true));
    expect(applyRuleDelete).toHaveBeenCalledWith(DRAFT_RULE.uid, { workspaceId: 'ws-1', surfaceId: 'workbench' });
  });

  it('closes as a saved rule’s does for who may not: no prompt, nothing deleted', () => {
    mount({ tabs: [draftRuleTab(false)], rules: [DRAFT_RULE], mayDiscardDraftRule: false });

    closes('Tenant header');

    expect(closeTab).toHaveBeenCalledWith('edit-ruldraft', true);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(applyRuleDelete).not.toHaveBeenCalled();
  });

  it('closing several asks who may not delete nothing, and Close Unmodified takes it too', () => {
    mount({ tabs: [draftRuleTab(false), CLEAN], rules: [DRAFT_RULE], mayDiscardDraftRule: false });

    fireEvent.click(screen.getByRole('button', { name: 'close all' }));

    expect(closeTab).toHaveBeenCalledWith('edit-ruldraft', true);
    expect(closeTab).toHaveBeenCalledWith(CLEAN.id, true);
    expect(screen.queryByRole('dialog')).toBeNull();

    closeTab.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'close unmodified' }));

    expect(closeTab).toHaveBeenCalledWith('edit-ruldraft', true);
    expect(applyRuleDelete).not.toHaveBeenCalled();
  });

  it('asks who may not delete whether to close a changed one, with no Discard', async () => {
    mount({ tabs: [draftRuleTab(true)], rules: [DRAFT_RULE], mayDiscardDraftRule: false });

    closes('Tenant header');

    const prompt = await screen.findByRole('dialog');
    expect(prompt.textContent).toContain('Close this tab?');
    expect(promptButtons()).toEqual(['Close tab', 'Cancel']);
    fireEvent.click(screen.getByRole('button', { name: 'Close tab' }));

    await waitFor(() => expect(closeTab).toHaveBeenCalledWith('edit-ruldraft', true));
    expect(applyRuleDelete).not.toHaveBeenCalled();
  });
});
