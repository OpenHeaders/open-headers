/**
 * The write-ask ratchet (the Permissions plan, slice 7): a workbench
 * file that fires a write first asks whether the person may. The files
 * in `LISTED` fired a write without asking when the ratchet landed. The
 * list may only shrink: a new file that writes without asking fails,
 * and a listed file that asks, or no longer writes, fails until its
 * entry is removed.
 *
 * A file fires a write when it imports a write client or a mutator
 * hook, or calls a hook that returns a provider's whole value and names
 * a function that provider hands out — every function its value type
 * declares, read here by a parse, less the ones in `READS`. A file asks
 * when it imports the read (the permissions folder, an offers module)
 * or takes an answer its caller read, an input named `may…`.
 *
 * Per file and at text level: a file that asks for one press passes for
 * all of them, and Save through the shared editor shell is not the
 * editor asking.
 *
 * Two rows stand beside the list, for a file that fires a write and
 * rightly asks nobody. `SAVES_ALONE`: its every write sits inside its
 * Save, whose standing the editor shell reads. `ASKS_NO_ROLE`: it
 * writes only what no role is asked for. Each row is held by a parse
 * of where the file names its writes.
 *
 * A write that names neither a client nor a provider's function would
 * pass the search unseen: the host's own file writes are held to the
 * files provider, whose functions the search follows.
 *
 * The popup's tree, which the side panel mounts too, fires no write at
 * all: every control of it is a way into the workbench, where the thing
 * is made and its Save writes. There a file handed a mutator as a typed
 * input would fire through it as well, so a type-only import of one
 * counts.
 *
 * The DevTools panel's tree is held the same way, with no list. There a
 * rule's writer is made in the save hooks, which ask; a body draws its
 * fields and hands its hook what to write.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { type WriteReference, writeReferences } from '../../helpers/write-references';

const UI_SRC_ROOT = path.resolve(__dirname, '../../../../../packages/ui/src');
const WORKBENCH_ROOT = path.join(UI_SRC_ROOT, 'workbench');
const POPUP_ROOT = path.join(UI_SRC_ROOT, 'popup');
const PANEL_ROOT = path.join(UI_SRC_ROOT, 'panel');
const PROVIDERS_ROOT = path.join(UI_SRC_ROOT, 'context');

const ENVIRONMENT_HOOKS: readonly string[] = ['useEnvironments', 'useEnvironmentContext'];

/** A provider's value type, and the hooks that return the whole of it. */
const PROVIDER_HOOKS: Readonly<Record<string, readonly string[]>> = {
  RuleContextValue: ['useRules'],
  RequestsContextValue: ['useRequests', 'useRequestsContext'],
  EnvironmentContextValue: ENVIRONMENT_HOOKS,
  LiveVariablesContextValue: ['useLiveVariables', 'useLiveVariablesContext'],
  LiveWorkflowsContextValue: ['useLiveWorkflows', 'useLiveWorkflowsContext'],
  FilesContextValue: ['useFiles', 'useFilesContext'],
  VaultContextValue: ['useVault', 'useVaultContext'],
  WorkspaceVariablesContextValue: ['useWorkspaceVariables', 'useWorkspaceVariablesContext'],
  PauseMarkersContextValue: ['usePauseMarkersContext'],
  OAuthBundlesContextValue: ['useOAuthBundlesContext'],
};

/** A provider whose functions write nothing to a workspace. */
const PROVIDERS_WITH_NO_WRITE: ReadonlySet<string> = new Set(['ThemeContextValue']);

/** The functions a provider hands out that only read. */
const READS: ReadonlySet<string> = new Set(['getRequest', 'readFile', 'refreshRules']);

const WRITE_CLIENT = /-write-client$/;
const MUTATOR_HOOK = /\/hooks\/mutators\//;
const WRITE_IMPORTS: readonly RegExp[] = [WRITE_CLIENT, MUTATOR_HOOK];

const ASK_IMPORT = /\/shared\/permissions\/|\/offers\/|useSidebarOffers|offered-row/;

const ASK_INPUT = /\bmay[A-Z]\w*/;

/** A call of one of the host's three file writes. */
const HOST_FILE_WRITE = /\.call\(\s*'(putFile|deleteFile|renameFile)'/;
const FILES_PROVIDER = 'context/FilesContext.tsx';

const LISTED: readonly string[] = [
  'components/graphql-request-editor/useGraphqlSubscriptionPlane.ts',
  'components/live/LiveVariableCreateMode.tsx',
  'components/live/LiveVariableEditor.tsx',
  'components/live/LiveWorkflowEditor.tsx',
  'components/live/WorkflowStatusPanel.tsx',
  'components/live/use-schedule-pause.ts',
  'components/request-editor/OAuth2AuthEditor.tsx',
];

/** A file that writes through its Save alone, and the function that is its Save. */
const SAVES_ALONE: Readonly<Record<string, string>> = {
  'components/grpc-response-example/GrpcResponseExampleView.tsx': 'handleSave',
  'components/mock/MockEditorTab.tsx': 'handleSave',
  'components/mqtt-response-example/MqttResponseExampleView.tsx': 'handleSave',
  'components/request-container/RequestContainerEditor.tsx': 'handleSave',
  'components/response-example/ResponseExampleView.tsx': 'handleSave',
  'components/template/TemplateEditor.tsx': 'handleSave',
  'components/variables/EnvironmentEditor.tsx': 'handleSave',
  'components/variables/VaultEditor.tsx': 'handleSave',
  'components/variables/WorkspaceVariablesEditor.tsx': 'handleSave',
  'components/variables/use-collection-variables-draft.ts': 'save',
  'components/ws-response-example/WsResponseExampleView.tsx': 'handleSave',
  'hooks/useSaveRuleFlow.ts': 'persist',
};

/** A file that writes nothing a role is asked for. */
const ASKS_NO_ROLE: readonly string[] = ['hooks/useResponsiveLayout.ts', 'services/env-switcher.tsx'];

/** The write client of a record outside the table: the panels' layout. */
const OUTSIDE_THE_TABLE = /\/layout-state-write-client$/;

/** The environments provider's pointers, kept in the device's own storage. */
const DEVICE_KEPT: ReadonlySet<string> = new Set([
  'setActiveEnvironment',
  'setDefaultEnvironment',
  'setManualEnv',
  'setCollectionEnvOverride',
]);

function asksNoRole({ name, from }: WriteReference): boolean {
  return OUTSIDE_THE_TABLE.test(from) || (ENVIRONMENT_HOOKS.includes(from) && DEVICE_KEPT.has(name));
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return entry.name.endsWith('.ts') || entry.name.endsWith('.tsx') ? [full] : [];
  });
}

/** Every `…ContextValue` type the providers declare, with its functions. */
function providerFunctions(): Map<string, string[]> {
  const declared = new Map<string, string[]>();
  for (const file of sourceFiles(PROVIDERS_ROOT)) {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    source.forEachChild((node) => {
      if (!ts.isInterfaceDeclaration(node) || !node.name.text.endsWith('ContextValue')) return;
      const functions = node.members
        .filter(
          (member) =>
            ts.isMethodSignature(member) ||
            (ts.isPropertySignature(member) && member.type !== undefined && ts.isFunctionTypeNode(member.type)),
        )
        .map((member) => member.name?.getText(source) ?? '');
      if (functions.length > 0) declared.set(node.name.text, functions);
    });
  }
  return declared;
}

function writesByHook(declared: Map<string, string[]>): Map<string, string[]> {
  const byHook = new Map<string, string[]>();
  for (const [provider, hooks] of Object.entries(PROVIDER_HOOKS)) {
    const writes = (declared.get(provider) ?? []).filter((name) => !READS.has(name));
    for (const hook of hooks) byHook.set(hook, writes);
  }
  return byHook;
}

interface Standing {
  fires: boolean;
  asks: boolean;
}

interface StandingSearch {
  /** Whether a write function taken as a typed input counts: a type-only import of a write module. */
  readonly typedInputsFire: boolean;
}

const WRITES_IMPORTED: StandingSearch = { typedInputsFire: false };
const WRITES_IMPORTED_OR_HANDED_IN: StandingSearch = { typedInputsFire: true };

function standingOf(file: string, byHook: Map<string, string[]>, search: StandingSearch = WRITES_IMPORTED): Standing {
  const code = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
    .join('\n');
  const imports = [...code.matchAll(/import\s+(type\s+)?[^;]*?from\s+'([^']+)'/g)].map((match) => ({
    typeOnly: match[1] !== undefined,
    from: match[2],
  }));
  const importsWrite = imports.some(
    ({ typeOnly, from }) => (search.typedInputsFire || !typeOnly) && WRITE_IMPORTS.some((p) => p.test(from)),
  );
  const takesWrite = [...byHook].some(
    ([hook, writes]) =>
      new RegExp(`\\b${hook}\\(`).test(code) && writes.some((name) => new RegExp(`\\b${name}\\b`).test(code)),
  );
  return {
    fires: importsWrite || takesWrite,
    asks: imports.some(({ from }) => ASK_IMPORT.test(from)) || ASK_INPUT.test(code),
  };
}

describe('workbench files that fire a write', () => {
  const declared = providerFunctions();
  const byHook = writesByHook(declared);
  const standings = new Map(
    sourceFiles(WORKBENCH_ROOT).map((file) => [
      path.relative(WORKBENCH_ROOT, file).split(path.sep).join('/'),
      standingOf(file, byHook),
    ]),
  );

  it('are read against every provider that hands out a function', () => {
    const unread = [...declared.keys()].filter(
      (provider) => !(provider in PROVIDER_HOOKS) && !PROVIDERS_WITH_NO_WRITE.has(provider),
    );
    expect(unread).toEqual([]);
    const missing = Object.keys(PROVIDER_HOOKS).filter((provider) => !declared.has(provider));
    expect(missing).toEqual([]);
    const handedOut = new Set([...declared.values()].flat());
    expect([...READS].filter((name) => !handedOut.has(name))).toEqual([]);
    const environments = declared.get('EnvironmentContextValue') ?? [];
    expect([...DEVICE_KEPT].filter((name) => !environments.includes(name))).toEqual([]);
  });

  const named = [...LISTED, ...Object.keys(SAVES_ALONE), ...ASKS_NO_ROLE];

  const references = (file: string): WriteReference[] =>
    writeReferences(path.join(WORKBENCH_ROOT, file), {
      clients: WRITE_CLIENT,
      mutators: MUTATOR_HOOK,
      byProviderHook: byHook,
    });

  it('ask first, in every file not listed', () => {
    const exempt = new Set(named);
    const unasked = [...standings]
      .filter(([file, { fires, asks }]) => fires && !asks && !exempt.has(file))
      .map(
        ([file]) =>
          `packages/ui/src/workbench/${file} fires a write and asks nobody whether the person may. ` +
          'Offer the control only where its acts are held: `pressOffered` over `useHeldActs` ' +
          '(packages/ui/src/shared/permissions/), or the offers in packages/ui/src/workbench/offers/, ' +
          'or an answer the caller read, handed in as a `may…` input. Do not add the file to this list; ' +
          'a file whose every write sits inside its Save is named in `SAVES_ALONE`, with that Save.',
      );
    expect(unasked).toEqual([]);
  });

  it('leave no entry for a file that asks, or that fires none', () => {
    const stale = named
      .filter((file) => {
        const standing = standings.get(file);
        return standing === undefined || !standing.fires || standing.asks;
      })
      .map((file) => `packages/ui/src/workbench/${file} asks, or fires no write: remove its entry.`);
    expect(stale).toEqual([]);
  });

  it('are named once, in the list or in one row', () => {
    expect(named.filter((file, at) => named.indexOf(file) !== at)).toEqual([]);
  });

  it('write through Save alone, in every file of that row', () => {
    const outside = Object.entries(SAVES_ALONE).flatMap(([file, save]) => {
      const writes = references(file).filter((each) => !asksNoRole(each));
      if (writes.length === 0) return [`packages/ui/src/workbench/${file}: the parse finds no write of a role's.`];
      return writes
        .filter(({ within }) => !within.includes(save))
        .map(
          ({ name, line }) =>
            `packages/ui/src/workbench/${file}:${line} names \`${name}\` outside \`${save}\`, its Save: ` +
            'the file no longer writes through Save alone. Offer the new control where its acts are held, ' +
            'and remove the file from `SAVES_ALONE`.',
        );
    });
    expect(outside).toEqual([]);
  });

  it('write nothing a role is asked for, in every file of that row', () => {
    const asked = ASKS_NO_ROLE.flatMap((file) => {
      const writes = references(file);
      if (writes.length === 0) return [`packages/ui/src/workbench/${file}: the parse finds no write.`];
      return writes
        .filter((each) => !asksNoRole(each))
        .map(
          ({ name, line }) =>
            `packages/ui/src/workbench/${file}:${line} names \`${name}\`, a write a role is asked for. ` +
            'Offer its control where its acts are held, and remove the file from `ASKS_NO_ROLE`.',
        );
    });
    expect(asked).toEqual([]);
  });

  it("are none in the popup's tree: nothing is written from it", () => {
    const files = sourceFiles(POPUP_ROOT);
    expect(files).not.toEqual([]);
    const firing = files
      .map((file) => ({
        file: path.relative(UI_SRC_ROOT, file).split(path.sep).join('/'),
        ...standingOf(file, byHook, WRITES_IMPORTED_OR_HANDED_IN),
      }))
      .filter(({ fires }) => fires)
      .map(
        ({ file }) =>
          `packages/ui/src/${file} fires a write. Nothing is written from the popup or the side panel: ` +
          'send an intent to the workbench (`openWorkspace`), where the thing is made and its Save asks, ' +
          'and offer the control by an answer of `usePopupOffers()` (packages/ui/src/popup/offers/). ' +
          'This tree has no list to add the file to.',
      );
    expect(firing).toEqual([]);
  });

  it("ask first, in every file of the DevTools panel's tree that fires one", () => {
    const fired = sourceFiles(PANEL_ROOT).map((file) => ({
      file: path.relative(UI_SRC_ROOT, file).split(path.sep).join('/'),
      ...standingOf(file, byHook, WRITES_IMPORTED_OR_HANDED_IN),
    }));
    expect(fired.filter(({ fires }) => fires)).not.toEqual([]);
    const unasked = fired
      .filter(({ fires, asks }) => fires && !asks)
      .map(
        ({ file }) =>
          `packages/ui/src/${file} fires a write and asks nobody whether the person may. ` +
          'Offer the control only where its acts are held: an answer of `usePanelOffers()` or the standing of ' +
          '`useRuleSaveOffered()` (packages/ui/src/panel/offers/), or one the caller read, handed in as a ' +
          "`may…` input. A body that only draws a rule's fields hands its save hook what to write and holds " +
          'no writer: the hook makes it, and asks. This tree has no list to add the file to.',
      );
    expect(unasked).toEqual([]);
  });

  it("reach the host's file writes through the files provider alone", () => {
    const callers = sourceFiles(UI_SRC_ROOT)
      .filter((file) => HOST_FILE_WRITE.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(UI_SRC_ROOT, file).split(path.sep).join('/'));
    expect(callers).toContain(FILES_PROVIDER);
    const direct = callers
      .filter((file) => file !== FILES_PROVIDER)
      .map(
        (file) =>
          `packages/ui/src/${file} calls one of the host's file writes itself. Write through \`useFiles()\`, ` +
          'which names the workspace the page shows and whose functions this search follows.',
      );
    expect(direct).toEqual([]);
  });
});
