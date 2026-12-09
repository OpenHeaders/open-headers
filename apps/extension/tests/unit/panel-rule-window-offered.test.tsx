// @vitest-environment jsdom
/**
 * A rule's window in the DevTools panel, by what the person may write on
 * the active workspace — the one shell every quick editor, every create
 * and the header row's popover draw in, and the three save hooks behind
 * its Save.
 *
 * Pins:
 *   - who may update and pause a rule gets a switch that flips the rule,
 *     a Save and no line;
 *   - a read-only member gets the switch, showing the rule's state and
 *     not to be moved, no Save, and the one line under the window's head;
 *   - the switch follows a rule's pause and the Save a rule's update,
 *     each alone;
 *   - until the page knows what the person holds, the window is drawn as
 *     it was before: a switch that moves, a Save, no line;
 *   - a person who stops holding the save loses Save and reads the line
 *     with the window open;
 *   - a new rule's window follows the making of a rule, the whole press:
 *     who may make one gets its Save and its two links to a new rule's
 *     tab; a read-only member gets none of the three and the line, the
 *     body kept; it is drawn as before until the page knows; a rule that
 *     is gone is not taken for a new one;
 *   - the save key writes nothing for who may not save, in a quick editor
 *     and in the header row's popover, and writes for who may;
 *   - the save key of a new rule's window makes nothing for who may not
 *     make a rule, and makes and publishes the rule for who may.
 */

// The save key's chord is a setting; its definition is registered by this import.
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { clearIdentitySnapshot, setWorkspaceOrgsProvider, type WorkspaceAct } from '@openheaders/core/identity';
import type { HeaderModification, HeaderRule } from '@openheaders/core/types';
import { buildEmptyRule } from '@openheaders/core/utils';
import { QuickEditorShell } from '@openheaders/ui/panel/components/rule-quick-editor/QuickEditorShell';
import { useQuickCreateSave } from '@openheaders/ui/panel/components/rule-quick-editor/use-quick-create-save';
import { useQuickEditSave } from '@openheaders/ui/panel/components/rule-quick-editor/use-quick-edit-save';
import type { ModDraft } from '@openheaders/ui/panel/components/use-mod-draft';
import { useRuleHoverSave } from '@openheaders/ui/panel/components/use-rule-hover-save';
import { PanelOffersProviders } from '@openheaders/ui/panel/offers/PanelOffersProviders';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import {
  A_READERS,
  A_RULE_EDITORS,
  seedBrowserJoinedToTheTeam,
  TEAM_WORKSPACE,
  theHostMirrors,
  workspaceOrgsOf,
} from '../helpers/said-acts';

const { mockToggleRule, mockUpdateRule, mockCreateRule, mockPublishRule, panel } = vi.hoisted(() => {
  /** The workspace the panel shows. */
  const panel: { workspaceId: string | null } = { workspaceId: null };
  return {
    mockToggleRule: vi.fn(),
    mockUpdateRule: vi.fn(),
    mockCreateRule: vi.fn(),
    mockPublishRule: vi.fn(),
    panel,
  };
});

vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => panel.workspaceId,
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({
  useRuleMutator: () => ({
    toggleRule: mockToggleRule,
    updateRule: mockUpdateRule,
    createRule: mockCreateRule,
    publishRule: mockPublishRule,
  }),
}));
// The window's presence and its place on the page are not what is asked here.
vi.mock('@openheaders/ui/shared/awareness', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/awareness')>()),
  PresenceBadge: () => null,
  useEditorDirty: () => {},
  useLocalInstanceId: () => 'this-window',
  useSetActiveTabEntity: () => () => {},
}));
vi.mock('@openheaders/ui/shared/popover', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/shared/popover')>()),
  usePopoverPlacement: () => ({
    position: { top: 0, left: 0, maxHeight: 400, side: 'below' },
    popoverRef: { current: null },
    measured: true,
  }),
}));

const LINE = 'You can only read this workspace. Changes here are not saved.';

const A_RULE_PAUSERS: readonly WorkspaceAct[] = ['workspace:read', 'rule:pause'];
const A_RULE_KEEPERS: readonly WorkspaceAct[] = ['workspace:read', 'rule:update', 'rule:pause'];
const A_RULE_MAKERS: readonly WorkspaceAct[] = ['workspace:read', 'rule:create', 'rule:update'];
const A_RULE_CREATE_ALONE: readonly WorkspaceAct[] = ['workspace:read', 'rule:create'];

const MOD: HeaderModification = { uid: 'mod-1', operation: 'override', headerName: 'X-Team', value: 'one' };
const RULE: HeaderRule = {
  schemaVersion: 5,
  uid: 'rule-1',
  path: 'rules/Team/Team rule',
  name: 'Team rule',
  enabled: true,
  published: true,
  type: 'header',
  conditions: [],
  action: { requestHeaders: [MOD], responseHeaders: [] },
};

const onSave = vi.fn();

function openWindow(liveRule: HeaderRule | null = RULE) {
  const anchor = document.body.appendChild(document.createElement('div'));
  return render(
    <App>
      <PanelOffersProviders workspaceId={panel.workspaceId}>
        <QuickEditorShell
          anchorEl={anchor}
          liveRule={liveRule}
          ruleType="header"
          ruleName="Team rule"
          liveRuleUid={liveRule?.uid ?? null}
          isDirty
          onOpenInEditor={() => {}}
          save={{ saving: false, canSave: true, saveLabel: 'Ctrl+S', onSave }}
        >
          <div>the body</div>
        </QuickEditorShell>
      </PanelOffersProviders>
    </App>,
  );
}

const onOpenInTab = vi.fn();
const onOpenInWorkspace = vi.fn();

/** The window a create draws in: no rule yet, a name to edit, two links to a new rule's tab. */
function openNewRuleWindow() {
  const anchor = document.body.appendChild(document.createElement('div'));
  return render(
    <App>
      <PanelOffersProviders workspaceId={panel.workspaceId}>
        <QuickEditorShell
          anchorEl={anchor}
          liveRule={null}
          ruleType="header"
          ruleName="New team rule"
          onRuleNameChange={() => {}}
          liveRuleUid={null}
          isDirty={false}
          newRule
          onOpenInEditor={onOpenInWorkspace}
          onOpenInTab={onOpenInTab}
          save={{ saving: false, canSave: true, saveLabel: 'Ctrl+S', onSave }}
        >
          <div>the body</div>
        </QuickEditorShell>
      </PanelOffersProviders>
    </App>,
  );
}

const openInTab = (): HTMLElement | null => screen.queryByRole('button', { name: /Open in tab/ });
const openInWorkspace = (): HTMLButtonElement | null =>
  screen.queryByRole<HTMLButtonElement>('button', { name: /Open in workspace/ });

const ruleSwitch = (): HTMLButtonElement | null =>
  screen.queryByRole<HTMLButtonElement>('switch', { name: 'Rule enabled' });
/** Save by its label — the button's accessible name carries its icon's too. */
const save = (): HTMLElement | null =>
  screen.queryAllByRole('button').find((each) => each.textContent === 'Save') ?? null;
const line = (): HTMLElement | null => screen.queryByText(LINE);

function pressTheSaveKey(): void {
  fireEvent.keyDown(window, { key: 's', code: 'KeyS', ctrlKey: true });
}

/**
 * The page before it knows: a read-only member's word is kept, and the
 * panel has no workspace to ask it of yet. Were the answer read as known
 * here, it would be a reader's.
 */
async function beforeThePageKnows(): Promise<void> {
  await theHostMirrors(A_READERS);
  panel.workspaceId = null;
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  panel.workspaceId = TEAM_WORKSPACE;
  mockToggleRule.mockResolvedValue({ ok: true, rule: RULE });
  mockUpdateRule.mockResolvedValue({ ok: true, rule: RULE });
  mockCreateRule.mockResolvedValue({ ok: true, rule: { ...RULE, uid: 'rule-new' } });
  mockPublishRule.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  clearIdentitySnapshot();
  vi.clearAllMocks();
});

describe("a rule's window, by what the person may write", () => {
  it('gives who may update and pause a rule a switch that flips it, a Save and no line', async () => {
    await theHostMirrors(A_RULE_KEEPERS);

    openWindow();

    expect(ruleSwitch()?.disabled).toBe(false);
    expect(line()).toBeNull();
    save()?.click();
    expect(onSave).toHaveBeenCalledTimes(1);
    ruleSwitch()?.click();
    await waitFor(() => expect(mockToggleRule).toHaveBeenCalledWith('rule-1', false));
  });

  it("gives a read-only member the switch, showing the rule's state and not to be moved, no Save, and the line", async () => {
    await theHostMirrors(A_READERS);

    openWindow();

    expect(ruleSwitch()?.getAttribute('aria-checked')).toBe('true');
    expect(ruleSwitch()?.disabled).toBe(true);
    ruleSwitch()?.click();
    expect(mockToggleRule).not.toHaveBeenCalled();
    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(screen.getByText('the body')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Open in workspace/ })).toBeTruthy();
  });

  it("puts the line under the window's head, above the body", async () => {
    await theHostMirrors(A_READERS);

    openWindow();

    const head = screen.getByText('Team rule');
    const body = screen.getByText('the body');
    const band = line();
    if (!band) throw new Error('no line was drawn');
    expect(head.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(band.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('gives who may update a rule and not pause it a Save, no line, and a switch not to be moved', async () => {
    await theHostMirrors(A_RULE_EDITORS);

    openWindow();

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
    expect(ruleSwitch()?.disabled).toBe(true);
  });

  it('gives who may pause a rule and not update it a switch that moves, no Save, and the line', async () => {
    await theHostMirrors(A_RULE_PAUSERS);

    openWindow();

    expect(ruleSwitch()?.disabled).toBe(false);
    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
  });

  it('is drawn as it was before until the page knows what the person holds', async () => {
    await beforeThePageKnows();

    openWindow();

    expect(ruleSwitch()?.disabled).toBe(false);
    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
  });

  it('loses Save and reads the line, the window open, when the person stops holding the save', async () => {
    await theHostMirrors(A_RULE_KEEPERS);
    openWindow();
    expect(save()).toBeTruthy();

    await act(() => theHostMirrors(A_READERS));

    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(ruleSwitch()?.disabled).toBe(true);
  });

  it('does not take a rule that is gone for a new one: no line, and a link that leads nowhere', async () => {
    await theHostMirrors(A_READERS);

    openWindow(null);

    expect(line()).toBeNull();
    expect(ruleSwitch()).toBeNull();
    expect(openInWorkspace()?.disabled).toBe(true);
  });
});

describe("a new rule's window, by whether the person may make a rule", () => {
  it('gives who may make a rule its Save and both links to a new rule, with no switch and no line', async () => {
    await theHostMirrors(A_RULE_MAKERS);

    openNewRuleWindow();

    expect(line()).toBeNull();
    expect(ruleSwitch()).toBeNull();
    save()?.click();
    expect(onSave).toHaveBeenCalledTimes(1);
    openInTab()?.click();
    expect(onOpenInTab).toHaveBeenCalledTimes(1);
    expect(openInWorkspace()?.disabled).toBe(false);
    openInWorkspace()?.click();
    expect(onOpenInWorkspace).toHaveBeenCalledTimes(1);
  });

  it('gives a read-only member no Save and neither link, and the line, the body kept', async () => {
    await theHostMirrors(A_READERS);

    openNewRuleWindow();

    expect(screen.getByText('New team rule')).toBeTruthy();
    expect(save()).toBeNull();
    expect(openInTab()).toBeNull();
    expect(openInWorkspace()).toBeNull();
    expect(line()).toBeTruthy();
    expect(screen.getByText('the body')).toBeTruthy();
  });

  it.each([
    ['the making of a rule without its update', A_RULE_CREATE_ALONE],
    ["a rule's update without its making", A_RULE_EDITORS],
  ])('asks the whole press: %s is not enough', async (_what, acts) => {
    await theHostMirrors(acts);

    openNewRuleWindow();

    expect(save()).toBeNull();
    expect(openInTab()).toBeNull();
    expect(openInWorkspace()).toBeNull();
    expect(line()).toBeTruthy();
  });

  it('is drawn as it was before until the page knows what the person holds', async () => {
    await beforeThePageKnows();

    openNewRuleWindow();

    expect(save()).toBeTruthy();
    expect(openInTab()).toBeTruthy();
    expect(openInWorkspace()).toBeTruthy();
    expect(line()).toBeNull();
  });

  it('loses Save and both links and reads the line, the window open, when the person stops holding the making', async () => {
    await theHostMirrors(A_RULE_MAKERS);
    openNewRuleWindow();
    expect(save()).toBeTruthy();

    await act(() => theHostMirrors(A_READERS));

    expect(save()).toBeNull();
    expect(openInTab()).toBeNull();
    expect(openInWorkspace()).toBeNull();
    expect(line()).toBeTruthy();
    expect(screen.getByText('the body')).toBeTruthy();
  });
});

describe("the save key of a rule's window, by whether the person may save the rule", () => {
  function openQuickEditor() {
    return renderHook(
      () => {
        const { message } = App.useApp();
        return useQuickEditSave({
          ruleUid: RULE.uid,
          buildUpdates: () => ({ name: 'Team rule, renamed' }),
          isDirty: true,
          editable: true,
          message,
          onClose: () => {},
        });
      },
      { wrapper: App },
    );
  }

  function openHeaderPopover() {
    const draft: ModDraft = { operation: MOD.operation, headerName: MOD.headerName, value: 'two' };
    return renderHook(
      () => {
        const { message } = App.useApp();
        return useRuleHoverSave({
          headerRule: RULE,
          currentMod: MOD,
          target: { direction: 'request', headerName: MOD.headerName, operation: MOD.operation },
          draft,
          draftRef: { current: draft },
          isDirty: true,
          editable: true,
          conditionsRef: { current: [] },
          conditionsDirty: false,
          message,
          clearDismissed: () => {},
          onClose: () => {},
        });
      },
      { wrapper: App },
    );
  }

  it.each([
    ['a quick editor', openQuickEditor],
    ["the header row's popover", openHeaderPopover],
  ])('in %s writes nothing for a read-only member', async (_where, open) => {
    await theHostMirrors(A_READERS);

    const { result } = open();
    expect(result.current.canSave).toBe(false);
    pressTheSaveKey();

    expect(mockUpdateRule).not.toHaveBeenCalled();
  });

  it.each([
    ['a quick editor', openQuickEditor],
    ["the header row's popover", openHeaderPopover],
  ])('in %s writes the rule for who may update it', async (_where, open) => {
    await theHostMirrors(A_RULE_EDITORS);

    const { result } = open();
    expect(result.current.canSave).toBe(true);
    pressTheSaveKey();

    await waitFor(() => expect(mockUpdateRule).toHaveBeenCalledTimes(1));
    expect(mockUpdateRule.mock.calls[0][0]).toBe('rule-1');
  });

  it.each([
    ['a quick editor', openQuickEditor],
    ["the header row's popover", openHeaderPopover],
  ])('in %s writes as it did before until the page knows what the person holds', async (_where, open) => {
    await beforeThePageKnows();

    const { result } = open();
    expect(result.current.canSave).toBe(true);
    pressTheSaveKey();

    await waitFor(() => expect(mockUpdateRule).toHaveBeenCalledTimes(1));
  });
});

describe("the save key of a new rule's window, by whether the person may make a rule", () => {
  const onClose = vi.fn();

  /** A create's save, the rule landing in a collection that is there: the rule and its publish are all it writes. */
  function openCreate() {
    return renderHook(
      () => {
        const { message } = App.useApp();
        return useQuickCreateSave({
          buildSeed: () => buildEmptyRule('header', 'New team rule'),
          destination: {
            collection: { uid: 'col-1', path: 'rules/Team' },
            folderPath: 'rules/Team',
            newFolderName: null,
          },
          message,
          onClose,
        });
      },
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <App>
            <PanelOffersProviders workspaceId={panel.workspaceId}>{children}</PanelOffersProviders>
          </App>
        ),
      },
    );
  }

  it('makes nothing for a read-only member', async () => {
    await theHostMirrors(A_READERS);

    const { result } = openCreate();
    expect(result.current.canSave).toBe(false);
    pressTheSaveKey();

    expect(mockCreateRule).not.toHaveBeenCalled();
    expect(mockPublishRule).not.toHaveBeenCalled();
  });

  it.each([
    ['the making of a rule without its update', A_RULE_CREATE_ALONE],
    ["a rule's update without its making", A_RULE_EDITORS],
  ])('makes nothing with %s', async (_what, acts) => {
    await theHostMirrors(acts);

    const { result } = openCreate();
    expect(result.current.canSave).toBe(false);
    pressTheSaveKey();

    expect(mockCreateRule).not.toHaveBeenCalled();
  });

  it('makes and publishes the rule for who may make one, and closes the window', async () => {
    await theHostMirrors(A_RULE_MAKERS);

    const { result } = openCreate();
    expect(result.current.canSave).toBe(true);
    pressTheSaveKey();

    await waitFor(() => expect(mockPublishRule).toHaveBeenCalledWith('rule-new'));
    expect(mockCreateRule).toHaveBeenCalledTimes(1);
    expect(mockCreateRule.mock.calls[0][1]).toBe('rules/Team');
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('is savable as it was before until the page knows what the person holds', async () => {
    await beforeThePageKnows();

    const { result } = openCreate();

    expect(result.current.canSave).toBe(true);
  });
});
