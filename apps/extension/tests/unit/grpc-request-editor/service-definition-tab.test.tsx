// @vitest-environment jsdom
/**
 * A gRPC request's "Service definition" tab, the method list's ask of
 * the server, and the request's tab that hands both their facts. Pins:
 *   - the tab under "Server reflection": what it says before any ask,
 *     the ask and what it waits for (an address, a place), no ask where
 *     the send is not offered, the stamp and "Refresh" once the server
 *     answered, the address the answer came from once the request
 *     writes another, a failure in its own line with the earlier answer
 *     still counted, the names the server refused;
 *   - the tab under "Linked Protobuf spec": the spec by name with the
 *     way to the Spec tab, no ask, a pick of reflection clearing the
 *     link, and a pick of the spec source with none linked;
 *   - the method list: the ask's row while nothing is kept, greyed
 *     until it can go, absent where it is not offered; the server's
 *     methods and the footer's line once an answer is kept;
 *   - the request's tab: the new tab stands after Scripts, an ask rides
 *     the call's place and fills the list, and the call is handed the
 *     kept files.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The target's field reads the variable settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import type { ExecutedGrpcReflection, GrpcReflectedFile, GrpcRequest, Spec } from '@openheaders/core/types';
import { buildEmptyGrpcRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import { draftFromGrpcRequest } from '@openheaders/ui/workbench/components/grpc-request-editor/draft';
import GrpcRequestEditor from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcRequestEditor';
import GrpcServiceDefinitionTab from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcServiceDefinitionTab';
import GrpcTargetRow from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcTargetRow';
import {
  type GrpcDefinitionCacheEntry,
  writeGrpcDefinitionCache,
} from '@openheaders/ui/workbench/components/grpc-request-editor/grpc-definition-cache';
import {
  deriveGrpcMethods,
  deriveGrpcMethodsFrom,
} from '@openheaders/ui/workbench/components/grpc-request-editor/method-selector';
import type { GrpcDefinitionState } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcDefinition';
import type { GrpcInvokePlane } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcInvokePlane';
import type { GrpcSpecBinding } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcSpecBinding';
import { createImportedProtoSpecSeed } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { GREETER_DEFINITION, GREETER_FILE, GREETER_SERVICE } from '../../helpers/grpc-reflected-files';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    plane: unknown;
    /** What the editor last handed its plane of the request's definition. */
    handed: { definitionSource: string; reflectedFiles: unknown; asksFirst: boolean } | null;
    reflectGrpc: ReturnType<typeof vi.fn>;
    specs: unknown[];
    /** The requests reader's answer — ONE object for the tab's life: a
     *  fresh list a render would have the editor render without end. */
    requests: unknown;
  } => {
    const reflectGrpc = vi.fn();
    return {
      plane: null,
      handed: null,
      reflectGrpc,
      specs: [],
      requests: { collections: [], collectionTrees: [], folders: [], updateGrpcRequest: vi.fn(), reflectGrpc },
    };
  },
);

vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/useGrpcInvokePlane', () => ({
  useGrpcInvokePlane: (input: { definitionSource: string; reflectedFiles: unknown; askFirst: unknown }) => {
    h.handed = {
      definitionSource: input.definitionSource,
      reflectedFiles: input.reflectedFiles,
      asksFirst: input.askFirst !== null,
    };
    return h.plane;
  },
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({ useRequests: () => h.requests }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => h.specs }));

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unseatThePerson();
  h.plane = null;
  h.handed = null;
  h.specs = [];
});

const ADDRESS = 'grpc.openheaders.io:443';
const WHEN = '2026-12-29T17:52:10.000Z';
const KEPT: GrpcDefinitionCacheEntry = { fetchedAt: WHEN, url: ADDRESS, definition: GREETER_DEFINITION };
const REFLECTED = deriveGrpcMethodsFrom({ kind: 'descriptors', files: [GREETER_FILE] });

const SHELF: Spec = {
  ...createImportedProtoSpecSeed(
    'Shelf',
    'shelf.proto',
    'syntax = "proto3";\npackage shelf.v1;\nservice Shelf { rpc List(Page) returns (Page); }\nmessage Page {}\n',
  ),
  schemaVersion: 5,
  uid: 'spec0001',
  path: 'specs/shelf-spec0001',
};

const NO_SPEC: GrpcSpecBinding = {
  protobufSpecs: [SHELF],
  linkedSpec: null,
  derivation: null,
  issueCount: 0,
  refreshDerivation: () => undefined,
};
const SHELF_LINKED: GrpcSpecBinding = { ...NO_SPEC, linkedSpec: SHELF, derivation: deriveGrpcMethods(SHELF) };

/** The request's definition as the tab and the list are handed it. */
function definition(overrides: Partial<GrpcDefinitionState> = {}): GrpcDefinitionState {
  return {
    choice: 'reflection',
    derivation: null,
    kept: null,
    reflectedFiles: undefined,
    reflecting: false,
    failure: null,
    reflect: async () => ({ kept: null, failure: null }),
    ...overrides,
  };
}

const ANSWERED = definition({ derivation: REFLECTED, kept: KEPT, reflectedFiles: [GREETER_FILE] });
const BY_THE_SPEC = definition({ choice: 'spec', derivation: SHELF_LINKED.derivation });

/** Open the list a test id names and hand back its entries. */
function entriesOf(testId: string): HTMLElement[] {
  const list = screen.getByTestId(testId);
  fireEvent.mouseDown(list.querySelector('.ant-select-selector') ?? list);
  return [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')];
}

const named = (entries: HTMLElement[], name: string): HTMLElement | undefined =>
  entries.find((entry) => entry.textContent === name);

const REFLECT = 'Use server reflection';

describe("a gRPC request's Service definition tab under Server reflection", () => {
  interface Handed {
    state?: GrpcDefinitionState;
    url?: string;
    blockedReason?: string | null;
    offered?: boolean;
    mayImport?: boolean;
  }
  const onReflect = vi.fn();
  const onImportProto = vi.fn();

  const tab = ({
    state = definition(),
    url = ADDRESS,
    blockedReason = null,
    offered = true,
    mayImport = true,
  }: Handed) => (
    <GrpcServiceDefinitionTab
      state={state}
      spec={NO_SPEC}
      url={url}
      {...(offered ? { onReflect } : {})}
      blockedReason={blockedReason}
      onUnlinkSpec={() => undefined}
      {...(mayImport ? { onImportProto } : {})}
      onOpenSpecTab={() => undefined}
    />
  );

  const ask = (): HTMLButtonElement | null => screen.queryByTestId<HTMLButtonElement>('grpc-definition-reflect');

  it('says nothing is reflected yet, offers the ask and the import on one line, and counts nothing', () => {
    render(tab({}));

    expect(screen.getByTestId('grpc-definition-stamp').textContent).toMatch(/^Not reflected yet/);
    expect(ask()?.textContent).toBe(REFLECT);
    expect(ask()?.disabled).toBe(false);
    expect(ask()?.parentElement).toBe(screen.getByTestId('grpc-definition-import').parentElement);
    expect(ask()?.parentElement?.textContent).toBe(`${REFLECT}ORImport a .proto file…`);
    expect(screen.queryByTestId('grpc-definition-summary')).toBeNull();
    expect(screen.queryByTestId('grpc-definition-error')).toBeNull();

    fireEvent.click(ask() ?? document.body);
    expect(onReflect).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('grpc-definition-import'));
    expect(onImportProto).toHaveBeenCalledTimes(1);
  });

  it('greys the ask until an address is written, and says so', () => {
    render(tab({ url: '  ' }));

    expect(ask()?.disabled).toBe(true);
    expect(screen.getByText('Enter the server address first.')).toBeTruthy();
  });

  it('greys the ask where no place can open it, with the place’s own reason beside it', () => {
    render(tab({ blockedReason: 'Connect the desktop app to run this call.' }));

    expect(ask()?.disabled).toBe(true);
    expect(screen.getByTestId('grpc-definition-blocked').textContent).toBe('Connect the desktop app to run this call.');
  });

  it('has no ask where the send is not offered, and keeps the import', () => {
    render(tab({ offered: false }));

    expect(ask()).toBeNull();
    expect(screen.queryByText('Enter the server address first.')).toBeNull();
    expect(screen.getByTestId('grpc-definition-import')).toBeTruthy();
  });

  it('has no import where the person may not make a spec', () => {
    render(tab({ mayImport: false }));

    expect(screen.queryByTestId('grpc-definition-import')).toBeNull();
    expect(ask()).not.toBeNull();
  });

  it('says when the server answered, turns the ask into Refresh, and counts one service and four methods', () => {
    render(tab({ state: ANSWERED }));

    expect(screen.getByTestId('grpc-definition-stamp').textContent).toBe(
      `Reflected ${new Date(WHEN).toLocaleString()}`,
    );
    expect(ask()?.textContent).toBe('Refresh');
    expect(
      [...screen.getByTestId('grpc-definition-summary').querySelectorAll('.ant-tag')].map((tag) => tag.textContent),
    ).toEqual(['1 service', '4 methods']);
    expect(screen.queryByTestId('grpc-definition-problems')).toBeNull();
  });

  it('names the address the answer came from once the request writes another', () => {
    render(tab({ state: ANSWERED, url: 'grpc.staging.openheaders.io:443' }));

    expect(screen.getByTestId('grpc-definition-stamp').textContent).toBe(
      `Reflected ${new Date(WHEN).toLocaleString()} from ${ADDRESS}`,
    );
  });

  it('says a failed refresh in its own line and still counts the earlier answer', () => {
    render(tab({ state: { ...ANSWERED, failure: { kind: 'unavailable' } } }));

    expect(screen.getByTestId('grpc-definition-error').textContent).toBe(
      'Reflection failed: The server does not offer reflection.',
    );
    expect(screen.getByTestId('grpc-definition-summary')).toBeTruthy();
    expect(ask()?.textContent).toBe('Refresh');
  });

  it('spins the ask while it is out', () => {
    render(tab({ state: definition({ reflecting: true }) }));

    expect(ask()?.className).toContain('ant-btn-loading');
  });

  it('lists the names the server refused under the counts, in the server’s own words', () => {
    const kept: GrpcDefinitionCacheEntry = {
      ...KEPT,
      definition: {
        ...GREETER_DEFINITION,
        refused: [{ name: 'admin.v1.Admin', code: 7, message: 'permission denied' }],
      },
    };
    render(tab({ state: { ...ANSWERED, kept } }));

    expect(screen.getByTestId('grpc-definition-problems').textContent).toBe(
      'admin.v1.Admin: permission denied (status 7)',
    );
  });
});

describe("a gRPC request's Service definition tab under Linked Protobuf spec", () => {
  const onUnlinkSpec = vi.fn();
  const onOpenSpecTab = vi.fn();

  const tab = (state: GrpcDefinitionState, spec: GrpcSpecBinding) => (
    <GrpcServiceDefinitionTab
      state={state}
      spec={spec}
      url={ADDRESS}
      onReflect={() => undefined}
      blockedReason={null}
      onUnlinkSpec={onUnlinkSpec}
      onImportProto={() => undefined}
      onOpenSpecTab={onOpenSpecTab}
    />
  );

  const pick = (source: string): void => {
    const entry = named(entriesOf('grpc-definition-source'), source);
    if (entry === undefined) throw new Error(`no source named ${source}`);
    fireEvent.click(entry);
  };

  it('names the linked spec with the way to the Spec tab, counts its methods, and has no ask', () => {
    render(tab(BY_THE_SPEC, SHELF_LINKED));

    expect(screen.getByTestId('grpc-definition-spec-name').textContent).toBe('Shelf');
    expect(screen.queryByTestId('grpc-definition-reflect')).toBeNull();
    expect(screen.queryByTestId('grpc-definition-stamp')).toBeNull();
    expect(
      [...screen.getByTestId('grpc-definition-summary').querySelectorAll('.ant-tag')].map((tag) => tag.textContent),
    ).toEqual(['1 service', '1 method']);

    fireEvent.click(screen.getByTestId('grpc-definition-spec-link'));
    expect(onOpenSpecTab).toHaveBeenCalledTimes(1);
  });

  it('clears the link on a pick of Server reflection', () => {
    render(tab(BY_THE_SPEC, SHELF_LINKED));

    pick('Server reflection');

    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
  });

  it('says a linked spec that is gone, with the way to the Spec tab', () => {
    render(tab(definition({ choice: 'spec' }), NO_SPEC));

    expect(screen.getByTestId('grpc-definition-spec-missing').textContent).toBe(
      'The linked spec no longer exists in this workspace.',
    );
    expect(screen.getByTestId('grpc-definition-spec-link')).toBeTruthy();
    expect(screen.queryByTestId('grpc-definition-summary')).toBeNull();
  });

  it('on a pick of the spec source with none linked, points at the Spec tab and counts nothing of the server’s', () => {
    render(tab(ANSWERED, NO_SPEC));
    expect(screen.getByTestId('grpc-definition-summary')).toBeTruthy();

    pick('Linked Protobuf spec');

    expect(screen.getByText('No Protobuf spec is linked.')).toBeTruthy();
    expect(screen.getByTestId('grpc-definition-spec-link').textContent).toBe('Link one in the Spec tab');
    expect(screen.queryByTestId('grpc-definition-reflect')).toBeNull();
    expect(screen.queryByTestId('grpc-definition-summary')).toBeNull();
    // Nothing was linked, so nothing is cleared.
    expect(onUnlinkSpec).not.toHaveBeenCalled();
  });

  it('where the workspace holds no Protobuf spec at all, says so in place of the pointer', () => {
    render(tab(definition(), { ...NO_SPEC, protobufSpecs: [] }));

    pick('Linked Protobuf spec');

    expect(screen.getByTestId('grpc-definition-spec-empty')).toBeTruthy();
    expect(screen.queryByText('No Protobuf spec is linked.')).toBeNull();
  });
});

describe("a gRPC request's method list and the ask of its server", () => {
  const SAY_HELLO = buildEmptyGrpcRequest({
    uid: 'grpc3001',
    path: 'requests/greeter-col00001/say-hello-grpc3001',
    name: 'Say hello',
  });
  const DRAFT = { ...draftFromGrpcRequest(SAY_HELLO), url: ADDRESS };
  const onReflect = vi.fn();

  interface Handed {
    state?: GrpcDefinitionState;
    spec?: GrpcSpecBinding;
    offered?: boolean;
    ready?: boolean;
    method?: { service: string; rpc: string };
  }

  const row = ({ state = definition(), spec = NO_SPEC, offered = true, ready = true, method }: Handed) => (
    <GrpcTargetRow
      draft={{ ...DRAFT, method }}
      setDraft={() => undefined}
      spec={spec}
      definition={state}
      workspaceId="ws-shown"
      {...(offered ? { onReflect } : {})}
      reflectReady={ready}
    />
  );

  it('holds the ask’s row while nothing is kept, and a pick of it asks', () => {
    render(row({}));

    const entry = named(entriesOf('grpc-method-select'), REFLECT);
    expect(entry).toBeDefined();
    expect(entry?.className).not.toContain('ant-select-item-option-disabled');
    if (entry) fireEvent.click(entry);
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('greys the row until the ask can go', () => {
    render(row({ ready: false }));

    const entry = named(entriesOf('grpc-method-select'), REFLECT);
    expect(entry?.className).toContain('ant-select-item-option-disabled');
    if (entry) fireEvent.click(entry);
    expect(onReflect).not.toHaveBeenCalled();
  });

  it('has no such row where the send is not offered, or where a spec is linked', () => {
    render(row({ offered: false }));
    expect(named(entriesOf('grpc-method-select'), REFLECT)).toBeUndefined();
    cleanup();

    render(row({ state: BY_THE_SPEC, spec: SHELF_LINKED }));
    expect(named(entriesOf('grpc-method-select'), REFLECT)).toBeUndefined();
    expect(screen.getByTestId('grpc-method-source').textContent).toBe('Using Shelf');
  });

  it('lists the server’s methods once an answer is kept, and its footer says where they came from and asks again', () => {
    render(row({ state: ANSWERED }));

    const entries = entriesOf('grpc-method-select');
    expect(named(entries, REFLECT)).toBeUndefined();
    expect(entries.map((entry) => entry.getAttribute('title'))).toEqual(
      expect.arrayContaining(['SayHello', 'SayHelloAgain', 'SayGoodbye', 'WatchHellos']),
    );
    expect(screen.getByTestId('grpc-method-source').textContent).toBe(`From ${ADDRESS} by server reflection`);

    fireEvent.click(screen.getByTestId('grpc-method-reflect-again'));
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('keeps a method the server’s definition does not declare, under its own heading', () => {
    render(row({ state: ANSWERED, method: { service: GREETER_SERVICE, rpc: 'Vanished' } }));

    entriesOf('grpc-method-select');

    expect([...document.querySelectorAll('.ant-select-item-group')].map((group) => group.textContent)).toContain(
      'Not in the server’s definition',
    );
    expect(document.querySelector('.ant-select-item-option[title="Vanished"]')?.textContent).toBe(
      'Vanished (unresolved)',
    );
  });
});

describe("a gRPC request's tab and its Service definition", () => {
  const A_REQUEST: GrpcRequest = {
    ...buildEmptyGrpcRequest({
      uid: 'grpc4001',
      path: 'requests/greeter-col00001/say-hello-grpc4001',
      name: 'Say hello',
    }),
    url: ADDRESS,
  };

  const answered: ExecutedGrpcReflection = { definition: GREETER_DEFINITION, failure: null, durationMs: 25 };

  /** A plane that sends nothing: the place it names is the reader's answer over the surface. */
  function planeAt(place: GrpcInvokePlane['executionPlace']): GrpcInvokePlane {
    return {
      invoking: false,
      response: null,
      responseShape: 'unary',
      streamSession: null,
      live: null,
      invokeDisabledReason: null,
      executionPlace: place,
      handleInvoke: async () => undefined,
      handleCancelInvoke: () => undefined,
      handleClearResponse: () => undefined,
      handleSaveResponse: async () => undefined,
      canSaveResponse: false,
      clientStreamShape: false,
      clientStreamActive: false,
      handleSendStreamMessage: async () => undefined,
      handleEndStreaming: () => undefined,
      sending: false,
      sendFailures: 0,
    };
  }

  const editor = (entity: GrpcRequest, maySendAtServer = true) => (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <GrpcRequestEditor
              entity={entity}
              workspaceId="ws-shown"
              mayImportSpec
              maySaveResponse
              maySendAtServer={maySendAtServer}
            />
          </InAShownWorkspace>
        </DocsNavProvider>
      </AwarenessIdentityProvider>
    </App>
  );

  const openTheTab = (): void => {
    fireEvent.click(screen.getByRole('tab', { name: 'Service definition' }));
  };

  it('stands after Scripts and before Settings, and the Spec tab stays last', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    render(editor(A_REQUEST));

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Docs',
      'Message',
      'Metadata',
      'Authorization',
      'Scripts',
      'Service definition',
      'Settings',
      'Spec',
    ]);
  });

  it('asks through the call’s place, then fills the list and hands the call the kept files', async () => {
    const place = placeOver(aBrowserWithAServer(true), { kind: 'grpc' });
    h.plane = planeAt(place);
    h.reflectGrpc.mockResolvedValue(answered);
    render(editor(A_REQUEST));
    // No method is named yet: a press has nothing to ask the server for.
    expect(h.handed).toEqual({ definitionSource: 'none', reflectedFiles: undefined, asksFirst: false });
    openTheTab();

    await act(async () => {
      fireEvent.click(screen.getByTestId('grpc-definition-reflect'));
    });

    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);
    expect(h.reflectGrpc.mock.calls[0][0]).toMatchObject({ draft: { uid: 'grpc4001', url: ADDRESS } });
    expect(h.reflectGrpc.mock.calls[0][0].executionPlace).toEqual(place.target);
    expect(place.target).not.toBeNull();
    await waitFor(() => expect(screen.getByTestId('grpc-definition-reflect').textContent).toBe('Refresh'));
    expect(h.handed).toEqual({
      definitionSource: 'reflection',
      reflectedFiles: [GREETER_FILE] satisfies GrpcReflectedFile[],
      asksFirst: false,
    });
    expect(entriesOf('grpc-method-select').map((entry) => entry.getAttribute('title'))).toEqual(
      expect.arrayContaining(['SayHello', 'WatchHellos']),
    );
  });

  it('marks the tab and says why in it when the server gives no definition', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.reflectGrpc.mockResolvedValue({ definition: null, failure: { kind: 'unavailable' }, durationMs: 2 });
    render(editor({ ...A_REQUEST, uid: 'grpc4002' }));
    openTheTab();

    await act(async () => {
      fireEvent.click(screen.getByTestId('grpc-definition-reflect'));
    });

    expect(screen.getByTestId('grpc-definition-error').textContent).toBe(
      'Reflection failed: The server does not offer reflection.',
    );
    const label = screen.getByRole('tab', { name: /Service definition/ });
    expect(label.querySelector('[data-testid="oh-section-unresolved"]')).not.toBeNull();
    expect(h.handed).toEqual({ definitionSource: 'none', reflectedFiles: undefined, asksFirst: false });
  });

  it('has a press ask the server first where the request names a method this device holds no definition for', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    const method = { service: GREETER_SERVICE, rpc: 'SayHello' };
    render(editor({ ...A_REQUEST, uid: 'grpc4005', method }));

    expect(h.handed).toEqual({ definitionSource: 'none', reflectedFiles: undefined, asksFirst: true });
  });

  it('has a press ask again where the kept answer does not declare the named method, and only call where it does', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    await writeGrpcDefinitionCache('ws-shown', 'grpc4006', KEPT);
    await writeGrpcDefinitionCache('ws-shown', 'grpc4007', KEPT);

    render(editor({ ...A_REQUEST, uid: 'grpc4006', method: { service: GREETER_SERVICE, rpc: 'Vanished' } }));
    await waitFor(() => expect(h.handed?.definitionSource).toBe('reflection'));
    expect(h.handed?.asksFirst).toBe(true);
    cleanup();

    render(editor({ ...A_REQUEST, uid: 'grpc4007', method: { service: GREETER_SERVICE, rpc: 'SayHello' } }));
    await waitFor(() => expect(h.handed?.definitionSource).toBe('reflection'));
    expect(h.handed?.asksFirst).toBe(false);
  });

  it('has no ask, in the tab or in the list, for a person the server would refuse a send', () => {
    h.plane = planeAt(placeOver(aServedTab(false), { kind: 'grpc' }));
    render(editor({ ...A_REQUEST, uid: 'grpc4003' }, false));
    openTheTab();

    expect(screen.queryByTestId('grpc-definition-reflect')).toBeNull();
    expect(named(entriesOf('grpc-method-select'), REFLECT)).toBeUndefined();
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });

  it('hands the call nothing of the server’s where the request links a spec', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.specs = [SHELF];
    render(editor({ ...A_REQUEST, uid: 'grpc4004', specLink: { specUid: SHELF.uid } }));

    expect(h.handed).toEqual({ definitionSource: 'spec', reflectedFiles: undefined, asksFirst: false });
  });

  it('has a press only call where a spec is linked, though the spec does not declare the named method', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.specs = [SHELF];
    const method = { service: GREETER_SERVICE, rpc: 'SayHello' };
    render(editor({ ...A_REQUEST, uid: 'grpc4008', specLink: { specUid: SHELF.uid }, method }));

    expect(h.handed).toEqual({ definitionSource: 'spec', reflectedFiles: undefined, asksFirst: false });
  });
});
