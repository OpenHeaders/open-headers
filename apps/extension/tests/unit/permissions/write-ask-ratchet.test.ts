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
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const UI_SRC_ROOT = path.resolve(__dirname, '../../../../../packages/ui/src');
const WORKBENCH_ROOT = path.join(UI_SRC_ROOT, 'workbench');
const PROVIDERS_ROOT = path.join(UI_SRC_ROOT, 'context');

/** A provider's value type, and the hooks that return the whole of it. */
const PROVIDER_HOOKS: Readonly<Record<string, readonly string[]>> = {
  RuleContextValue: ['useRules'],
  RequestsContextValue: ['useRequests', 'useRequestsContext'],
  EnvironmentContextValue: ['useEnvironments', 'useEnvironmentContext'],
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

const WRITE_IMPORTS: readonly RegExp[] = [/-write-client$/, /\/hooks\/mutators\//];

const ASK_IMPORT = /\/shared\/permissions\/|\/offers\/|useSidebarOffers|offered-row/;

const ASK_INPUT = /\bmay[A-Z]\w*/;

const LISTED: readonly string[] = [
  'add-sample-collection.ts',
  'components/graphql-request-editor/GraphqlRequestEditor.tsx',
  'components/graphql-request-editor/useGraphqlSubscriptionPlane.ts',
  'components/grpc-request-editor/GrpcRequestEditor.tsx',
  'components/grpc-request-editor/useGrpcInvokePlane.ts',
  'components/grpc-response-example/GrpcResponseExampleView.tsx',
  'components/live/LiveVariableCreateMode.tsx',
  'components/live/LiveVariableEditor.tsx',
  'components/live/LiveWorkflowEditor.tsx',
  'components/live/WorkflowStatusPanel.tsx',
  'components/live/use-schedule-pause.ts',
  'components/mock/MockEditorTab.tsx',
  'components/mqtt-request-editor/MqttRequestEditor.tsx',
  'components/mqtt-request-editor/useMqttSessionPlane.ts',
  'components/mqtt-response-example/MqttResponseExampleView.tsx',
  'components/request-container/RequestContainerEditor.tsx',
  'components/request-editor/MultipartEditor.tsx',
  'components/request-editor/OAuth2AuthEditor.tsx',
  'components/request-editor/RequestEditor.tsx',
  'components/request-editor/response/ResponsePanel.tsx',
  'components/request-editor/response/TrustCertificateOffer.tsx',
  'components/response-example/ResponseExampleView.tsx',
  'components/rule-container/RuleContainerEditor.tsx',
  'components/rule/RuleEditor.tsx',
  'components/save/SaveAsTemplateModal.tsx',
  'components/script-editor/SaveToPackagePopover.tsx',
  'components/specs/GenerateCollectionModal.tsx',
  'components/specs/GenerateGraphqlCollectionModal.tsx',
  'components/specs/GenerateProtoCollectionModal.tsx',
  'components/specs/GenerateWsCollectionModal.tsx',
  'components/specs/SpecEditorTab.tsx',
  'components/specs/UpdateCollectionModal.tsx',
  'components/template-input/LiveReferencePopover.tsx',
  'components/template-input/SetAsVariablePopover.tsx',
  'components/template-input/VariableHoverPopover.tsx',
  'components/template/TemplateEditor.tsx',
  'components/variables/EnvironmentEditor.tsx',
  'components/variables/LiveVariablesEditor.tsx',
  'components/variables/VaultEditor.tsx',
  'components/variables/WorkspaceVariablesEditor.tsx',
  'components/variables/use-collection-variables-draft.ts',
  'components/websocket-request-editor/WebSocketRequestEditor.tsx',
  'components/websocket-request-editor/useWsSessionPlane.ts',
  'components/workspace-export/ImportExportModals.tsx',
  'components/ws-response-example/WsResponseExampleView.tsx',
  'hooks/useConvertRequestToGraphql.tsx',
  'hooks/useResponsiveLayout.ts',
  'hooks/useSaveRuleFlow.ts',
  'services/env-switcher.tsx',
  'settings/components/offline-fallback-order-row.tsx',
  'settings/components/trusted-roots-row.tsx',
  'settings/fields/FilesBrowserField.tsx',
];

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

function standingOf(file: string, byHook: Map<string, string[]>): Standing {
  const code = fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
    .join('\n');
  const imports = [...code.matchAll(/import\s+(type\s+)?[^;]*?from\s+'([^']+)'/g)].map((match) => ({
    typeOnly: match[1] !== undefined,
    from: match[2],
  }));
  const importsWrite = imports.some(({ typeOnly, from }) => !typeOnly && WRITE_IMPORTS.some((p) => p.test(from)));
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
  });

  it('ask first, in every file not listed', () => {
    const listed = new Set(LISTED);
    const unasked = [...standings]
      .filter(([file, { fires, asks }]) => fires && !asks && !listed.has(file))
      .map(
        ([file]) =>
          `packages/ui/src/workbench/${file} fires a write and asks nobody whether the person may. ` +
          'Offer the control only where its acts are held: `pressOffered` over `useHeldActs` ' +
          '(packages/ui/src/shared/permissions/), or the offers in packages/ui/src/workbench/offers/, ' +
          'or an answer the caller read, handed in as a `may…` input. Do not add the file to this list.',
      );
    expect(unasked).toEqual([]);
  });

  it('leave no entry for a file that asks, or that fires none', () => {
    const stale = LISTED.filter((file) => {
      const standing = standings.get(file);
      return standing === undefined || !standing.fires || standing.asks;
    }).map((file) => `packages/ui/src/workbench/${file} asks, or fires no write: remove its entry.`);
    expect(stale).toEqual([]);
  });
});
