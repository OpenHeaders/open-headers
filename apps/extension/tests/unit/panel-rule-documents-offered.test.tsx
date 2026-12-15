// @vitest-environment jsdom
/**
 * A rule's two documents in the DevTools panel — a header value's and a
 * response rule's — by whether the person may save the rule on the
 * active workspace.
 *
 * Pins, for each document:
 *   - who may update a rule gets Save and no line, the close guard is
 *     handed the save, and the save key writes the rule;
 *   - a read-only member keeps a draft and gets no Save and the one line
 *     under the toolbar; the close guard is handed no save; the save key
 *     writes nothing and still never reaches the browser;
 *   - until the page knows what the person holds, the document is drawn
 *     as it was before;
 *   - a person who stops holding the save loses Save and reads the line
 *     with the document open, and the close guard's save is taken back.
 * And a new rule's document follows the making of a rule, the whole
 * press: who may make one gets Save, the close guard's save and a key
 * that makes the rule; a read-only member keeps the draft it was born
 * with and gets no Save, the line, no save for the close guard and a key
 * that makes nothing; it is drawn as before until the page knows.
 */

// A rule's document reads a rules setting; its definition is registered by this import.
import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/rules-engine';
import { clearIdentitySnapshot, setWorkspaceOrgsProvider, type WorkspaceAct } from '@openheaders/core/identity';
import type { HeaderRule, ResponseRule, ResponseRuleDraft, Rule } from '@openheaders/core/types';
import { RuleEditorTab } from '@openheaders/ui/panel/components/rule-editor-document/RuleEditorTab';
import { ValueDocumentTab } from '@openheaders/ui/panel/components/value-document/ValueDocumentTab';
import {
  buildRuleEditorDraftTab,
  buildRuleEditorTab,
  buildRuleValueTab,
} from '@openheaders/ui/panel/data/inspector-tab';
import { PanelOffersProviders } from '@openheaders/ui/panel/offers/PanelOffersProviders';
import { isMac } from '@openheaders/ui/shared/platform';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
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

const { mockUpdateRule, mockMakeTheRule, panel } = vi.hoisted(() => {
  /** The workspace the panel shows, and the rules its mirror holds. */
  const panel: { workspaceId: string | null; rules: Map<string, unknown> } = { workspaceId: null, rules: new Map() };
  return { mockUpdateRule: vi.fn(), mockMakeTheRule: vi.fn(), panel };
});

// The chain a new rule's Save runs is held by its own proof; here it is what the Save calls, or does not.
vi.mock('@openheaders/ui/panel/components/rule-quick-editor/use-quick-create-save', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/panel/components/rule-quick-editor/use-quick-create-save')>()),
  performQuickCreateSave: mockMakeTheRule,
}));

vi.mock('@openheaders/ui/context', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/ui/context')>()),
  useLiveRule: (uid: string | null) => (uid === null ? null : (panel.rules.get(uid) ?? null)),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => panel.workspaceId,
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({
  useRuleMutator: () => ({ updateRule: mockUpdateRule }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({
  useRules: () => ({ localCollections: [], localCollectionTrees: [] }),
}));
vi.mock('@openheaders/ui/shared/workspace-intent', () => ({
  openWorkspace: () => Promise.resolve({ ok: true, tabId: 1, path: '/' }),
}));
// Monaco is out of scope in jsdom: each body is a plain field with the same value and change.
vi.mock('@openheaders/ui/panel/components/detail/CodeViewer', () => ({
  default: ({ value, onChange }: { value: string; onChange?: (value: string) => void }) => (
    <textarea data-testid="document-body" value={value} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));
vi.mock('@openheaders/ui/workbench/components/rule-fields/FormatAwareBodyEditor', () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <textarea data-testid="document-body" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));
vi.mock('@openheaders/ui/panel/components/rule-quick-editor/QuickConditionsRow', () => ({
  QuickConditionsRow: () => null,
}));
vi.mock('@openheaders/ui/panel/components/rule-quick-editor/QuickDestinationRow', () => ({
  QuickDestinationRow: () => null,
}));

const LINE = 'You can only read this workspace. Changes here are not saved.';

const A_RULE_MAKERS: readonly WorkspaceAct[] = ['workspace:read', 'rule:create', 'rule:update'];
const A_RULE_CREATE_ALONE: readonly WorkspaceAct[] = ['workspace:read', 'rule:create'];

const b64url = (part: object): string =>
  btoa(JSON.stringify(part)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
/** A value the document knows how to open: a token, whose payload is its body. */
const TOKEN = `Bearer ${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({ region: 'eu' })}.signature`;

const HEADER_RULE: HeaderRule = {
  schemaVersion: 5,
  uid: 'rule-1',
  path: 'rules/Team/Team session',
  name: 'Team session',
  enabled: true,
  published: true,
  type: 'header',
  conditions: [],
  action: {
    requestHeaders: [{ uid: 'mod-1', operation: 'override', headerName: 'Authorization', value: TOKEN }],
    responseHeaders: [],
  },
};

const RESPONSE_RULE: ResponseRule = {
  schemaVersion: 5,
  uid: 'rule-2',
  path: 'rules/Team/Team answer',
  name: 'Team answer',
  enabled: true,
  published: true,
  type: 'response',
  conditions: [],
  action: {
    responseSource: 'mock',
    bodyType: 'static',
    responseBody: '{"region":"eu"}',
    statusCode: 200,
    contentType: 'application/json',
    responseHeaders: {},
  },
};

const NEW_RULE: ResponseRuleDraft = {
  type: 'response',
  url: 'https://api.openheaders.io/v1/users',
  requestMethods: ['GET'],
  responseSource: 'network',
  bodyType: 'static',
  statusCode: 200,
  responseBody: '{"users":[]}',
  contentType: 'application/json',
  resourceType: 'rest',
};

const VALUE_TAB = buildRuleValueTab({
  ruleUid: HEADER_RULE.uid,
  direction: 'request',
  modUid: 'mod-1',
  headerName: 'Authorization',
  timestamp: 1,
});
const RULE_TAB = buildRuleEditorTab({ ruleUid: RESPONSE_RULE.uid, ruleName: RESPONSE_RULE.name, timestamp: 1 });
const NEW_RULE_TAB = buildRuleEditorDraftTab({
  nonce: 'nonce-1',
  name: 'users override',
  draft: NEW_RULE,
  conditions: [],
  timestamp: 1,
});

type RegisterSave = (save: (() => Promise<boolean>) | null) => void;

const registerSave = vi.fn<RegisterSave>();
const onDirtyChange = vi.fn<(dirty: boolean) => void>();

type OpenDocument = () => React.ReactElement;

const DOCUMENTS: ReadonlyArray<readonly [string, OpenDocument]> = [
  [
    "a header value's document",
    () => <ValueDocumentTab tab={VALUE_TAB} registerSave={registerSave} onDirtyChange={onDirtyChange} />,
  ],
  [
    "a response rule's document",
    () => <RuleEditorTab tab={RULE_TAB} registerSave={registerSave} onDirtyChange={onDirtyChange} />,
  ],
];

async function open(document: OpenDocument): Promise<void> {
  render(<App>{document()}</App>);
  await screen.findByTestId('document-body');
}

const save = (): HTMLElement | null =>
  screen.queryAllByRole('button').find((each) => each.textContent === 'Save') ?? null;
const line = (): HTMLElement | null => screen.queryByText(LINE);
const handedToTheCloseGuard = () => registerSave.mock.lastCall?.[0] ?? null;

function changeTheBody(): void {
  fireEvent.change(screen.getByTestId('document-body'), { target: { value: '{"region":"us"}' } });
}

/** Press the save key; answers whether the document kept it from the browser. */
function pressTheSaveKey(): boolean {
  const press = new KeyboardEvent('keydown', {
    key: 's',
    metaKey: isMac,
    ctrlKey: !isMac,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    window.dispatchEvent(press);
  });
  return press.defaultPrevented;
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  panel.workspaceId = TEAM_WORKSPACE;
  const rules: Rule[] = [HEADER_RULE, RESPONSE_RULE];
  panel.rules = new Map(rules.map((rule) => [rule.uid, rule]));
  mockUpdateRule.mockResolvedValue({ ok: true, rule: HEADER_RULE });
  mockMakeTheRule.mockResolvedValue({ ruleUid: 'rule-new', published: true });
});

afterEach(() => {
  cleanup();
  clearIdentitySnapshot();
  vi.clearAllMocks();
});

describe.each(DOCUMENTS)('%s, by whether the person may save the rule', (_name, document) => {
  it('gives who may update a rule Save and no line, hands the close guard the save, and the key writes the rule', async () => {
    await theHostMirrors(A_RULE_EDITORS);

    await open(document);
    changeTheBody();

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
    expect(handedToTheCloseGuard()).toBeTypeOf('function');
    expect(pressTheSaveKey()).toBe(true);
    await waitFor(() => expect(mockUpdateRule).toHaveBeenCalledTimes(1));
  });

  it('leaves a read-only member a draft, with no Save, the line, no save for the close guard and a key that writes nothing', async () => {
    await theHostMirrors(A_READERS);

    await open(document);
    changeTheBody();

    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(registerSave).toHaveBeenCalled();
    expect(registerSave.mock.calls.every(([handed]) => handed === null)).toBe(true);
    expect(pressTheSaveKey()).toBe(true);
    expect(mockUpdateRule).not.toHaveBeenCalled();
  });

  it('puts the line under the toolbar, above the body', async () => {
    await theHostMirrors(A_READERS);

    await open(document);

    const toolbar = screen.getByRole('button', { name: /Open (rule )?in workspace/ });
    const body = screen.getByTestId('document-body');
    const band = line();
    if (!band) throw new Error('no line was drawn');
    expect(toolbar.compareDocumentPosition(band) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(band.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('is drawn as it was before until the page knows what the person holds', async () => {
    // A read-only member's word is kept, and the panel has no workspace to ask it of yet.
    await theHostMirrors(A_READERS);
    panel.workspaceId = null;

    await open(document);
    changeTheBody();

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
    expect(handedToTheCloseGuard()).toBeTypeOf('function');
    pressTheSaveKey();
    await waitFor(() => expect(mockUpdateRule).toHaveBeenCalledTimes(1));
  });

  it('loses Save, reads the line and takes the save back from the close guard when the person stops holding it', async () => {
    await theHostMirrors(A_RULE_EDITORS);
    await open(document);
    changeTheBody();
    expect(save()).toBeTruthy();

    await act(() => theHostMirrors(A_READERS));

    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(handedToTheCloseGuard()).toBeNull();
    pressTheSaveKey();
    expect(mockUpdateRule).not.toHaveBeenCalled();
  });
});

describe("a new rule's document, by whether the person may make a rule", () => {
  async function openNewRule(): Promise<void> {
    render(
      <App>
        <PanelOffersProviders workspaceId={panel.workspaceId}>
          <RuleEditorTab tab={NEW_RULE_TAB} registerSave={registerSave} onDirtyChange={onDirtyChange} />
        </PanelOffersProviders>
      </App>,
    );
    await screen.findByTestId('document-body');
  }

  it('gives who may make a rule Save and no line, hands the close guard the save, and the key makes the rule', async () => {
    await theHostMirrors(A_RULE_MAKERS);

    await openNewRule();

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
    expect(handedToTheCloseGuard()).toBeTypeOf('function');
    expect(pressTheSaveKey()).toBe(true);
    await waitFor(() => expect(mockMakeTheRule).toHaveBeenCalledTimes(1));
  });

  it('leaves a read-only member the draft it was born with, with no Save, the line, no save for the close guard and a key that makes nothing', async () => {
    await theHostMirrors(A_READERS);

    await openNewRule();

    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByTestId<HTMLInputElement>('oh-ruledoc-name').value).toBe('users override');
    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(registerSave).toHaveBeenCalled();
    expect(registerSave.mock.calls.every(([handed]) => handed === null)).toBe(true);
    expect(pressTheSaveKey()).toBe(true);
    expect(mockMakeTheRule).not.toHaveBeenCalled();
  });

  it.each([
    ['the making of a rule without its update', A_RULE_CREATE_ALONE],
    ["a rule's update without its making", A_RULE_EDITORS],
  ])('asks the whole press: %s is not enough', async (_what, acts) => {
    await theHostMirrors(acts);

    await openNewRule();

    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(handedToTheCloseGuard()).toBeNull();
  });

  it('is drawn as it was before until the page knows what the person holds', async () => {
    // A read-only member's word is kept, and the panel has no workspace to ask it of yet.
    await theHostMirrors(A_READERS);
    panel.workspaceId = null;

    await openNewRule();

    expect(save()).toBeTruthy();
    expect(line()).toBeNull();
    expect(handedToTheCloseGuard()).toBeTypeOf('function');
  });

  it('loses Save, reads the line and takes the save back from the close guard when the person stops holding the making', async () => {
    await theHostMirrors(A_RULE_MAKERS);
    await openNewRule();
    expect(save()).toBeTruthy();

    await act(() => theHostMirrors(A_READERS));

    expect(save()).toBeNull();
    expect(line()).toBeTruthy();
    expect(handedToTheCloseGuard()).toBeNull();
    pressTheSaveKey();
    expect(mockMakeTheRule).not.toHaveBeenCalled();
  });
});
