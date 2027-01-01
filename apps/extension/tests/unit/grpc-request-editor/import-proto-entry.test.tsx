// @vitest-environment jsdom
/**
 * A gRPC request's "Import a .proto file…" — the entry that ends the
 * method picker's list and the Spec tab's. Pins, each list:
 *   - handed the import, the list holds the entry and a pick of it
 *     opens the file picker;
 *   - handed none — the person may not make a spec — the list has no
 *     such entry.
 * And the editor hands the import on only for who may make a spec.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The target's field reads the variable settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { Spec } from '@openheaders/core/types';
import { buildEmptyGrpcRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import { draftFromGrpcRequest } from '@openheaders/ui/workbench/components/grpc-request-editor/draft';
import GrpcRequestEditor from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcRequestEditor';
import GrpcSpecTab from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcSpecTab';
import type { GrpcDefinitionState } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcDefinition';
import type { GrpcSpecBinding } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcSpecBinding';
import { createImportedProtoSpecSeed } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { TargetRowWithItsList } from '../../helpers/grpc-method-list';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({ collections: [], collectionTrees: [], folders: [], updateGrpcRequest: vi.fn() }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => [GREETER] }));

// The message's editor is Monaco; the lists under test sit in the header and a tab.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  unseatThePerson();
});

const IMPORT = 'Import a .proto file…';

/** A spec the workspace holds and the request does not link: both lists offer it by name. */
const GREETER: Spec = {
  ...createImportedProtoSpecSeed('Greeter', 'greeter.proto', 'syntax = "proto3";\n'),
  schemaVersion: 5,
  uid: 'spec0001',
  path: 'specs/greeter-spec0001',
};

const NO_SPEC: GrpcSpecBinding = {
  protobufSpecs: [GREETER],
  linkedSpec: null,
  derivation: null,
  issueCount: 0,
  refreshDerivation: () => undefined,
  readAt: 0,
};

/** No spec is linked and this device keeps nothing of the request's server. */
const NO_DEFINITION: GrpcDefinitionState = {
  choice: 'reflection',
  derivation: null,
  kept: null,
  reflectedFiles: undefined,
  reflecting: false,
  failure: null,
  reflect: async () => ({ kept: null, failure: null }),
};

const SAY_HELLO = buildEmptyGrpcRequest({
  uid: 'grpc0001',
  path: 'requests/greeter-col00001/say-hello-grpc0001',
  name: 'Say hello',
});

const DRAFT = draftFromGrpcRequest(SAY_HELLO);

/** Open the list a test id names and hand back its entries. */
function entriesOf(testId: string): HTMLElement[] {
  const list = screen.getByTestId(testId);
  fireEvent.mouseDown(list.querySelector('.ant-select-selector') ?? list);
  return [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')];
}

const named = (entries: HTMLElement[], name: string): HTMLElement | undefined =>
  entries.find((entry) => entry.getAttribute('title') === name);

describe("a gRPC request's Import a .proto file…", () => {
  describe('in the method picker', () => {
    const row = (onImportProto?: () => void) => (
      <TargetRowWithItsList
        draft={DRAFT}
        setDraft={() => undefined}
        spec={NO_SPEC}
        definition={NO_DEFINITION}
        workspaceId="ws-shown"
        onImportProto={onImportProto}
        reflectWaitsFor={null}
      />
    );

    it('ends the list where the import is handed in, and a pick opens the file picker', () => {
      const onImportProto = vi.fn();
      render(row(onImportProto));

      const entry = named(entriesOf('grpc-method-select'), IMPORT);
      expect(entry).toBeDefined();
      if (entry) fireEvent.click(entry);
      expect(onImportProto).toHaveBeenCalledTimes(1);
    });

    it('is not in the list where no import is handed in', () => {
      render(row());

      const entries = entriesOf('grpc-method-select');
      expect(named(entries, GREETER.name)).toBeDefined();
      expect(named(entries, IMPORT)).toBeUndefined();
    });
  });

  describe('in the Spec tab', () => {
    const tab = (onImportProto?: () => void) => (
      <GrpcSpecTab
        state={NO_DEFINITION}
        spec={NO_SPEC}
        url=""
        blockedReason={null}
        onLinkSpec={() => undefined}
        onUnlinkSpec={() => undefined}
        onImportProto={onImportProto}
      />
    );

    it('stands under the box where the import is handed in, and a press opens the file picker', () => {
      const onImportProto = vi.fn();
      render(tab(onImportProto));

      const link = screen.getByTestId('grpc-spec-tab-import');
      expect(link.textContent).toBe(IMPORT);
      fireEvent.click(link);
      expect(onImportProto).toHaveBeenCalledTimes(1);
    });

    it('is not on the tab where no import is handed in, and the box still lists the spec', () => {
      render(tab());

      expect(screen.queryByTestId('grpc-spec-tab-import')).toBeNull();
      expect(named(entriesOf('grpc-spec-select'), GREETER.name)).toBeDefined();
    });
  });

  describe("handed on by the request's tab", () => {
    const editor = (mayImportSpec: boolean) => (
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <DocsNavProvider>
            <InAShownWorkspace>
              <GrpcRequestEditor
                entity={SAY_HELLO}
                workspaceId="ws-shown"
                mayImportSpec={mayImportSpec}
                mayGenerateCollection
                maySaveResponse
                maySendAtServer
              />
            </InAShownWorkspace>
          </DocsNavProvider>
        </AwarenessIdentityProvider>
      </App>
    );

    it('is in the method picker for who may make a spec', () => {
      render(editor(true));

      expect(named(entriesOf('grpc-method-select'), IMPORT)).toBeDefined();
    });

    it('is not in the method picker for who may not, and the workspace’s spec still is', () => {
      render(editor(false));

      const entries = entriesOf('grpc-method-select');
      expect(named(entries, GREETER.name)).toBeDefined();
      expect(named(entries, IMPORT)).toBeUndefined();
    });
  });
});
