// @vitest-environment jsdom
/**
 * Generate Collection from what a gRPC request's server answered under
 * reflection (`useGrpcCollectionFromReflection`). Pins:
 *   - offered only where the server defines the request, an answer with
 *     a method is kept, a workspace is shown and the person may;
 *   - one press makes the collection, named by the address and held as
 *     an arrival, its `baseUrl` variable holding that address, and one
 *     request per method writing `{{baseUrl}}` under the handed lock,
 *     with its example message and no spec link;
 *   - each new request is handed the server's answer on this device,
 *     under the address it writes, and the first one's tab is opened;
 *   - an address written as a reference names the collection by the
 *     request and stays as written, with no variable made;
 *   - a variable that does not land leaves the requests writing the
 *     address itself;
 *   - a collection that is not made writes nothing else and opens none.
 */

import type { GrpcRequest } from '@openheaders/core/types';
import {
  type GrpcDefinitionCacheEntry,
  readGrpcDefinitionCache,
} from '@openheaders/ui/workbench/components/grpc-request-editor/grpc-definition-cache';
import { deriveGrpcMethodsFrom } from '@openheaders/ui/workbench/components/grpc-request-editor/method-selector';
import { useGrpcCollectionFromReflection } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcCollectionFromReflection';
import type { GrpcDefinitionState } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcDefinition';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GREETER_DEFINITION, GREETER_FILE, GREETER_SERVICE } from '../../helpers/grpc-reflected-files';

const h = vi.hoisted(() => {
  const createCollection = vi.fn();
  const createFolder = vi.fn();
  const createGrpcRequest = vi.fn();
  const setCollectionVariables = vi.fn();
  return {
    createCollection,
    createFolder,
    createGrpcRequest,
    setCollectionVariables,
    /** The requests reader's answer — ONE object for the hook's life. */
    requests: { createCollection, createFolder, createGrpcRequest, setCollectionVariables },
  };
});

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({ useRequests: () => h.requests }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const ADDRESS = 'grpc.openheaders.io:443';
const KEPT: GrpcDefinitionCacheEntry = {
  fetchedAt: '2026-12-30T10:15:00.000Z',
  url: ADDRESS,
  definition: GREETER_DEFINITION,
};
const REFLECTED = deriveGrpcMethodsFrom({ kind: 'descriptors', files: [GREETER_FILE] });

function definition(overrides: Partial<GrpcDefinitionState> = {}): GrpcDefinitionState {
  return {
    choice: 'reflection',
    derivation: REFLECTED,
    kept: KEPT,
    reflectedFiles: [GREETER_FILE],
    reflecting: false,
    failure: null,
    reflect: async () => ({ kept: null, failure: null }),
    ...overrides,
  };
}

const onOpenGrpcRequest = vi.fn();

interface Handed {
  state?: GrpcDefinitionState;
  workspaceId?: string | null;
  mayGenerate?: boolean;
}

const wrapper = ({ children }: { children: React.ReactNode }) => <App>{children}</App>;

function press({ state = definition(), workspaceId = 'ws-generate', mayGenerate = true }: Handed = {}) {
  return renderHook(
    () =>
      useGrpcCollectionFromReflection({
        requestName: 'Say hello',
        tls: false,
        definition: state,
        workspaceId,
        mayGenerate,
        onOpenGrpcRequest,
      }),
    { wrapper },
  );
}

/** The write legs as a workspace that takes every write. */
function aWorkspaceThatTakesEveryWrite(): void {
  h.createCollection.mockImplementation(async (name: string) => ({
    schemaVersion: 5,
    uid: 'col00001',
    path: `requests/${name}`,
    name,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  }));
  h.setCollectionVariables.mockResolvedValue(true);
  h.createGrpcRequest.mockImplementation(
    async (input: { name: string; parentPath: string; seed?: Partial<GrpcRequest> }): Promise<GrpcRequest> => ({
      schemaVersion: 5,
      // One collection a case: a request's id is its own across the suite's shared store.
      uid: `${input.parentPath}/${input.name}`,
      path: `${input.parentPath}/${input.name}`,
      name: input.name,
      url: '',
      tls: true,
      message: '',
      metadata: [],
      ...input.seed,
    }),
  );
}

describe('Generate Collection from a server’s reflected answer', () => {
  it('is offered only where the server defines the request, an answer is kept, and the person may', () => {
    expect(press().result.current.generate).not.toBeNull();
    expect(press({ mayGenerate: false }).result.current.generate).toBeNull();
    expect(press({ workspaceId: null }).result.current.generate).toBeNull();
    expect(press({ state: definition({ choice: 'spec' }) }).result.current.generate).toBeNull();
    expect(press({ state: definition({ kept: null, derivation: null }) }).result.current.generate).toBeNull();
    const noMethod = deriveGrpcMethodsFrom({ kind: 'descriptors', files: [] });
    expect(press({ state: definition({ derivation: noMethod }) }).result.current.generate).toBeNull();
  });

  it('makes the collection by the address, its variable, and a request per method that writes the variable', async () => {
    aWorkspaceThatTakesEveryWrite();
    const { result } = press();

    act(() => result.current.generate?.());
    await waitFor(() => expect(onOpenGrpcRequest).toHaveBeenCalledTimes(1));

    expect(h.createCollection).toHaveBeenCalledWith(ADDRESS, { arrival: true });
    expect(h.setCollectionVariables).toHaveBeenCalledWith('col00001', [
      { uid: expect.any(String), name: 'baseUrl', value: ADDRESS, type: 'default' },
    ]);
    expect(h.createFolder).not.toHaveBeenCalled();
    expect(h.createGrpcRequest.mock.calls.map(([input]) => input.name)).toEqual([
      'SayHello',
      'SayHelloAgain',
      'SayGoodbye',
      'WatchHellos',
    ]);
    const [first] = h.createGrpcRequest.mock.calls[0];
    expect(first).toEqual({
      name: 'SayHello',
      parentPath: `requests/${ADDRESS}`,
      seed: {
        method: { service: GREETER_SERVICE, rpc: 'SayHello' },
        url: '{{baseUrl}}',
        tls: false,
        message: JSON.stringify({ name: 'name' }, null, 2),
      },
    });
    await waitFor(() => expect(result.current.generating).toBe(false));
    expect(document.body.textContent).toContain(`Generated "${ADDRESS}" — 4 gRPC requests`);
  });

  it('hands each new request the server’s answer under the address it writes, and opens the first', async () => {
    aWorkspaceThatTakesEveryWrite();
    const { result } = press();

    act(() => result.current.generate?.());
    await waitFor(() => expect(onOpenGrpcRequest).toHaveBeenCalledTimes(1));

    const uidOf = (name: string): string => `requests/${ADDRESS}/${name}`;
    expect(onOpenGrpcRequest).toHaveBeenCalledWith(uidOf('SayHello'), 'SayHello');
    const handed = { ...KEPT, url: '{{baseUrl}}' };
    expect(await readGrpcDefinitionCache('ws-generate', uidOf('SayHello'))).toEqual(handed);
    expect(await readGrpcDefinitionCache('ws-generate', uidOf('WatchHellos'))).toEqual(handed);
  });

  it('names the collection by the request where the address is a reference, and leaves the address as written', async () => {
    aWorkspaceThatTakesEveryWrite();
    const written = '{{grpcHost}}:443';
    const { result } = press({ state: definition({ kept: { ...KEPT, url: written } }) });

    act(() => result.current.generate?.());
    await waitFor(() => expect(onOpenGrpcRequest).toHaveBeenCalledTimes(1));

    expect(h.createCollection).toHaveBeenCalledWith('Say hello', { arrival: true });
    expect(h.setCollectionVariables).not.toHaveBeenCalled();
    expect(h.createGrpcRequest.mock.calls.map(([input]) => input.seed.url)).toEqual([
      written,
      written,
      written,
      written,
    ]);
    expect((await readGrpcDefinitionCache('ws-generate', 'requests/Say hello/SayHello'))?.url).toBe(written);
  });

  it('leaves the requests writing the address itself where the variable does not land', async () => {
    aWorkspaceThatTakesEveryWrite();
    h.setCollectionVariables.mockResolvedValue(false);
    const { result } = press({ workspaceId: 'ws-no-variable' });

    act(() => result.current.generate?.());
    await waitFor(() => expect(onOpenGrpcRequest).toHaveBeenCalledTimes(1));

    expect(h.createGrpcRequest.mock.calls[0][0].seed.url).toBe(ADDRESS);
    expect((await readGrpcDefinitionCache('ws-no-variable', `requests/${ADDRESS}/SayHello`))?.url).toBe(ADDRESS);
  });

  it('writes nothing else and opens no tab where the collection is not made', async () => {
    h.createCollection.mockResolvedValue(null);
    const { result } = press();

    act(() => result.current.generate?.());
    await waitFor(() => expect(document.body.textContent).toContain('Could not create the collection.'));

    expect(h.setCollectionVariables).not.toHaveBeenCalled();
    expect(h.createGrpcRequest).not.toHaveBeenCalled();
    expect(onOpenGrpcRequest).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.generating).toBe(false));
  });
});
