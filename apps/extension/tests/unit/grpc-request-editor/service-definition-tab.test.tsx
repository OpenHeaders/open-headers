// @vitest-environment jsdom
/**
 * A gRPC request's "Service definition" tab, the method list's last
 * lines about its server, and the request's tab that hands both their
 * facts. Pins:
 *   - the tab and its server's own answer: before any ask the spec box,
 *     the import under it and the turn to the server under the rule;
 *     what the ask waits for (an address, a place), no ask where the
 *     send is not offered; once the server answered, that reflection is
 *     in use with the way to ask again, whose hint says when it
 *     answered and from which address; why an ask gave nothing, and the
 *     names the server kept back, as the card on top with its way to
 *     try again;
 *   - the tab and a linked spec: the spec named in the box with its
 *     two presses (its own tab, a fresh read), a pick that links, the
 *     turn to the server that lets the spec go, an import no file
 *     answers and a spec that is gone as the card, and a workspace with
 *     no spec saying so in the open box;
 *   - the Spec tab: the same column under its own ids — the box, the
 *     import, the server's line past the rule — and, under a rule of
 *     their own, the linked spec's counts;
 *   - the method list: no row that asks; while its definition gives no
 *     method, the ways to one (the specs by name, a linked spec's fault
 *     as a band, the turn to the server), and none of them once it gives
 *     methods; its last lines say an ask is
 *     out, why one gave nothing with the way to ask again, what an ask
 *     waits for, and where the methods came from once an answer is
 *     kept, with Generate Collection at that line's end where a way is
 *     handed in; nothing of the server where the send is not offered or
 *     a spec is linked;
 *   - the request's tab: the new tab stands after Scripts, an ask rides
 *     the call's place and fills the list, the call is handed the kept
 *     files; the list, once open, asks by itself and fills in place,
 *     not again after an ask that gave nothing; a press of Invoke on a
 *     request that names no method opens the list and closes its own
 *     hint; the list's reflection line opens the tab; Generate
 *     Collection, for a person who may make a collection, makes one of
 *     the server's methods and opens the first — from the list, which
 *     it closes.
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
import GrpcSpecTab from '@openheaders/ui/workbench/components/grpc-request-editor/GrpcSpecTab';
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
import { subscribeSpecOpen } from '@openheaders/ui/workbench/data/spec-open';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { TargetRowWithItsList } from '../../helpers/grpc-method-list';
import { GREETER_DEFINITION, GREETER_FILE, GREETER_SERVICE } from '../../helpers/grpc-reflected-files';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';
import { aBrowserWithAServer, aServedTab, placeOver } from '../../helpers/send-places';

const h = vi.hoisted(
  (): {
    plane: unknown;
    /** What the editor last handed its plane of the request's definition and of a press. */
    handed: { reflectedFiles: unknown; asksFirst: boolean; picksFirst: boolean } | null;
    /** The pick a press makes in place of a call, as the editor last handed it. */
    pickMethodFirst: (() => void) | null;
    reflectGrpc: ReturnType<typeof vi.fn>;
    createCollection: ReturnType<typeof vi.fn>;
    createGrpcRequest: ReturnType<typeof vi.fn>;
    setCollectionVariables: ReturnType<typeof vi.fn>;
    specs: unknown[];
    /** The requests reader's answer — ONE object for the tab's life: a
     *  fresh list a render would have the editor render without end. */
    requests: unknown;
  } => {
    const reflectGrpc = vi.fn();
    const createCollection = vi.fn();
    const createGrpcRequest = vi.fn();
    const setCollectionVariables = vi.fn();
    return {
      plane: null,
      handed: null,
      pickMethodFirst: null,
      reflectGrpc,
      createCollection,
      createGrpcRequest,
      setCollectionVariables,
      specs: [],
      requests: {
        collections: [],
        collectionTrees: [],
        folders: [],
        updateGrpcRequest: vi.fn(),
        reflectGrpc,
        createCollection,
        createFolder: vi.fn(),
        createGrpcRequest,
        setCollectionVariables,
      },
    };
  },
);

vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/useGrpcInvokePlane', () => ({
  useGrpcInvokePlane: (input: { reflectedFiles: unknown; askFirst: unknown; pickMethodFirst: (() => void) | null }) => {
    h.handed = {
      reflectedFiles: input.reflectedFiles,
      asksFirst: input.askFirst !== null,
      picksFirst: input.pickMethodFirst !== null,
    };
    h.pickMethodFirst = input.pickMethodFirst;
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
  h.pickMethodFirst = null;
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
  readAt: 0,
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

const REFLECT = 'Use server reflection';

/** The entry of an open list that a name's title marks. */
const titled = (entries: HTMLElement[], name: string): HTMLElement | undefined =>
  entries.find((entry) => entry.getAttribute('title') === name);

const card = (part: '' | '-sentence' | '-details' | '-retry'): HTMLElement | null =>
  screen.queryByTestId(`grpc-definition-tab-fault${part}`);

describe("a gRPC request's Spec tab", () => {
  const onReflect = vi.fn();
  const onImportProto = vi.fn();

  const tab = (state: GrpcDefinitionState, spec: GrpcSpecBinding) => (
    <GrpcSpecTab
      state={state}
      spec={spec}
      url={ADDRESS}
      onReflect={onReflect}
      blockedReason={null}
      onLinkSpec={() => undefined}
      onUnlinkSpec={() => undefined}
      onImportProto={onImportProto}
    />
  );

  beforeEach(() => {
    onReflect.mockReset();
    onImportProto.mockReset();
  });

  it('stands on the Service definition tab’s column: the box, the import, and the turn to the server past the rule', () => {
    render(tab(definition(), NO_SPEC));

    expect(screen.getByTestId('grpc-spec-select-box')).toBeTruthy();
    expect(screen.getByTestId('grpc-spec-tab-import').textContent).toBe('Import a .proto file…');
    expect(screen.getByTestId('grpc-spec-tab-second').textContent).toBe(REFLECT);
    fireEvent.click(screen.getByTestId('grpc-spec-reflect'));
    expect(onReflect).toHaveBeenCalledTimes(1);

    // Nothing is read from a spec: no rule, no counts.
    expect(screen.queryByTestId('grpc-spec-tab-from-spec')).toBeNull();
    expect(screen.queryByTestId('grpc-spec-summary')).toBeNull();
  });

  it('says reflection is in use once the server answered', () => {
    render(tab(ANSWERED, NO_SPEC));

    expect(screen.getByTestId('grpc-spec-in-use').textContent).toBe('Using server reflection');
    expect(screen.queryByTestId('grpc-spec-reflect')).toBeNull();
  });

  it('says the linked spec’s counts under a rule of their own', () => {
    render(tab(BY_THE_SPEC, SHELF_LINKED));

    expect(screen.getByTestId('grpc-spec-select-box').textContent).toContain('Shelf');
    expect(screen.getByTestId('grpc-spec-tab-from-spec').textContent).toBe('FROM THE SPEC');
    expect(screen.getByTestId('grpc-spec-summary').textContent).toBe('1 services · 1 methods');
  });
});

describe("a gRPC request's Service definition tab and its server's own answer", () => {
  interface Handed {
    state?: GrpcDefinitionState;
    url?: string;
    blockedReason?: string | null;
    offered?: boolean;
    mayImport?: boolean;
  }
  const onReflect = vi.fn();
  const onImportProto = vi.fn();
  const onUnlinkSpec = vi.fn();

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
      onLinkSpec={() => undefined}
      onUnlinkSpec={onUnlinkSpec}
      {...(mayImport ? { onImportProto } : {})}
    />
  );

  const ask = (): HTMLButtonElement | null => screen.queryByTestId<HTMLButtonElement>('grpc-definition-reflect');
  const again = (): HTMLButtonElement | null =>
    screen.queryByTestId<HTMLButtonElement>('grpc-definition-reflect-again');

  it('before any answer stands the box, the import under it and the turn to the server under the rule, with no card', () => {
    render(tab({}));

    expect(card('')).toBeNull();
    expect(screen.getByTestId('grpc-definition-spec-box')).toBeTruthy();
    expect(screen.getByTestId('grpc-definition-tab-import').textContent).toBe('Import a .proto file…');
    expect(screen.getByTestId('grpc-definition-tab-second').textContent).toBe(REFLECT);
    expect(ask()?.disabled).toBe(false);
    expect(screen.queryByTestId('grpc-definition-in-use')).toBeNull();

    fireEvent.click(ask() ?? document.body);
    expect(onReflect).toHaveBeenCalledTimes(1);
    // Nothing is linked, so nothing is let go.
    expect(onUnlinkSpec).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('grpc-definition-tab-import'));
    expect(onImportProto).toHaveBeenCalledTimes(1);
  });

  it('greys the ask until an address is written, and says so', () => {
    render(tab({ url: '  ' }));

    expect(ask()?.disabled).toBe(true);
    expect(screen.getByTestId('grpc-definition-blocked').textContent).toBe('Enter the server address first.');
  });

  it('greys the ask where no place can open it, with the place’s own reason beside it', () => {
    render(tab({ blockedReason: 'Connect the desktop app to run this call.' }));

    expect(ask()?.disabled).toBe(true);
    expect(screen.getByTestId('grpc-definition-blocked').textContent).toBe('Connect the desktop app to run this call.');
  });

  it('has no ask and no rule where the send is not offered, and keeps the import', () => {
    render(tab({ offered: false }));

    expect(ask()).toBeNull();
    expect(screen.queryByTestId('grpc-definition-tab-second')).toBeNull();
    expect(screen.queryByTestId('grpc-definition-blocked')).toBeNull();
    expect(screen.getByTestId('grpc-definition-tab-import')).toBeTruthy();
  });

  it('has no import where the person may not make a spec', () => {
    render(tab({ mayImport: false }));

    expect(screen.queryByTestId('grpc-definition-tab-import')).toBeNull();
    expect(ask()).not.toBeNull();
  });

  it('says reflection is in use once the server answered, with the way to ask again and no card', () => {
    render(tab({ state: ANSWERED }));

    expect(screen.getByTestId('grpc-definition-in-use').textContent).toBe('Using server reflection');
    expect(ask()).toBeNull();
    expect(card('')).toBeNull();

    fireEvent.click(again() ?? document.body);
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('says when the server answered in the hint of the way to ask again', async () => {
    render(tab({ state: ANSWERED }));

    fireEvent.mouseEnter(again() ?? document.body);

    await waitFor(() =>
      expect(screen.getByTestId('grpc-definition-stamp').textContent).toBe(
        `Reflected ${new Date(WHEN).toLocaleString()}Ask the server again`,
      ),
    );
  });

  it('names in that hint the address the answer came from once the request writes another', async () => {
    render(tab({ state: ANSWERED, url: 'grpc.staging.openheaders.io:443' }));

    fireEvent.mouseEnter(again() ?? document.body);

    await waitFor(() =>
      expect(screen.getByTestId('grpc-definition-stamp').textContent).toBe(
        `Reflected ${new Date(WHEN).toLocaleString()} from ${ADDRESS}Ask the server again`,
      ),
    );
  });

  it('says why an ask gave nothing as the card on top, keeps the earlier answer in use, and asks again on Try again', () => {
    render(tab({ state: { ...ANSWERED, failure: { kind: 'unavailable' } } }));

    expect(card('-sentence')?.textContent).toBe('The server didn’t answer with its definition.');
    expect(card('-details')?.textContent).toBe('The server does not offer reflection.');
    expect(screen.getByTestId('grpc-definition-in-use')).toBeTruthy();

    fireEvent.click(card('-retry') ?? document.body);
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('has no Try again on that card where the ask cannot go', () => {
    render(tab({ state: definition({ failure: { kind: 'unavailable' } }), blockedReason: 'No place can open it.' }));

    expect(card('-sentence')).not.toBeNull();
    expect(card('-retry')).toBeNull();
  });

  it('spins the ask while it is out', () => {
    render(tab({ state: definition({ reflecting: true }) }));

    expect(ask()?.className).toContain('ant-btn-loading');
  });

  it('says the names the server kept back as the card, in the server’s own words', () => {
    const kept: GrpcDefinitionCacheEntry = {
      ...KEPT,
      definition: {
        ...GREETER_DEFINITION,
        refused: [{ name: 'admin.v1.Admin', code: 7, message: 'permission denied' }],
      },
    };
    render(tab({ state: { ...ANSWERED, kept } }));

    expect(card('-sentence')?.textContent).toBe('The server kept some of its names back.');
    expect(card('-details')?.textContent).toBe('admin.v1.Admin: permission denied (status 7)');
  });
});

describe("a gRPC request's Service definition tab and a linked spec", () => {
  const onUnlinkSpec = vi.fn();
  const onLinkSpec = vi.fn();
  const onReflect = vi.fn();

  const tab = (state: GrpcDefinitionState, spec: GrpcSpecBinding) => (
    <GrpcServiceDefinitionTab
      state={state}
      spec={spec}
      url={ADDRESS}
      onReflect={onReflect}
      blockedReason={null}
      onLinkSpec={onLinkSpec}
      onUnlinkSpec={onUnlinkSpec}
      onImportProto={() => undefined}
    />
  );

  /** A spec whose one import no file of its own answers. */
  const LEDGER: Spec = {
    ...createImportedProtoSpecSeed(
      'Ledger',
      'ledger.proto',
      'syntax = "proto3";\npackage ledger.v1;\nimport "shared/money.proto";\nmessage Entry { string id = 1; }\n',
    ),
    schemaVersion: 5,
    uid: 'spec0002',
    path: 'specs/ledger-spec0002',
  };

  it('names the linked spec in the box with its two presses, and offers the turn to the server under the rule', () => {
    render(tab(BY_THE_SPEC, SHELF_LINKED));

    expect(screen.getByTestId('grpc-definition-spec-box').textContent).toContain('Shelf');
    expect(screen.getByTestId('grpc-definition-spec-open')).toBeTruthy();
    expect(screen.getByTestId('grpc-definition-spec-refresh')).toBeTruthy();
    expect(screen.getByTestId('grpc-definition-tab-second').textContent).toBe(REFLECT);
    expect(screen.queryByTestId('grpc-definition-in-use')).toBeNull();
    expect(card('')).toBeNull();
  });

  it('has neither press beside an empty box', () => {
    render(tab(definition(), NO_SPEC));

    expect(screen.queryByTestId('grpc-definition-spec-open')).toBeNull();
    expect(screen.queryByTestId('grpc-definition-spec-refresh')).toBeNull();
  });

  it('links the spec picked in the box, each row saying what the spec is', () => {
    render(tab(definition(), NO_SPEC));

    const entry = titled(entriesOf('grpc-definition-spec'), 'Shelf');
    expect(entry?.textContent).toBe('ShelfProtobuf 3');
    fireEvent.click(entry ?? document.body);

    expect(onLinkSpec).toHaveBeenCalledWith(SHELF.uid);
  });

  it('lets the linked spec go, then asks the server, on the turn to reflection', () => {
    render(tab(BY_THE_SPEC, SHELF_LINKED));

    fireEvent.click(screen.getByTestId('grpc-definition-reflect'));

    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('reads the spec again on Refresh, and asks for the spec’s own tab on Open specification', () => {
    const refreshDerivation = vi.fn();
    const opened = vi.fn();
    const unsubscribe = subscribeSpecOpen(opened);
    render(tab(BY_THE_SPEC, { ...SHELF_LINKED, refreshDerivation }));

    fireEvent.click(screen.getByTestId('grpc-definition-spec-refresh'));
    expect(refreshDerivation).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('grpc-definition-spec-open'));
    expect(opened).toHaveBeenCalledWith(SHELF.uid, 'Shelf');
    unsubscribe();
  });

  it('says an import no file answers as the card on top, and reads the spec again on Try again', () => {
    const refreshDerivation = vi.fn();
    const derivation = deriveGrpcMethods(LEDGER);
    render(
      tab(definition({ choice: 'spec', derivation }), {
        ...NO_SPEC,
        protobufSpecs: [SHELF, LEDGER],
        linkedSpec: LEDGER,
        derivation,
        refreshDerivation,
      }),
    );

    expect(card('-sentence')?.textContent).toBe('Some of the import directives couldn’t be resolved.');
    expect(card('-details')?.textContent).toBe('unresolved import: shared/money.proto');

    fireEvent.click(card('-retry') ?? document.body);
    expect(refreshDerivation).toHaveBeenCalledTimes(1);
  });

  it('says a linked spec that is gone as the card, with nothing to try', () => {
    render(tab(definition({ choice: 'spec' }), NO_SPEC));

    expect(card('-sentence')?.textContent).toBe('The linked spec no longer exists in this workspace.');
    expect(card('-details')).toBeNull();
    expect(card('-retry')).toBeNull();
  });

  it('where the workspace holds no Protobuf spec at all, says so in the open box with the way to Specs', () => {
    render(tab(definition(), { ...NO_SPEC, protobufSpecs: [] }));

    expect(entriesOf('grpc-definition-spec')).toEqual([]);
    expect(screen.getByTestId('grpc-definition-spec-empty')).toBeTruthy();
  });
});

describe("a gRPC request's method list and what it says of its server", () => {
  const SAY_HELLO = buildEmptyGrpcRequest({
    uid: 'grpc3001',
    path: 'requests/greeter-col00001/say-hello-grpc3001',
    name: 'Say hello',
  });
  const DRAFT = { ...draftFromGrpcRequest(SAY_HELLO), url: ADDRESS };
  const onReflect = vi.fn();
  const onGenerateCollection = vi.fn();

  interface Handed {
    state?: GrpcDefinitionState;
    spec?: GrpcSpecBinding;
    offered?: boolean;
    waitsFor?: string | null;
    url?: string;
    method?: { service: string; rpc: string };
    generates?: boolean;
  }

  const row = ({
    state = definition(),
    spec = NO_SPEC,
    offered = true,
    waitsFor = null,
    url = ADDRESS,
    method,
    generates = false,
  }: Handed) => (
    <TargetRowWithItsList
      draft={{ ...DRAFT, url, method }}
      setDraft={() => undefined}
      spec={spec}
      definition={state}
      workspaceId="ws-shown"
      {...(offered ? { onReflect } : {})}
      reflectWaitsFor={waitsFor}
      {...(generates ? { onGenerateCollection } : {})}
    />
  );

  const line = (testId: string): string | null => screen.queryByTestId(testId)?.textContent ?? null;

  it('holds no row that asks: before any answer its entries are the specs to link', () => {
    render(row({}));

    const entries = entriesOf('grpc-method-select');
    expect(entries.map((entry) => entry.getAttribute('title'))).toEqual(['Shelf']);
    expect(entries[0].textContent).toBe('ShelfProtobuf 3');
    expect(document.querySelector('.ant-select-item-group')?.textContent).toBe(
      'Use a Protobuf spec to load the services and methods.',
    );
    expect(line('grpc-method-source')).toBeNull();
    expect(line('grpc-method-reflecting')).toBeNull();
  });

  it('says an ask is out while the server is asked', () => {
    render(row({ state: definition({ reflecting: true }) }));

    entriesOf('grpc-method-select');

    expect(line('grpc-method-reflecting')).toBe('Asking the server for its methods…');
    expect(line('grpc-method-reflect-failed')).toBeNull();
  });

  it('opens on that line alone where it has no entry yet', () => {
    render(row({ state: definition({ reflecting: true }), spec: { ...NO_SPEC, protobufSpecs: [] } }));

    expect(entriesOf('grpc-method-select')).toEqual([]);
    expect(line('grpc-method-reflecting')).toBe('Asking the server for its methods…');
    expect(document.querySelector('.ant-empty')).toBeNull();
  });

  it('says why the server gave nothing in a line of its own, and asks again on a press', () => {
    render(row({ state: definition({ failure: { kind: 'unavailable' } }) }));

    entriesOf('grpc-method-select');

    expect(line('grpc-method-reflect-failed')).toBe(
      'Reflection failed: The server does not offer reflection.Try again',
    );
    fireEvent.click(screen.getByTestId('grpc-method-reflect-retry'));
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('says what an ask waits for where it cannot go', () => {
    render(row({ waitsFor: 'Enter the server address first.' }));

    entriesOf('grpc-method-select');

    expect(line('grpc-method-reflect-waits')).toBe('Enter the server address first.');
  });

  it('says nothing of the server where the send is not offered, or where a spec is linked', () => {
    render(row({ offered: false, waitsFor: 'Enter the server address first.' }));
    entriesOf('grpc-method-select');
    expect(line('grpc-method-reflect-waits')).toBeNull();
    cleanup();

    render(row({ state: { ...BY_THE_SPEC, reflecting: true }, spec: SHELF_LINKED }));
    entriesOf('grpc-method-select');
    expect(line('grpc-method-reflecting')).toBeNull();
    expect(line('grpc-method-source')).toBe('Using Shelf');
  });

  it('names the linked spec in its last line, the name a way to the Service definition tab where one is handed in', () => {
    const onOpenDefinition = vi.fn();
    render(
      <TargetRowWithItsList
        draft={DRAFT}
        setDraft={() => undefined}
        spec={SHELF_LINKED}
        definition={BY_THE_SPEC}
        workspaceId="ws-shown"
        reflectWaitsFor={null}
        onOpenDefinition={onOpenDefinition}
      />,
    );
    entriesOf('grpc-method-select');

    expect(line('grpc-method-source')).toBe('Using Shelf');
    const name = screen.getByTestId('grpc-method-source').querySelector<HTMLElement>('button.grpc-method-source-link');
    expect(name?.textContent).toBe('Shelf');
    fireEvent.click(name ?? document.body);
    expect(onOpenDefinition).toHaveBeenCalledTimes(1);
    cleanup();

    render(row({ state: BY_THE_SPEC, spec: SHELF_LINKED }));
    entriesOf('grpc-method-select');
    expect(line('grpc-method-source')).toBe('Using Shelf');
    expect(screen.getByTestId('grpc-method-source').querySelector('button.grpc-method-source-link')).toBeNull();
  });

  it('lists the server’s methods once an answer is kept, and its last line says reflection is in use and asks again', () => {
    render(row({ state: ANSWERED }));

    const entries = entriesOf('grpc-method-select');
    expect(entries.map((entry) => entry.getAttribute('title'))).toEqual(
      expect.arrayContaining(['SayHello', 'SayHelloAgain', 'SayGoodbye', 'WatchHellos']),
    );
    expect(line('grpc-method-source')).toBe('Using server reflection');
    expect(line('grpc-method-reflecting')).toBeNull();

    fireEvent.click(screen.getByTestId('grpc-method-reflect-again'));
    expect(onReflect).toHaveBeenCalledTimes(1);
  });

  it('names no address in that line, and is plain words where no way to the tab is handed in', () => {
    render(row({ state: ANSWERED, url: 'grpc.staging.openheaders.io:443' }));

    entriesOf('grpc-method-select');

    expect(line('grpc-method-source')).toBe('Using server reflection');
    expect(screen.getByTestId('grpc-method-source').querySelector('button.grpc-method-source-link')).toBeNull();
  });

  it('ends that line with Generate Collection where a way to make one is handed in, and a press makes it', () => {
    render(row({ state: ANSWERED, generates: true }));

    entriesOf('grpc-method-select');

    const generate = screen.getByTestId('grpc-method-generate-collection');
    expect(generate.textContent).toBe('Generate Collection');
    expect(generate.parentElement).toBe(screen.getByTestId('grpc-method-source').parentElement);
    expect(line('grpc-method-source')).toBe('Using server reflection');

    fireEvent.click(generate);
    expect(onGenerateCollection).toHaveBeenCalledTimes(1);
  });

  it('has no Generate Collection in the list before any answer, under a linked spec, or where none is handed in', () => {
    render(row({ generates: true }));
    entriesOf('grpc-method-select');
    expect(screen.queryByTestId('grpc-method-generate-collection')).toBeNull();
    cleanup();

    render(row({ state: BY_THE_SPEC, spec: SHELF_LINKED, generates: true }));
    entriesOf('grpc-method-select');
    expect(screen.queryByTestId('grpc-method-generate-collection')).toBeNull();
    cleanup();

    render(row({ state: ANSWERED }));
    entriesOf('grpc-method-select');
    expect(screen.queryByTestId('grpc-method-generate-collection')).toBeNull();
  });

  it('names no spec once its definition gives methods: the methods and the last line, nothing else', () => {
    render(row({ state: ANSWERED }));

    const entries = entriesOf('grpc-method-select');

    expect(titled(entries, 'SayHello')).toBeDefined();
    expect(titled(entries, 'Shelf')).toBeUndefined();
    expect(screen.queryByTestId('grpc-method-fault')).toBeNull();
  });

  it('while a linked spec gives no method, stands its fault as a band and offers the specs and the turn to the server', () => {
    const LEDGER: Spec = {
      ...SHELF,
      uid: 'spec0003',
      name: 'Ledger',
      path: 'specs/ledger-spec0003',
      files: [
        {
          ...SHELF.files[0],
          content: 'syntax = "proto3";\npackage ledger.v1;\nimport "shared/money.proto";\nmessage Entry {}\n',
        },
      ],
    };
    const derivation = deriveGrpcMethods(LEDGER);
    const onOpenDefinition = vi.fn();
    const onUseReflection = vi.fn();
    render(
      <TargetRowWithItsList
        draft={DRAFT}
        setDraft={() => undefined}
        spec={{ ...NO_SPEC, protobufSpecs: [SHELF, LEDGER], linkedSpec: LEDGER, derivation }}
        definition={definition({ choice: 'spec', derivation })}
        workspaceId="ws-shown"
        onReflect={onReflect}
        onUseReflection={onUseReflection}
        reflectWaitsFor={null}
        onOpenDefinition={onOpenDefinition}
      />,
    );

    const entries = entriesOf('grpc-method-select');

    expect(entries.map((entry) => entry.getAttribute('title'))).toEqual([
      'Shelf',
      'Ledger',
      'View more specs',
      'Use server reflection',
    ]);
    expect(titled(entries, 'Use server reflection')?.textContent).toBe(
      'Use server reflectionLoad methods using server reflection.',
    );
    expect(screen.getByTestId('grpc-method-fault').textContent).toBe(
      'Some of the import directives couldn’t be resolved. View error details',
    );

    fireEvent.click(screen.getByTestId('grpc-method-fault-details'));
    expect(onOpenDefinition).toHaveBeenCalledTimes(1);
    fireEvent.click(titled(entries, 'Use server reflection') ?? document.body);
    expect(onUseReflection).toHaveBeenCalledTimes(1);
  });

  it('keeps the earlier answer listed while another address is asked, and says both', () => {
    render(row({ state: { ...ANSWERED, reflecting: true }, url: 'grpc.staging.openheaders.io:443' }));

    const entries = entriesOf('grpc-method-select');

    expect(entries.map((entry) => entry.getAttribute('title'))).toEqual(expect.arrayContaining(['SayHello']));
    expect(line('grpc-method-reflecting')).toBe('Asking the server for its methods…');
    expect(line('grpc-method-source')).toBe('Using server reflection');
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

  const onOpenGrpcRequest = vi.fn();

  const editor = (entity: GrpcRequest, maySendAtServer = true, mayGenerateCollection = true) => (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <DocsNavProvider>
          <InAShownWorkspace>
            <GrpcRequestEditor
              entity={entity}
              workspaceId="ws-shown"
              mayImportSpec
              mayGenerateCollection={mayGenerateCollection}
              onOpenGrpcRequest={onOpenGrpcRequest}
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
    // No method is named yet: a press has nothing to ask the server for, and picks one first.
    expect(h.handed).toEqual({ reflectedFiles: undefined, asksFirst: false, picksFirst: true });
    openTheTab();

    await act(async () => {
      fireEvent.click(screen.getByTestId('grpc-definition-reflect'));
    });

    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);
    expect(h.reflectGrpc.mock.calls[0][0]).toMatchObject({ draft: { uid: 'grpc4001', url: ADDRESS } });
    expect(h.reflectGrpc.mock.calls[0][0].executionPlace).toEqual(place.target);
    expect(place.target).not.toBeNull();
    await waitFor(() => expect(screen.getByTestId('grpc-definition-in-use')).toBeTruthy());
    expect(h.handed).toEqual({
      reflectedFiles: [GREETER_FILE] satisfies GrpcReflectedFile[],
      asksFirst: false,
      picksFirst: true,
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

    expect(screen.getByTestId('grpc-definition-tab-fault-details').textContent).toBe(
      'The server does not offer reflection.',
    );
    const label = screen.getByRole('tab', { name: /Service definition/ });
    expect(label.querySelector('[data-testid="oh-section-unresolved"]')).not.toBeNull();
    expect(h.handed).toEqual({ reflectedFiles: undefined, asksFirst: false, picksFirst: true });
  });

  it('has a press ask the server first where the request names a method this device holds no definition for', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    const method = { service: GREETER_SERVICE, rpc: 'SayHello' };
    render(editor({ ...A_REQUEST, uid: 'grpc4005', method }));

    expect(h.handed).toEqual({ reflectedFiles: undefined, asksFirst: true, picksFirst: false });
  });

  it('has a press ask again where the kept answer does not declare the named method, and only call where it does', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    await writeGrpcDefinitionCache('ws-shown', 'grpc4006', KEPT);
    await writeGrpcDefinitionCache('ws-shown', 'grpc4007', KEPT);

    render(editor({ ...A_REQUEST, uid: 'grpc4006', method: { service: GREETER_SERVICE, rpc: 'Vanished' } }));
    await waitFor(() => expect(h.handed?.reflectedFiles).toEqual([GREETER_FILE]));
    expect(h.handed?.asksFirst).toBe(true);
    cleanup();

    render(editor({ ...A_REQUEST, uid: 'grpc4007', method: { service: GREETER_SERVICE, rpc: 'SayHello' } }));
    await waitFor(() => expect(h.handed?.reflectedFiles).toEqual([GREETER_FILE]));
    expect(h.handed?.asksFirst).toBe(false);
  });

  it('has no ask, in the tab or in the list, for a person the server would refuse a send', () => {
    h.plane = planeAt(placeOver(aServedTab(false), { kind: 'grpc' }));
    render(editor({ ...A_REQUEST, uid: 'grpc4003' }, false));
    openTheTab();

    expect(screen.queryByTestId('grpc-definition-reflect')).toBeNull();
    entriesOf('grpc-method-select');
    expect(screen.queryByTestId('grpc-method-reflecting')).toBeNull();
    expect(screen.queryByTestId('grpc-method-reflect-waits')).toBeNull();
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });

  it('has the method list ask the server by itself once it is opened, and fill in place', async () => {
    const place = placeOver(aBrowserWithAServer(true), { kind: 'grpc' });
    h.plane = planeAt(place);
    h.reflectGrpc.mockResolvedValue(answered);
    render(editor({ ...A_REQUEST, uid: 'grpc4010' }));
    expect(h.reflectGrpc).not.toHaveBeenCalled();

    await act(async () => {
      entriesOf('grpc-method-select');
    });

    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);
    expect(h.reflectGrpc.mock.calls[0][0]).toMatchObject({ draft: { uid: 'grpc4010', url: ADDRESS } });
    expect(h.reflectGrpc.mock.calls[0][0].executionPlace).toEqual(place.target);
    await waitFor(() => expect(document.querySelector('.ant-select-item-option[title="SayHello"]')).not.toBeNull());
    expect(screen.getByTestId('grpc-method-source').textContent).toBe('Using server reflection');
    expect(screen.queryByTestId('grpc-method-reflecting')).toBeNull();
  });

  it('has a press on the list’s reflection line close the list and open the Service definition tab', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    await writeGrpcDefinitionCache('ws-shown', 'grpc4014', KEPT);
    render(editor({ ...A_REQUEST, uid: 'grpc4014' }));
    await waitFor(() => expect(h.handed?.reflectedFiles).toEqual([GREETER_FILE]));
    const list = screen.getByTestId('grpc-method-select');

    await act(async () => {
      entriesOf('grpc-method-select');
    });
    const way = screen.getByTestId('grpc-method-source').querySelector<HTMLElement>('button.grpc-method-source-link');
    expect(way?.textContent).toBe('Using server reflection');
    await act(async () => {
      if (way) fireEvent.click(way);
    });

    await waitFor(() => expect(list.className).not.toContain('ant-select-open'));
    expect(screen.getByRole('tab', { name: 'Service definition' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('grpc-definition-in-use').textContent).toBe('Using server reflection');
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });

  it('says in the list why the server gave nothing, and does not ask again by itself', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.reflectGrpc.mockResolvedValue({ definition: null, failure: { kind: 'unavailable' }, durationMs: 2 });
    render(editor({ ...A_REQUEST, uid: 'grpc4011' }));

    await act(async () => {
      entriesOf('grpc-method-select');
    });
    await waitFor(() =>
      expect(screen.getByTestId('grpc-method-reflect-failed').textContent).toBe(
        'Reflection failed: The server does not offer reflection.Try again',
      ),
    );
    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);

    // Closed, then opened again: the line stands and nothing is asked.
    const list = screen.getByTestId('grpc-method-select');
    await act(async () => {
      fireEvent.keyDown(list.querySelector('input') ?? list, { key: 'Escape', keyCode: 27, which: 27 });
    });
    await waitFor(() => expect(list.className).not.toContain('ant-select-open'));
    await act(async () => {
      entriesOf('grpc-method-select');
    });
    expect(list.className).toContain('ant-select-open');
    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);

    await act(async () => {
      fireEvent.click(screen.getByTestId('grpc-method-reflect-retry'));
    });
    expect(h.reflectGrpc).toHaveBeenCalledTimes(2);
  });

  it('asks nothing when the list is opened on a request that links a spec', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.specs = [SHELF];
    render(editor({ ...A_REQUEST, uid: 'grpc4012', specLink: { specUid: SHELF.uid } }));

    await act(async () => {
      entriesOf('grpc-method-select');
    });

    expect(document.querySelector('.ant-select-item-option[title="List"]')).not.toBeNull();
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });

  it('has a press of Invoke open the method list where the request names no method, and the open list asks', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.reflectGrpc.mockResolvedValue(answered);
    render(editor({ ...A_REQUEST, uid: 'grpc4013' }));
    expect(h.handed?.picksFirst).toBe(true);
    expect(document.querySelector('.ant-select-item-option')).toBeNull();

    await act(async () => {
      h.pickMethodFirst?.();
    });

    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(document.querySelector('.ant-select-item-option[title="SayHello"]')).not.toBeNull());
  });

  it('closes Invoke’s hint with the press that opens the list, and leaves it closed when the list goes', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.reflectGrpc.mockResolvedValue(answered);
    render(editor({ ...A_REQUEST, uid: 'grpc4015' }));
    // A hint that is leaving is gone: this page never ends a leave, so it never gets the hidden mark.
    const shownHint = (): string | null =>
      document.querySelector('.ant-tooltip:not(.ant-tooltip-hidden):not(.ant-zoom-big-fast-leave)')?.textContent ??
      null;
    const list = screen.getByTestId('grpc-method-select');

    fireEvent.mouseEnter(screen.getByTestId('grpc-invoke-button').parentElement ?? document.body);
    await waitFor(() => expect(shownHint()).toMatch(/Invoke — select a method first$/));

    // The pointer never leaves the button.
    await act(async () => {
      h.pickMethodFirst?.();
    });
    await waitFor(() => expect(shownHint()).toBeNull());
    expect(list.className).toContain('ant-select-open');

    await act(async () => {
      fireEvent.keyDown(list.querySelector('input') ?? list, { key: 'Escape', keyCode: 27, which: 27 });
    });
    await waitFor(() => expect(list.className).not.toContain('ant-select-open'));
    expect(shownHint()).toBeNull();
  });

  it('hands the call nothing of the server’s where the request links a spec', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.specs = [SHELF];
    render(editor({ ...A_REQUEST, uid: 'grpc4004', specLink: { specUid: SHELF.uid } }));

    expect(h.handed).toEqual({ reflectedFiles: undefined, asksFirst: false, picksFirst: true });
  });

  it('has a press only call where a spec is linked, though the spec does not declare the named method', () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.specs = [SHELF];
    const method = { service: GREETER_SERVICE, rpc: 'SayHello' };
    render(editor({ ...A_REQUEST, uid: 'grpc4008', specLink: { specUid: SHELF.uid }, method }));

    expect(h.handed).toEqual({ reflectedFiles: undefined, asksFirst: false, picksFirst: false });
  });

  it('has a press of “View more specs” in the list close it and open the Service definition tab', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.specs = [SHELF];
    h.reflectGrpc.mockResolvedValue({ definition: null, failure: { kind: 'unavailable' }, durationMs: 2 });
    render(editor({ ...A_REQUEST, uid: 'grpc4023' }));
    const list = screen.getByTestId('grpc-method-select');

    await act(async () => {
      entriesOf('grpc-method-select');
    });
    // The ask the open list sent has come back by now: the row is read as it stands.
    const more = document.querySelector<HTMLElement>('.ant-select-item-option[title="View more specs"]');
    expect(more).not.toBeNull();
    await act(async () => {
      if (more) fireEvent.click(more);
    });

    await waitFor(() => expect(list.className).not.toContain('ant-select-open'));
    expect(screen.getByRole('tab', { name: /Service definition/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('grpc-definition-spec-box')).toBeTruthy();
  });

  it('has no Generate Collection in the list for a person who may not make a collection', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    await writeGrpcDefinitionCache('ws-shown', 'grpc4021', KEPT);
    render(editor({ ...A_REQUEST, uid: 'grpc4021' }, true, false));
    await waitFor(() => expect(h.handed?.reflectedFiles).toEqual([GREETER_FILE]));
    await act(async () => {
      entriesOf('grpc-method-select');
    });
    expect(screen.getByTestId('grpc-method-source').textContent).toBe('Using server reflection');
    expect(screen.queryByTestId('grpc-method-generate-collection')).toBeNull();
  });

  it('has a press of Generate Collection in the method list close the list and make the collection', async () => {
    h.plane = planeAt(placeOver(aBrowserWithAServer(true), { kind: 'grpc' }));
    h.createCollection.mockImplementation(async (name: string) => ({
      uid: 'col04022',
      path: `requests/${name}`,
      name,
    }));
    h.setCollectionVariables.mockResolvedValue(true);
    h.createGrpcRequest.mockImplementation(async (input: { name: string; parentPath: string }) =>
      buildEmptyGrpcRequest({
        uid: `listed-${input.name}`,
        path: `${input.parentPath}/${input.name}`,
        name: input.name,
      }),
    );
    await writeGrpcDefinitionCache('ws-shown', 'grpc4022', KEPT);
    render(editor({ ...A_REQUEST, uid: 'grpc4022' }));
    await waitFor(() => expect(h.handed?.reflectedFiles).toEqual([GREETER_FILE]));
    const list = screen.getByTestId('grpc-method-select');

    await act(async () => {
      entriesOf('grpc-method-select');
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('grpc-method-generate-collection'));
    });

    await waitFor(() => expect(onOpenGrpcRequest).toHaveBeenCalledWith('listed-SayHello', 'SayHello'));
    expect(list.className).not.toContain('ant-select-open');
    expect(h.createCollection).toHaveBeenCalledWith(ADDRESS, { arrival: true });
    expect(h.createGrpcRequest).toHaveBeenCalledTimes(4);
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });
});
