// @vitest-environment jsdom
/**
 * Where a gRPC request's definition comes from, below the tab: the
 * reader over the two sources, the answer kept on this device, and the
 * sentences of an ask that gave none. Pins:
 *   - a request that links no spec and has asked nothing stands on
 *     reflection with no definition and hands a call nothing;
 *   - an ask goes with the live draft through the place it is handed,
 *     its answer is kept with when it came and the address as written,
 *     and it then feeds the method list and rides a call;
 *   - a failed ask leaves the earlier answer standing and says why; a
 *     host that answers nothing is said in the reader's words;
 *   - a linked spec stands over a kept answer, which is not thrown away;
 *   - every reader of the same request on the page hears a new answer,
 *     a saved example of the request among them;
 *   - each way an ask gives no definition has its own sentence.
 *
 * The kept answer is the real store on a page with no IndexedDB (its
 * memory for the page's life); the server's files are compiled bytes.
 */

import type { ProtoJsonValue } from '@openheaders/core/proto';
import type { ExecutedGrpcReflection, GrpcReflectionFailure, Spec } from '@openheaders/core/types';
import { buildEmptyGrpcRequest } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { createRequestAnswerStore } from '@openheaders/ui/shared/request-answer-store';
import { draftFromGrpcRequest } from '@openheaders/ui/workbench/components/grpc-request-editor/draft';
import {
  readGrpcDefinitionCache,
  writeGrpcDefinitionCache,
} from '@openheaders/ui/workbench/components/grpc-request-editor/grpc-definition-cache';
import { reflectionFailureText } from '@openheaders/ui/workbench/components/grpc-request-editor/grpc-reflection-copy';
import { deriveGrpcMethodsFrom } from '@openheaders/ui/workbench/components/grpc-request-editor/method-selector';
import {
  type GrpcReflectionOutcome,
  useGrpcDefinition,
} from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcDefinition';
import { useGrpcKeptDefinition } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcKeptDefinition';
import type { GrpcSpecBinding } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcSpecBinding';
import { useGrpcExampleRegistry } from '@openheaders/ui/workbench/components/grpc-response-example/useGrpcExampleRegistry';
import { createImportedProtoSpecSeed } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GREETER_DEFINITION, GREETER_FILE, GREETER_SERVICE, reflectedFile } from '../../helpers/grpc-reflected-files';

const h = vi.hoisted(() => ({ reflectGrpc: vi.fn(), specs: [] as unknown[] }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => h.specs }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  h.specs = [];
});

const WORKSPACE = 'ws-shown';
const ADDRESS = 'grpc.openheaders.io:443';

const NO_SPEC: GrpcSpecBinding = {
  protobufSpecs: [],
  linkedSpec: null,
  derivation: null,
  issueCount: 0,
  refreshDerivation: () => undefined,
  readAt: 0,
};

const answered = (definition = GREETER_DEFINITION): ExecutedGrpcReflection => ({
  definition,
  failure: null,
  durationMs: 25,
});

const failed = (failure: GrpcReflectionFailure): ExecutedGrpcReflection => ({
  definition: null,
  failure,
  durationMs: 2,
});

/** A request of its own per case — the kept answers live as long as the page. */
function aRequest(uid: string) {
  const entity = buildEmptyGrpcRequest({ uid, path: `requests/greeter-col00001/say-hello-${uid}`, name: 'Say hello' });
  return { entity, draft: { ...draftFromGrpcRequest(entity), url: ADDRESS } };
}

function definitionOf(uid: string, spec: GrpcSpecBinding = NO_SPEC, workspaceId: string | null = WORKSPACE) {
  const { entity, draft } = aRequest(uid);
  interface Written {
    specLink?: { specUid: string } | undefined;
    url?: string;
  }
  return renderHook(
    ({ specLink, url = ADDRESS }: Written) =>
      useGrpcDefinition({
        entity,
        draft: { ...draft, specLink, url },
        workspaceId,
        spec,
        reflectGrpc: h.reflectGrpc,
      }),
    { initialProps: {} as Written },
  );
}

describe("a gRPC request's definition", () => {
  it('stands on reflection with nothing to show, and hands a call nothing, before any ask', async () => {
    const { result } = definitionOf('grpc1001');
    await waitFor(() => expect(result.current.kept).toBeNull());

    expect(result.current).toMatchObject({
      choice: 'reflection',
      derivation: null,
      reflectedFiles: undefined,
      reflecting: false,
      failure: null,
    });
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });

  it('asks with the live draft through the place it is handed, keeps the answer, and feeds the list and a call', async () => {
    h.reflectGrpc.mockResolvedValue(answered());
    const { result } = definitionOf('grpc1002');

    let outcome: GrpcReflectionOutcome | null = null;
    await act(async () => {
      outcome = await result.current.reflect({ backendId: 'desk-1' });
    });

    // The ask hands back the very entry it kept — what a press that asks and then calls writes its call by.
    expect(outcome).toEqual({ kept: result.current.kept, failure: null });
    expect(h.reflectGrpc.mock.calls[0][0]).not.toHaveProperty('sendId');
    expect(h.reflectGrpc).toHaveBeenCalledTimes(1);
    expect(h.reflectGrpc.mock.calls[0][0]).toMatchObject({
      draft: { uid: 'grpc1002', url: ADDRESS, schemaVersion: 5 },
      executionPlace: { backendId: 'desk-1' },
    });
    expect(result.current.kept).toMatchObject({ url: ADDRESS, definition: GREETER_DEFINITION });
    expect(Number.isNaN(Date.parse(result.current.kept?.fetchedAt ?? ''))).toBe(false);
    expect(result.current.derivation?.groups.map((group) => [group.service, group.options.length])).toEqual([
      [GREETER_SERVICE, 4],
    ]);
    expect(result.current.reflectedFiles).toEqual([GREETER_FILE]);
    expect(result.current).toMatchObject({ reflecting: false, failure: null });
  });

  it('names no place where the call opens here', async () => {
    h.reflectGrpc.mockResolvedValue(answered());
    const { result } = definitionOf('grpc1003');

    await act(async () => {
      await result.current.reflect(null);
    });

    expect(h.reflectGrpc.mock.calls[0][0]).not.toHaveProperty('executionPlace');
  });

  it('asks under the id of the press that can stop it', async () => {
    h.reflectGrpc.mockResolvedValue(failed({ kind: 'stopped' }));
    const { result } = definitionOf('grpc1011');

    let outcome: GrpcReflectionOutcome | null = null;
    await act(async () => {
      outcome = await result.current.reflect({ backendId: 'desk-1' }, 'press-1');
    });

    expect(h.reflectGrpc.mock.calls[0][0]).toMatchObject({
      sendId: 'press-1',
      executionPlace: { backendId: 'desk-1' },
    });
    expect(outcome).toEqual({ kept: null, failure: { kind: 'stopped' } });
  });

  it('leaves the earlier answer standing when a refresh fails, and says why', async () => {
    h.reflectGrpc.mockResolvedValueOnce(answered());
    h.reflectGrpc.mockResolvedValueOnce(failed({ kind: 'unavailable' }));
    const { result } = definitionOf('grpc1004');

    await act(async () => {
      await result.current.reflect(null);
    });
    let outcome: GrpcReflectionOutcome | null = null;
    await act(async () => {
      outcome = await result.current.reflect(null);
    });

    expect(outcome).toEqual({ kept: null, failure: { kind: 'unavailable' } });
    expect(result.current.failure).toEqual({ kind: 'unavailable' });
    expect(result.current.kept?.definition).toEqual(GREETER_DEFINITION);
    expect(result.current.reflectedFiles).toEqual([GREETER_FILE]);
  });

  it('says a failure of the address it was asked at, and only while reflection is the source', async () => {
    h.reflectGrpc.mockResolvedValue(failed({ kind: 'unavailable' }));
    const { result, rerender } = definitionOf('grpc1010');
    await act(async () => {
      await result.current.reflect(null);
    });
    expect(result.current.failure).toEqual({ kind: 'unavailable' });

    rerender({ url: 'grpc.staging.openheaders.io:443' });
    expect(result.current.failure).toBeNull();
    rerender({ url: ADDRESS });
    expect(result.current.failure).toEqual({ kind: 'unavailable' });

    rerender({ specLink: { specUid: 'spec0001' } });
    expect(result.current.failure).toBeNull();
  });

  it('clears the failure once the server answers', async () => {
    h.reflectGrpc.mockResolvedValueOnce(failed({ kind: 'incomplete' }));
    h.reflectGrpc.mockResolvedValueOnce(answered());
    const { result } = definitionOf('grpc1005');

    await act(async () => {
      await result.current.reflect(null);
    });
    expect(result.current.failure).toEqual({ kind: 'incomplete' });
    expect(result.current.kept).toBeNull();

    await act(async () => {
      await result.current.reflect(null);
    });
    expect(result.current.failure).toBeNull();
    expect(result.current.kept).not.toBeNull();
  });

  it('says a host that answers nothing in the reader’s words', async () => {
    h.reflectGrpc.mockResolvedValue(null);
    const { result } = definitionOf('grpc1006');

    await act(async () => {
      await result.current.reflect(null);
    });

    expect(result.current.failure).toEqual({ kind: 'failed', message: 'The host did not answer.' });
    expect(result.current.kept).toBeNull();
  });

  it('stands on a linked spec over a kept answer, hands a call nothing, and brings the answer back when unlinked', async () => {
    h.reflectGrpc.mockResolvedValue(answered());
    const ofTheSpec = deriveGrpcMethodsFrom({
      kind: 'texts',
      files: [{ fileName: 'shelf.proto', content: 'syntax = "proto3";\nservice Shelf {}\n' }],
    });
    const { result, rerender } = definitionOf('grpc1007', { ...NO_SPEC, derivation: ofTheSpec });
    await act(async () => {
      await result.current.reflect(null);
    });

    rerender({ specLink: { specUid: 'spec0001' } });
    expect(result.current.choice).toBe('spec');
    expect(result.current.derivation).toBe(ofTheSpec);
    expect(result.current.reflectedFiles).toBeUndefined();
    expect(result.current.kept?.definition).toEqual(GREETER_DEFINITION);

    rerender({ specLink: undefined });
    expect(result.current.choice).toBe('reflection');
    expect(result.current.derivation?.groups[0]?.service).toBe(GREETER_SERVICE);
    expect(result.current.reflectedFiles).toEqual([GREETER_FILE]);
  });

  it('asks nothing with no workspace to keep the answer under', async () => {
    const { result } = definitionOf('grpc1008', NO_SPEC, null);

    let outcome: GrpcReflectionOutcome | null = null;
    await act(async () => {
      outcome = await result.current.reflect(null);
    });

    expect(outcome).toEqual({ kept: null, failure: null });
    expect(h.reflectGrpc).not.toHaveBeenCalled();
  });

  it('shows the files that do not read beside the ones that do', async () => {
    h.reflectGrpc.mockResolvedValue(
      answered({
        version: 'v1',
        services: [GREETER_SERVICE],
        files: [GREETER_FILE, { name: 'broken.proto', descriptorBase64: '***' }],
      }),
    );
    const { result } = definitionOf('grpc1009');

    await act(async () => {
      await result.current.reflect(null);
    });

    expect(result.current.derivation?.groups).toHaveLength(1);
    expect(result.current.derivation?.parseFailures.map((failure) => failure.path)).toEqual(['broken.proto']);
  });
});

describe('the answer a device keeps of a gRPC request’s server', () => {
  const ENTRY = { fetchedAt: '2026-12-29T17:52:10.000Z', url: ADDRESS, definition: GREETER_DEFINITION };

  it('is read back as it was written, by workspace and request', async () => {
    await writeGrpcDefinitionCache(WORKSPACE, 'grpc2001', ENTRY);

    expect(await readGrpcDefinitionCache(WORKSPACE, 'grpc2001')).toEqual(ENTRY);
    expect(await readGrpcDefinitionCache(WORKSPACE, 'grpc2002')).toBeNull();
    expect(await readGrpcDefinitionCache('ws-other', 'grpc2001')).toBeNull();
  });

  it('reaches every reader of the same request on the page, and no other request’s', async () => {
    const reader = renderHook(() => useGrpcKeptDefinition(WORKSPACE, 'grpc2003'));
    const another = renderHook(() => useGrpcKeptDefinition(WORKSPACE, 'grpc2004'));
    await waitFor(() => expect(reader.result.current).toBeNull());

    await act(() => writeGrpcDefinitionCache(WORKSPACE, 'grpc2003', ENTRY));

    expect(reader.result.current).toEqual(ENTRY);
    expect(another.result.current).toBeNull();
  });

  it('is found by a reader that mounts after it was kept', async () => {
    await writeGrpcDefinitionCache(WORKSPACE, 'grpc2005', ENTRY);

    const { result } = renderHook(() => useGrpcKeptDefinition(WORKSPACE, 'grpc2005'));

    await waitFor(() => expect(result.current).toEqual(ENTRY));
  });

  it('reads nothing for a request with no workspace or no identity', () => {
    expect(renderHook(() => useGrpcKeptDefinition(null, 'grpc2005')).result.current).toBeNull();
    expect(renderHook(() => useGrpcKeptDefinition(WORKSPACE, null)).result.current).toBeNull();
  });
});

describe('the registry a saved example of a gRPC request is read by', () => {
  const ENTRY = { fetchedAt: '2026-12-29T17:52:10.000Z', url: ADDRESS, definition: GREETER_DEFINITION };

  it('is the kept answer’s where the request links no spec, from the moment this device has one', async () => {
    const { entity } = aRequest('grpc3001');
    const { result } = renderHook(() => useGrpcExampleRegistry(entity, WORKSPACE));
    await waitFor(() => expect(result.current).toBeNull());

    await act(() => writeGrpcDefinitionCache(WORKSPACE, 'grpc3001', ENTRY));

    expect(result.current?.messages.has('greeter.v1.HelloReply')).toBe(true);
  });

  it('is the linked spec’s where the request links one, whatever this device keeps', async () => {
    const shelf: Spec = {
      ...createImportedProtoSpecSeed(
        'Shelf',
        'shelf.proto',
        'syntax = "proto3";\npackage shelf.v1;\nmessage Page {}\n',
      ),
      schemaVersion: 5,
      uid: 'spec0001',
      path: 'specs/shelf-spec0001',
    };
    h.specs = [shelf];
    await writeGrpcDefinitionCache(WORKSPACE, 'grpc3002', ENTRY);
    const { entity } = aRequest('grpc3002');

    const { result } = renderHook(() =>
      useGrpcExampleRegistry({ ...entity, specLink: { specUid: 'spec0001' } }, WORKSPACE),
    );
    await waitFor(() => expect(result.current?.messages.has('shelf.v1.Page')).toBe(true));

    expect(result.current?.messages.has('greeter.v1.HelloReply')).toBe(false);
  });

  it('is none for an example whose request is gone', () => {
    expect(renderHook(() => useGrpcExampleRegistry(null, WORKSPACE)).result.current).toBeNull();
  });
});

describe('a kept answer’s store on a page with no IndexedDB', () => {
  interface Note {
    text: string;
  }
  const isNote = (value: unknown): value is Note =>
    typeof value === 'object' && value !== null && typeof (value as { text?: unknown }).text === 'string';

  it('keeps, replaces and clears an entry for the page’s life, apart from another store’s', async () => {
    const store = createRequestAnswerStore<Note>({ dbName: 'oh-test-notes', storeName: 'notes', isEntry: isNote });
    const other = createRequestAnswerStore<Note>({ dbName: 'oh-test-others', storeName: 'notes', isEntry: isNote });

    expect(await store.read('ws', 'r1')).toBeNull();
    await store.write('ws', 'r1', { text: 'first' });
    await store.write('ws', 'r1', { text: 'second' });
    expect(await store.read('ws', 'r1')).toEqual({ text: 'second' });
    expect(await other.read('ws', 'r1')).toBeNull();

    await store.clear('ws', 'r1');
    expect(await store.read('ws', 'r1')).toBeNull();
  });
});

describe('why an ask of the server gave no definition, as the window says it', () => {
  const said = (failure: GrpcReflectionFailure): string =>
    renderHook(() => reflectionFailureText(failure, useT())).result.current;

  it.each<[string, GrpcReflectionFailure, string]>([
    ['a server with reflection off', { kind: 'unavailable' }, 'The server does not offer reflection.'],
    [
      'a refusal in the server’s own words',
      { kind: 'refused', code: 16, message: 'no token' },
      'The server refused reflection: no token (status 16).',
    ],
    ['a refusal with no words', { kind: 'refused', code: 7 }, 'The server refused reflection (status 7).'],
    [
      'an exchange ended with no status',
      { kind: 'refused', code: null },
      'The server ended reflection with no status.',
    ],
    [
      'an answer that does not read',
      { kind: 'unreadable', message: 'truncated varint' },
      'The server’s answer does not read: truncated varint',
    ],
    [
      'a file that does not read',
      { kind: 'unreadable', message: 'truncated varint', file: 'library.proto' },
      'The server’s file library.proto does not read: truncated varint',
    ],
    ['a server that ended early', { kind: 'incomplete' }, 'The server ended before it answered every request.'],
    [
      'an answer over the cap',
      { kind: 'too-large', capBytes: 16 * 1024 * 1024 },
      'The server’s definition is larger than 16.0 MB.',
    ],
    ['a stopped ask', { kind: 'stopped' }, 'Reflection was stopped.'],
  ])('%s', (_name, failure, sentence) => {
    expect(said(failure)).toBe(sentence);
  });

  it('prints a failure a call would also have as the call says it, with its advice', () => {
    expect(said({ kind: 'failed', message: 'Connection refused by grpc.openheaders.io:443.' })).toBe(
      'Connection refused by grpc.openheaders.io:443.',
    );
    expect(
      said({
        kind: 'failed',
        message: 'The server certificate is not trusted.',
        advice: 'Trust it on the Settings tab.',
      }),
    ).toBe('The server certificate is not trusted. Trust it on the Settings tab.');
  });
});

describe('the files a suite hands as a server’s answer', () => {
  it('are compiled bytes the reader takes whole', () => {
    const fields: Record<string, ProtoJsonValue> = { package: 'empty.v1', syntax: 'proto3' };
    const derivation = deriveGrpcMethodsFrom({
      kind: 'descriptors',
      files: [GREETER_FILE, reflectedFile('empty.proto', fields)],
    });

    expect(derivation.parseFailures).toEqual([]);
    expect(derivation.issues).toEqual([]);
    expect(derivation.groups[0]?.options.map((option) => [option.rpc, option.streaming])).toEqual([
      ['SayHello', 'unary'],
      ['SayHelloAgain', 'unary'],
      ['SayGoodbye', 'unary'],
      ['WatchHellos', 'server-streaming'],
    ]);
  });
});
