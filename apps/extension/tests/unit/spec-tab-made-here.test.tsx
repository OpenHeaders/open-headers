// @vitest-environment jsdom
/**
 * The rows of an HTTP, a WebSocket and an MQTT request's Spec tab — the
 * format the gRPC and GraphQL tabs have, on the kinds with no server to
 * ask for a definition. Pins, each tab:
 *   - for who may make a spec the import stands under the box as a
 *     link and, on its line after the word between them, the spec made
 *     here; for who may not there is neither;
 *   - a picked file of the format becomes a spec under the file's name
 *     and is linked; one that does not say it is of the format is
 *     refused with the reason, and nothing is made;
 *   - the press of the spec made here lists the versions that feed the
 *     kind, the newest first; a row makes that version's starter under a
 *     name no spec of the workspace has, links it, and asks for its tab;
 *   - what the tab reads from a linked spec stands under a rule of its
 *     own, and there is no such rule over nothing.
 * And the format an imported text is kept under, by what it declares.
 */

// The box's open list measures itself.
import '../helpers/resize-observer';

import { parseAsyncApi } from '@openheaders/core/asyncapi';
import type { Spec } from '@openheaders/core/types';
import MqttSpecTab from '@openheaders/ui/workbench/components/mqtt-request-editor/MqttSpecTab';
import type { MqttComposeAids } from '@openheaders/ui/workbench/components/mqtt-request-editor/useMqttComposeAids';
import { type Draft, emptyDraft } from '@openheaders/ui/workbench/components/request-editor/draft';
import SpecTab from '@openheaders/ui/workbench/components/request-editor/SpecTab';
import { importedDocumentFormat, SPEC_STARTERS } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import type { WsComposeAids } from '@openheaders/ui/workbench/components/websocket-request-editor/useWsComposeAids';
import WsSpecTab from '@openheaders/ui/workbench/components/websocket-request-editor/WsSpecTab';
import { subscribeSpecOpen } from '@openheaders/ui/workbench/data/spec-open';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

type SpecSeed = Omit<Spec, 'uid' | 'path' | 'schemaVersion'>;

const h = vi.hoisted(() => ({
  specs: [] as Spec[],
  applySpecCreate: vi.fn(),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => h.specs }));

vi.mock('@openheaders/ui/shared/sync/spec-write-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/shared/sync/spec-write-client')>()),
  applySpecCreate: h.applySpecCreate,
}));

/** The write lands: the seed comes back as the workspace's spec. */
function theWriteLands(): void {
  h.applySpecCreate.mockImplementation(async ({ spec }: { spec: SpecSeed }) => ({
    ok: true,
    spec: { ...spec, schemaVersion: 5, uid: 'spcmade1', path: 'specs/made-spcmade1' },
  }));
}

afterEach(() => {
  cleanup();
  h.specs = [];
  h.applySpecCreate.mockReset();
});

/** The seed the tab's last write carried. */
function seedWritten(): SpecSeed {
  const input = h.applySpecCreate.mock.lastCall?.[0] as { spec: SpecSeed } | undefined;
  if (input === undefined) throw new Error('the tab made no spec');
  return input.spec;
}

/** Hand the tab's hidden picker a file, as a pick in the file dialog does. */
function pick(tab: string, name: string, content: string): void {
  const file = new File([content], name);
  Object.defineProperty(file, 'text', { value: async () => content });
  fireEvent.change(screen.getByTestId(`${tab}-import-input`), { target: { files: [file] } });
}

const OPENAPI_TEXT = 'openapi: 3.0.3\ninfo:\n  title: Books\n  version: "1"\npaths: {}\n';
const ASYNCAPI_TEXT = 'asyncapi: 3.0.0\ninfo:\n  title: Events\n  version: "1"\n';

function aids(over: Partial<WsComposeAids & MqttComposeAids>): WsComposeAids & MqttComposeAids {
  return {
    asyncapiSpecs: [],
    linkedSpecUid: null,
    linkedSpec: null,
    census: { census: null, parseError: null, readAt: 0 },
    refreshCensus: () => undefined,
    exampleMessages: [],
    applyExampleMessage: () => undefined,
    browserTree: [],
    handleBrowserSelect: () => undefined,
    ...over,
  };
}

interface Kind {
  kind: string;
  /** The kind of request the tab's starters feed. */
  feeds: 'http' | 'websocket' | 'mqtt';
  tab: string;
  format: string;
  /** A file of the tab's format, and the format its record is kept under. */
  own: { name: string; content: string; keptAs: Spec['format'] };
  /** A file of the other family. */
  other: { name: string; content: string };
  /** The versions the press lists, each row ending with the kind it feeds, and the one a case picks: its place. */
  versions: string[];
  picked: number;
  /** Mounts the tab; hands back what it linked. */
  mount: (mayCreateSpec: boolean) => () => string | undefined;
}

const inApp = (tab: React.ReactElement): React.ReactElement => <App>{tab}</App>;

function mountHttp(mayCreateSpec: boolean): () => string | undefined {
  const setDraft = vi.fn<React.Dispatch<React.SetStateAction<Draft>>>();
  render(
    inApp(
      <SpecTab
        workspaceId="ws1"
        collection={undefined}
        requestName="Books"
        draft={emptyDraft()}
        setDraft={setDraft}
        mayCreateSpec={mayCreateSpec}
      />,
    ),
  );
  return () => {
    const action = setDraft.mock.lastCall?.[0];
    return typeof action === 'function' ? action(emptyDraft()).specLink?.specUid : undefined;
  };
}

function mountAsync(Tab: typeof WsSpecTab | typeof MqttSpecTab) {
  return (mayCreateSpec: boolean): (() => string | undefined) => {
    const onLinkSpec = vi.fn<(specUid: string) => void>();
    render(
      inApp(
        <Tab
          aids={aids({})}
          workspaceId="ws1"
          mayCreateSpec={mayCreateSpec}
          onLinkSpec={onLinkSpec}
          onUnlinkSpec={() => undefined}
        />,
      ),
    );
    return () => onLinkSpec.mock.lastCall?.[0];
  };
}

const AN_OPENAPI_FILE = { name: 'books.yaml', content: OPENAPI_TEXT };
const AN_ASYNCAPI_FILE = { name: 'events.yml', content: ASYNCAPI_TEXT };

const KINDS: Kind[] = [
  {
    kind: 'HTTP',
    feeds: 'http',
    tab: 'request-spec-tab',
    format: 'OpenAPI',
    own: { ...AN_OPENAPI_FILE, keptAs: 'openapi-3.0' },
    other: AN_ASYNCAPI_FILE,
    versions: ['OpenAPI 3.2HTTP', 'OpenAPI 3.1HTTP', 'OpenAPI 3.0HTTP', 'OpenAPI 2.0HTTP'],
    picked: 2,
    mount: mountHttp,
  },
  {
    kind: 'WebSocket',
    feeds: 'websocket',
    tab: 'websocket-spec-tab',
    format: 'AsyncAPI',
    own: { ...AN_ASYNCAPI_FILE, keptAs: 'asyncapi' },
    other: AN_OPENAPI_FILE,
    versions: ['AsyncAPI 3.1WS', 'AsyncAPI 3.0WS', 'AsyncAPI 2.6WS'],
    picked: 0,
    mount: mountAsync(WsSpecTab),
  },
  {
    kind: 'MQTT',
    feeds: 'mqtt',
    tab: 'mqtt-spec-tab',
    format: 'AsyncAPI',
    own: { ...AN_ASYNCAPI_FILE, keptAs: 'asyncapi' },
    other: AN_OPENAPI_FILE,
    versions: ['AsyncAPI 3.1MQTT', 'AsyncAPI 3.0MQTT', 'AsyncAPI 2.6MQTT'],
    picked: 2,
    mount: mountAsync(MqttSpecTab),
  },
];

describe.each(KINDS)(
  "a $kind request's Spec tab and the spec made there",
  ({ feeds, tab, format, own, other, versions, picked, mount }) => {
    it('stands the import under the box and, on its line after the word, the spec made here, for who may make a spec', () => {
      mount(true);

      expect(screen.getByTestId(`${tab}-import`).textContent).toBe(`Import an ${format} file…`);
      expect(screen.getByTestId(`${tab}-second`).textContent).toBe(`Create an ${format} spec`);
      expect(screen.getByTestId(`${tab}-ways`).textContent).toBe(`Import an ${format} file…orCreate an ${format} spec`);
      expect(screen.queryByTestId(`${tab}-from-spec`)).toBeNull();
    });

    it('has neither, and no line for them, for who may not make a spec', () => {
      mount(false);

      expect(screen.queryByTestId(`${tab}-import`)).toBeNull();
      expect(screen.queryByTestId(`${tab}-import-input`)).toBeNull();
      expect(screen.queryByTestId(`${tab}-second`)).toBeNull();
      expect(screen.queryByTestId(`${tab}-ways`)).toBeNull();
    });

    it('makes a spec of a picked file under the file’s name, kept as what its text declares, and links it', async () => {
      theWriteLands();
      const linked = mount(true);

      pick(tab, own.name, own.content);
      await waitFor(() => expect(linked()).toBe('spcmade1'));

      const seed = seedWritten();
      expect(seed.name).toBe(own.name.replace(/\.ya?ml$/, ''));
      expect(seed.format).toBe(own.keptAs);
      expect(seed.files).toEqual([{ uid: seed.rootFileUid, fileName: 'index.yaml', content: own.content }]);
      expect(h.applySpecCreate.mock.lastCall?.[1]).toEqual({ workspaceId: 'ws1', surfaceId: 'workbench' });
    });

    it('refuses a file that does not say it is of the format, with the reason, and makes nothing', async () => {
      theWriteLands();
      const linked = mount(true);

      pick(tab, other.name, other.content);
      expect(await screen.findByText(`That file is not an ${format} document.`)).toBeTruthy();
      expect(h.applySpecCreate).not.toHaveBeenCalled();
      expect(linked()).toBeUndefined();
    });

    it('says a write that did not land, and links nothing', async () => {
      h.applySpecCreate.mockResolvedValue({ ok: false });
      const linked = mount(true);

      pick(tab, own.name, own.content);
      expect(await screen.findByText('Failed to import the file as a spec')).toBeTruthy();
      expect(linked()).toBeUndefined();
    });

    it('lists the versions that feed the kind, the newest first, and makes nothing until one is picked', async () => {
      theWriteLands();
      mount(true);

      fireEvent.click(screen.getByTestId(`${tab}-create`));
      await waitFor(() => expect(versionRows()).toHaveLength(versions.length));
      expect(versionRows().map((row) => row.textContent)).toEqual(versions);
      expect(h.applySpecCreate).not.toHaveBeenCalled();
    });

    it('makes the picked version’s starter under a name no spec has, links it and asks for its tab', async () => {
      const starter = SPEC_STARTERS.filter((each) => each.kind === feeds)[picked];
      h.specs = [{ ...starterSpec(starter), name: 'New Specification' }];
      theWriteLands();
      const opened = vi.fn();
      const unsubscribe = subscribeSpecOpen(opened);
      const linked = mount(true);

      fireEvent.click(screen.getByTestId(`${tab}-create`));
      await waitFor(() => expect(versionRows()).toHaveLength(versions.length));
      fireEvent.click(versionRows()[picked]);
      await waitFor(() => expect(linked()).toBe('spcmade1'));

      const seed = seedWritten();
      expect(seed.name).toBe('New Specification (2)');
      expect(seed.format).toBe(starter.format);
      expect(seed.files.map((file) => file.content)).toEqual([starter.content]);
      expect(opened).toHaveBeenCalledWith('spcmade1', 'New Specification (2)');
      unsubscribe();
    });
  },
);

/** The rows of the list the last press opened — a row's name and the kind it feeds, without its mark. */
function versionRows(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.ant-dropdown-menu-item .ant-dropdown-menu-title-content')];
}

/** A spec of the workspace, of a starter's format. */
function starterSpec(starter: { format: Spec['format'] }): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/held-spc00001',
    name: 'Held',
    format: starter.format,
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content: '' }],
  };
}

describe('the rule over what a Spec tab reads from the linked spec', () => {
  it('stands over an HTTP request’s operation once a spec is linked', () => {
    const books: Spec = {
      ...starterSpec({ format: 'openapi-3.1' }),
      files: [{ uid: 'fil00001', fileName: 'index.yaml', content: OPENAPI_TEXT }],
    };
    h.specs = [books];
    render(
      inApp(
        <SpecTab
          workspaceId="ws1"
          collection={undefined}
          requestName="Books"
          draft={{ ...emptyDraft(), specLink: { specUid: books.uid } }}
          setDraft={() => undefined}
          mayCreateSpec
        />,
      ),
    );

    expect(screen.getByTestId('request-spec-tab-from-spec').textContent).toBe('FROM THE SPEC');
    expect(screen.getByTestId('request-spec-no-operation')).toBeTruthy();
  });

  it.each([
    { kind: 'WebSocket', Tab: WsSpecTab, tab: 'websocket-spec-tab' },
    { kind: 'MQTT', Tab: MqttSpecTab, tab: 'mqtt-spec-tab' },
  ])('stands over a $kind request’s counts once a spec is read', ({ Tab, tab }) => {
    const events = starterSpec({ format: 'asyncapi' });
    render(
      inApp(
        <Tab
          aids={aids({
            asyncapiSpecs: [events],
            linkedSpecUid: events.uid,
            linkedSpec: events,
            census: { census: parseAsyncApi(ASYNCAPI_TEXT), parseError: null, readAt: 0 },
          })}
          workspaceId="ws1"
          mayCreateSpec
          onLinkSpec={() => undefined}
          onUnlinkSpec={() => undefined}
        />,
      ),
    );

    expect(screen.getByTestId(`${tab}-from-spec`).textContent).toBe('FROM THE SPEC');
    expect(screen.getByTestId(tab).textContent).toContain('0 servers · 0 channels · 0 operations');
  });
});

describe('the format an imported text is kept under', () => {
  it.each([
    ['swagger: "2.0"\n', 'openapi-3.0'],
    ['openapi: 3.0.3\n', 'openapi-3.0'],
    ['openapi: 3.1.0\n', 'openapi-3.1'],
    ['openapi: 3.2.0\n', 'openapi-3.1'],
    ['{ "openapi": "3.1.0" }', 'openapi-3.1'],
  ] as const)('keeps an OpenAPI text that says %j as %s', (content, format) => {
    expect(importedDocumentFormat(content, 'openapi')).toBe(format);
  });

  it('keeps an AsyncAPI text as asyncapi, whatever version it says', () => {
    expect(importedDocumentFormat('asyncapi: 2.6.0\n', 'asyncapi')).toBe('asyncapi');
    expect(importedDocumentFormat('asyncapi: 3.1.0\n', 'asyncapi')).toBe('asyncapi');
  });

  it('keeps no text that declares none of the family’s', () => {
    expect(importedDocumentFormat(ASYNCAPI_TEXT, 'openapi')).toBeNull();
    expect(importedDocumentFormat(OPENAPI_TEXT, 'asyncapi')).toBeNull();
    expect(importedDocumentFormat('', 'openapi')).toBeNull();
  });
});
