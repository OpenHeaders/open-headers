// @vitest-environment jsdom
/**
 * The ask a gRPC request's method list makes by itself. Pins: an open
 * list asks the server once where the server defines the request and
 * nothing is kept from the address written; a closed list, a linked
 * spec, an ask that is not offered or cannot go, an ask already out and
 * an answer kept from this very address ask nothing; an answer kept
 * from another address is asked for again; an ask that gave nothing is
 * not made again by itself until the address or the lock changes.
 */

import type { GrpcDefinitionCacheEntry } from '@openheaders/ui/workbench/components/grpc-request-editor/grpc-definition-cache';
import type { GrpcDefinitionState } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcDefinition';
import { useGrpcMethodListAsk } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcMethodListAsk';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GREETER_DEFINITION } from '../../helpers/grpc-reflected-files';

const ADDRESS = 'grpc.openheaders.io:443';
const KEPT: GrpcDefinitionCacheEntry = {
  fetchedAt: '2026-12-30T10:00:00.000Z',
  url: ADDRESS,
  definition: GREETER_DEFINITION,
};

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

interface Facts {
  open: boolean;
  definition: GrpcDefinitionState;
  url: string;
  tls: boolean;
  offered: boolean;
}

const ask = vi.fn();

function list(facts: Partial<Facts> = {}) {
  const initialProps: Facts = {
    open: true,
    definition: definition(),
    url: ADDRESS,
    tls: true,
    offered: true,
    ...facts,
  };
  return renderHook(({ offered, ...rest }: Facts) => useGrpcMethodListAsk({ ...rest, ask: offered ? ask : null }), {
    initialProps,
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("the ask a gRPC request's method list makes by itself", () => {
  it('asks once when the list opens on a request its server defines, with nothing kept', () => {
    const { rerender } = list({ open: false });
    expect(ask).not.toHaveBeenCalled();

    rerender({ open: true, definition: definition(), url: ADDRESS, tls: true, offered: true });

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks nothing where a spec is linked', () => {
    list({ definition: definition({ choice: 'spec' }) });

    expect(ask).not.toHaveBeenCalled();
  });

  it('asks nothing where the ask is not offered or cannot go, and asks once it can', () => {
    const { rerender } = list({ offered: false });
    expect(ask).not.toHaveBeenCalled();

    rerender({ open: true, definition: definition(), url: ADDRESS, tls: true, offered: true });

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks nothing while an ask is out', () => {
    list({ definition: definition({ reflecting: true }) });

    expect(ask).not.toHaveBeenCalled();
  });

  it('asks nothing where the kept answer came from the address written', () => {
    list({ definition: definition({ kept: KEPT }) });

    expect(ask).not.toHaveBeenCalled();
  });

  it('asks again where the kept answer came from another address', () => {
    list({ definition: definition({ kept: KEPT }), url: 'grpc.staging.openheaders.io:443' });

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('does not ask again by itself after an ask that gave nothing, however often the list opens', () => {
    const facts: Facts = { open: true, definition: definition(), url: ADDRESS, tls: true, offered: true };
    const { rerender } = list(facts);
    expect(ask).toHaveBeenCalledTimes(1);

    const failed = definition({ failure: { kind: 'unavailable' } });
    rerender({ ...facts, definition: failed });
    rerender({ ...facts, definition: failed, open: false });
    rerender({ ...facts, definition: failed, open: true });

    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('asks again by itself once the lock is switched, and once another address is written', () => {
    const facts: Facts = { open: true, definition: definition(), url: ADDRESS, tls: true, offered: true };
    const { rerender } = list(facts);
    expect(ask).toHaveBeenCalledTimes(1);

    rerender({ ...facts, tls: false });
    expect(ask).toHaveBeenCalledTimes(2);

    rerender({ ...facts, tls: false, url: 'grpc.staging.openheaders.io:443' });
    expect(ask).toHaveBeenCalledTimes(3);
  });
});
