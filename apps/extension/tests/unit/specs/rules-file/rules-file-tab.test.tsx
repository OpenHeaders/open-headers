// @vitest-environment jsdom
/**
 * RulesFileTab — the workspace's rules file as a tab.
 *
 * Pins:
 *   - until the page knows whether the workspace has a rules file the tab
 *     says neither; with none it says what the rules are and lists the
 *     three ways to begin;
 *   - a row puts its text in the editor and writes nothing: Save is
 *     offered, the tab holds no work until the text is typed in, and
 *     until then it says the file is not made yet;
 *   - over a text the tab says what the rules are for, in one line;
 *   - Save writes the tab's text whole into the workspace shown, an
 *     emptied text too;
 *   - a text nobody typed in follows the saved one, a removal included; a
 *     typed-in text stays;
 *   - a text too long, and any other failed save, are each said in one
 *     sentence;
 *   - another workspace shown is another body: its own rules file or its
 *     empty state, never the text typed or started for the one before;
 *   - a person who may only read reads the line, gets no Save and no
 *     way to begin, and can still type;
 *   - where the host reads a rules file, the text is asked about at once
 *     when it arrives and after the typing pause from then on, and a
 *     refused text's refusals are counted under it.
 */

import { clearIdentitySnapshot, setWorkspaceOrgsProvider, type WorkspaceAct } from '@openheaders/core/identity';
import { installSpecRulesHost, type RulesFileCheckOutcome, type SpecRulesHost } from '@openheaders/spec-rules/host';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import type { SpecRulesSetResult } from '@openheaders/ui/shared/sync/spec-rules-write-client';
import { useRulesFileStarted } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-started';
import {
  RULES_FILE_STARTS,
  rulesFileStarter,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import { TEXT_PAUSE_MS } from '@openheaders/ui/workbench/components/specs/text-pause';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage } from '../../../helpers/chrome-storage-backing';
import '../../../helpers/resize-observer';
import {
  A_READERS,
  OWN_WORKSPACE,
  seedBrowserJoinedToTheTeam,
  TEAM_WORKSPACE,
  theHostMirrors,
  workspaceOrgsOf,
} from '../../../helpers/said-acts';
import { InAShownWorkspace } from '../../../helpers/save-seating';

// EditorHeader and the Editor menu read their settings through the registry the schema barrel fills.
import '@openheaders/ui/workbench/settings/schema';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const HOUSE = '# Payments house rules\nrules:\n  operation-description: error\n';
const TEAMMATES = `${HOUSE}  operation-tags: warn\n`;
const BROKEN = 'rules:\n  owner-is-named:\n    then:\n      function: checkOwner\n';

const NOT_KNOWN: SpecRulesFile = { known: false };
const saved = (text: string | null): SpecRulesFile => ({ known: true, text });

let file: SpecRulesFile = NOT_KNOWN;
const saveText = vi.fn(async (..._args: unknown[]): Promise<SpecRulesSetResult> => ({ ok: true }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecRulesFile', () => ({
  useSpecRulesFile: () => file,
}));
vi.mock('@openheaders/ui/shared/sync/spec-rules-write-client', () => ({
  applySpecRulesSet: saveText,
  applySpecRulesRemove: vi.fn(),
}));
// The text edits in a plain textarea here, not Monaco, whose language workers do not run under jsdom.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value, onChange }: { value?: string; onChange?: (next: string) => void }) => (
    <textarea data-testid="code-editor" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));

const { default: RulesFileTab } = await import('@openheaders/ui/workbench/components/specs/rules-file/RulesFileTab');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

const A_SPEC_EDITORS: readonly WorkspaceAct[] = ['workspace:read', 'spec:update'];
const LINE = 'You can only read this workspace. Changes here are not saved.';

function tree(onDirtyChange: (dirty: boolean) => void, workspaceId: string) {
  return (
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace workspaceId={workspaceId}>
            <RulesFileTab workspaceId={workspaceId} onDirtyChange={onDirtyChange} />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>
  );
}

/**
 * Mounts the tab in the team's workspace; `shows` tells it a later state
 * of that workspace's rules file, `showsWorkspace` another workspace with
 * its own.
 */
function mountTab(initial: SpecRulesFile) {
  file = initial;
  const onDirtyChange = vi.fn<(dirty: boolean) => void>();
  const view = render(tree(onDirtyChange, TEAM_WORKSPACE));
  return {
    onDirtyChange,
    shows: (next: SpecRulesFile) => {
      file = next;
      view.rerender(tree(onDirtyChange, TEAM_WORKSPACE));
    },
    showsWorkspace: (workspaceId: string, its: SpecRulesFile) => {
      file = its;
      view.rerender(tree(onDirtyChange, workspaceId));
    },
  };
}

/** The header's Save, by the word it shows: "Save" over edits, "Saved" over none. */
const headerSave = (word: 'Save' | 'Saved'): HTMLButtonElement | null =>
  screen.queryAllByRole<HTMLButtonElement>('button').find((each) => each.textContent === word) ?? null;
const RULES_FILE_STARTER = rulesFileStarter('built-in');
/** The start page's title. */
const emptyTitle = (): string | null => screen.getByTestId('rules-file-empty-title').textContent;
/** Whether the tab says its workspace's rules file is started and not made yet. */
const saysNotMadeYet = (): boolean => renderHook(() => useRulesFileStarted(TEAM_WORKSPACE)).result.current;
const editor = (): HTMLTextAreaElement => screen.getByTestId('code-editor') as HTMLTextAreaElement;
const types = (text: string) => fireEvent.change(editor(), { target: { value: text } });
const holdsWork = (onDirtyChange: ReturnType<typeof vi.fn>) => onDirtyChange.mock.calls.at(-1)?.[0];

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  await theHostMirrors(A_SPEC_EDITORS);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  clearIdentitySnapshot();
  installSpecRulesHost(null);
  file = NOT_KNOWN;
  saveText.mockReset();
  saveText.mockResolvedValue({ ok: true });
});

describe('the Rules file tab — a workspace with no rules file', () => {
  it('says neither until the page knows whether the workspace has one', () => {
    mountTab(NOT_KNOWN);
    expect(screen.getByTestId('rules-file-header-name').textContent).toBe('Spec rules');
    expect(screen.queryByTestId('rules-file-empty')).toBeNull();
    expect(screen.queryByTestId('code-editor')).toBeNull();
  });

  it('draws the rules file’s own mark beside its name', () => {
    mountTab(NOT_KNOWN);
    expect(screen.getByTestId('rules-file-mark').textContent).toBe('LINT');
  });

  it('says what the rules are and lists the three ways to begin', () => {
    const { onDirtyChange } = mountTab(saved(null));
    expect(emptyTitle()).toBe('No spec rules yet');
    expect(
      RULES_FILE_STARTS.map(
        (start) => screen.getByTestId(`rules-file-start-${start}`).querySelector('.oh-empty-action-label')?.textContent,
      ),
    ).toEqual(['Start from the built-in rules', 'Turn a rule off, or make one an error', 'Write a rule of your own']);
    expect(screen.queryByTestId('code-editor')).toBeNull();
    expect(screen.queryByTestId('rules-file-says')).toBeNull();
    expect(headerSave('Saved')?.disabled).toBe(true);
    expect(holdsWork(onDirtyChange)).toBe(false);
  });

  it('puts a row’s own text in the editor at the press', () => {
    for (const start of RULES_FILE_STARTS) {
      mountTab(saved(null));
      fireEvent.click(screen.getByTestId(`rules-file-start-${start}`));
      expect(editor().value).toBe(rulesFileStarter(start));
      cleanup();
    }
  });

  it('writes nothing at the press: Save is offered, the tab holds no work and says the file is not made yet', () => {
    const { onDirtyChange } = mountTab(saved(null));
    expect(saysNotMadeYet()).toBe(false);
    fireEvent.click(screen.getByTestId('rules-file-start-built-in'));
    expect(editor().value).toBe(RULES_FILE_STARTER);
    expect(screen.queryByTestId('rules-file-empty')).toBeNull();
    expect(screen.getByTestId('rules-file-says').querySelector('span')?.textContent).toBe(
      'Every OpenAPI and AsyncAPI spec in this workspace is checked against these rules.',
    );
    expect(saysNotMadeYet()).toBe(true);
    expect(headerSave('Save')?.disabled).toBe(false);
    expect(holdsWork(onDirtyChange)).toBe(false);
    expect(saveText).not.toHaveBeenCalled();
  });

  it('holds work once the started text is typed in, and no longer says the file is not made yet', () => {
    const { onDirtyChange } = mountTab(saved(null));
    fireEvent.click(screen.getByTestId('rules-file-start-built-in'));
    types(`${RULES_FILE_STARTER}# ours\n`);
    expect(holdsWork(onDirtyChange)).toBe(true);
    expect(saysNotMadeYet()).toBe(false);
  });

  it('saves a started rules file whole into the workspace shown, and is clean once it is the saved one', async () => {
    const { shows, onDirtyChange } = mountTab(saved(null));
    fireEvent.click(screen.getByTestId('rules-file-start-built-in'));
    await act(async () => headerSave('Save')?.click());
    expect(saveText).toHaveBeenCalledTimes(1);
    expect(saveText.mock.calls[0][0]).toEqual({ text: RULES_FILE_STARTER });
    expect(saveText.mock.calls[0][1]).toMatchObject({ workspaceId: TEAM_WORKSPACE, surfaceId: 'workbench' });

    shows(saved(RULES_FILE_STARTER));
    expect(headerSave('Saved')?.disabled).toBe(true);
    expect(holdsWork(onDirtyChange)).toBe(false);
    expect(saysNotMadeYet()).toBe(false);
  });
});

describe('the Rules file tab — a workspace with a rules file', () => {
  it('shows the saved text with nothing to save', () => {
    const { onDirtyChange } = mountTab(saved(HOUSE));
    expect(editor().value).toBe(HOUSE);
    expect(headerSave('Saved')?.disabled).toBe(true);
    expect(holdsWork(onDirtyChange)).toBe(false);
  });

  it('saves what was typed, an emptied text too', async () => {
    const { onDirtyChange } = mountTab(saved(HOUSE));
    types('');
    expect(editor().value).toBe('');
    expect(holdsWork(onDirtyChange)).toBe(true);
    await act(async () => headerSave('Save')?.click());
    expect(saveText.mock.calls[0][0]).toEqual({ text: '' });
  });

  it('follows a teammate’s change while nobody typed in it, and keeps a typed-in text', () => {
    const { shows } = mountTab(saved(HOUSE));
    shows(saved(TEAMMATES));
    expect(editor().value).toBe(TEAMMATES);

    types('rules: {}\n');
    shows(saved(HOUSE));
    expect(editor().value).toBe('rules: {}\n');
    expect(headerSave('Save')?.disabled).toBe(false);
  });

  it('returns to the empty state when the rules file is removed, and keeps a typed-in text as one to save', () => {
    const clean = mountTab(saved(HOUSE));
    clean.shows(saved(null));
    expect(screen.getByTestId('rules-file-empty')).toBeTruthy();
    expect(screen.queryByTestId('code-editor')).toBeNull();
    cleanup();

    const typed = mountTab(saved(HOUSE));
    types(TEAMMATES);
    typed.shows(saved(null));
    expect(editor().value).toBe(TEAMMATES);
    expect(headerSave('Save')?.disabled).toBe(false);
  });

  it('says a text is too long to save, in one sentence with the most it may hold', async () => {
    saveText.mockResolvedValue({ ok: false, reason: 'too-long' });
    mountTab(saved(HOUSE));
    types(TEAMMATES);
    await act(async () => headerSave('Save')?.click());
    expect(await screen.findByText('The spec rules are too long to save: at most 200,000 characters.')).toBeTruthy();
    expect(editor().value).toBe(TEAMMATES);
    expect(headerSave('Save')?.disabled).toBe(false);
  });

  it('says any other failed save in one sentence', async () => {
    saveText.mockResolvedValue({ ok: false, reason: 'other', message: 'store unavailable' });
    mountTab(saved(HOUSE));
    types(TEAMMATES);
    await act(async () => headerSave('Save')?.click());
    expect(await screen.findByText('Could not save the spec rules.')).toBeTruthy();
  });
});

describe('the Rules file tab — another workspace shown', () => {
  it('shows that workspace’s rules file, never the text typed for the one before', () => {
    const { showsWorkspace, onDirtyChange } = mountTab(saved(HOUSE));
    types('rules: {}\n');
    expect(holdsWork(onDirtyChange)).toBe(true);

    showsWorkspace(OWN_WORKSPACE, saved(TEAMMATES));
    expect(editor().value).toBe(TEAMMATES);
    expect(holdsWork(onDirtyChange)).toBe(false);
  });

  it('shows the empty state of a workspace with no rules file after a started one', () => {
    const { showsWorkspace } = mountTab(saved(null));
    fireEvent.click(screen.getByTestId('rules-file-start-built-in'));
    expect(editor().value).toBe(RULES_FILE_STARTER);

    showsWorkspace(OWN_WORKSPACE, saved(null));
    expect(screen.getByTestId('rules-file-empty')).toBeTruthy();
    expect(screen.queryByTestId('code-editor')).toBeNull();
  });
});

describe('the Rules file tab — a person who may only read', () => {
  beforeEach(() => theHostMirrors(A_READERS));

  it('reads the line and the text, can type, and gets no Save', () => {
    mountTab(saved(HOUSE));
    expect(screen.getByText(LINE)).toBeTruthy();
    types(TEAMMATES);
    expect(editor().value).toBe(TEAMMATES);
    expect(headerSave('Save')).toBeNull();
    expect(headerSave('Saved')).toBeNull();
  });

  it('reads what the rules are where the workspace has none, with no way to begin', () => {
    mountTab(saved(null));
    expect(emptyTitle()).toBe('No spec rules yet');
    expect(screen.getByTestId('rules-file-empty').querySelector('button')).toBeNull();
    expect(screen.queryByTestId('rules-file-start-preview')).toBeNull();
    expect(screen.getByText(LINE)).toBeTruthy();
  });
});

describe('the Rules file tab — a host that reads a rules file', () => {
  interface Ask {
    rules: string;
    answer(outcome: RulesFileCheckOutcome): Promise<void>;
  }

  /** The rules file's tab asks about its own text, never about a spec's. */
  const notTheRulesFileTabsAsk: SpecRulesHost['check'] = () =>
    Promise.reject(new Error("the rules file's tab asked about a spec's text"));

  /** A host whose asks stay out until the case answers them. */
  function installFakeHost(): Ask[] {
    const asks: Ask[] = [];
    const door: SpecRulesHost['checkRulesFile'] = (_asker, rules) =>
      new Promise((settle) => {
        asks.push({
          rules,
          answer: async (outcome) => {
            await act(async () => settle(outcome));
          },
        });
      });
    installSpecRulesHost({
      check: notTheRulesFileTabsAsk,
      checkAgain: notTheRulesFileTabsAsk,
      checkRulesFile: door,
      checkRulesFileAgain: door,
    });
    return asks;
  }

  it('draws no strip where the host reads none', () => {
    mountTab(saved(HOUSE));
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-rules-line')).toBeNull();
  });

  it('asks about the saved text at once and says it reads', async () => {
    const asks = installFakeHost();
    mountTab(saved(HOUSE));
    expect(asks.map((ask) => ask.rules)).toEqual([HOUSE]);
    await asks[0].answer({ kind: 'read' });
    expect(screen.getByTestId('spec-problems-clean').textContent).toBe('The spec rules read');
  });

  it('asks about a typed text once it has stood for the pause, saved or not, and counts its refusals', async () => {
    const asks = installFakeHost();
    mountTab(saved(HOUSE));
    await asks[0].answer({ kind: 'read' });

    vi.useFakeTimers();
    types(BROKEN);
    act(() => vi.advanceTimersByTime(TEXT_PAUSE_MS - 1));
    expect(asks).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1));
    expect(asks.map((ask) => ask.rules)).toEqual([HOUSE, BROKEN]);
    vi.useRealTimers();

    await asks[1].answer({
      kind: 'refused',
      refusals: [{ reason: 'unknown-function', about: 'checkOwner', line: 3 }],
    });
    expect(screen.getByTestId('spec-problems-errors').textContent).toBe('1 error');
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    expect(screen.getByTestId('spec-problem-row').textContent).toBe(
      '“checkOwner” is not one of the rules’ functionsLine 4',
    );
    expect(saveText).not.toHaveBeenCalled();
  });

  it('asks nothing where the workspace has no rules file, and about a started one at once', () => {
    const asks = installFakeHost();
    mountTab(saved(null));
    expect(asks).toHaveLength(0);
    fireEvent.click(screen.getByTestId('rules-file-start-built-in'));
    expect(asks.map((ask) => ask.rules)).toEqual([RULES_FILE_STARTER]);
  });
});
