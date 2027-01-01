// @vitest-environment jsdom
/**
 * What a read made again shows, on every tab that stands on the one
 * column (`DefinitionColumn`). Pins:
 *   - "Try again" spins for the hold, and the box's "Refresh" with it,
 *     being the same read; once the try settled a grey line says when it
 *     was made and that the card says what it said — the time of the
 *     press, not of the hold's end;
 *   - "Refresh" is the same try while a card stands; with none it spins
 *     and leaves no line; its hint says when the spec was last read;
 *   - a try that waits on a server spins for as long as it waits, past
 *     the hold; a card that says something else after it has the time
 *     alone; no card, no line; a card that comes where none stood is not
 *     a second try; the line goes once the card says something else;
 *   - each of the five readers says when it last read, and a fresh read
 *     moves that time.
 */

// The box's open list measures itself.
import '../helpers/resize-observer';

import type { Spec } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { draftFromGraphqlRequest } from '@openheaders/ui/workbench/components/graphql-request-editor/draft';
import { useGraphqlSchema } from '@openheaders/ui/workbench/components/graphql-request-editor/use-graphql-schema';
import { useGrpcSpecBinding } from '@openheaders/ui/workbench/components/grpc-request-editor/useGrpcSpecBinding';
import { useMqttComposeAids } from '@openheaders/ui/workbench/components/mqtt-request-editor/useMqttComposeAids';
import { type Draft, emptyDraft } from '@openheaders/ui/workbench/components/request-editor/draft';
import SpecTab from '@openheaders/ui/workbench/components/request-editor/SpecTab';
import { useRequestSpecBinding } from '@openheaders/ui/workbench/components/request-editor/useRequestSpecBinding';
import DefinitionColumn, { type DefinitionFault } from '@openheaders/ui/workbench/components/shared/DefinitionColumn';
import { formatReadTime, READ_HOLD_MS } from '@openheaders/ui/workbench/components/shared/definition-read';
import SpecBox from '@openheaders/ui/workbench/components/shared/SpecBox';
import { useWsComposeAids } from '@openheaders/ui/workbench/components/websocket-request-editor/useWsComposeAids';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockUseSpecs } = vi.hoisted(() => ({ mockUseSpecs: vi.fn<() => Spec[]>(() => []) }));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({
  useSpecs: () => mockUseSpecs(),
}));

/** The moment a press is made at. */
const PRESSED = new Date(2027, 0, 1, 16, 13, 34).getTime();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(PRESSED);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  mockUseSpecs.mockReset();
  mockUseSpecs.mockReturnValue([]);
});

function makeSpec(format: Spec['format'], content: string): Spec {
  return {
    schemaVersion: 5,
    uid: 'spc00001',
    path: 'specs/books-spc00001',
    name: 'Books API',
    format,
    rootFileUid: 'fil00001',
    files: [{ uid: 'fil00001', fileName: 'index.yaml', content }],
  };
}

const BOOKS = makeSpec('openapi-3.1', 'openapi: 3.1.0\ninfo:\n  title: Books\n  version: "1"\npaths: {}\n');

const spins = (button: HTMLElement | null): boolean => button?.classList.contains('ant-btn-loading') ?? false;
/** Lets the clock run: a press's hold, and a hint's own wait. */
const pass = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe('the one column, at a read made again', () => {
  const UNREADABLE: DefinitionFault = { sentence: 'The spec’s text doesn’t read.', details: ['bad indentation'] };
  const NO_ANSWER: DefinitionFault = {
    sentence: 'The server didn’t answer with its definition.',
    details: ['Connection refused by 127.0.0.1:9.'],
  };

  const column = (fault: DefinitionFault | null, onRefresh: () => void = () => undefined, readAt = PRESSED) => (
    <DefinitionColumn
      testid="tab"
      fault={fault}
      box={
        <SpecBox
          testid="box"
          specs={[BOOKS]}
          value={BOOKS.uid}
          onChange={() => undefined}
          placeholder="Link an OpenAPI spec…"
          format="OpenAPI"
          onRefresh={onRefresh}
          readAt={readAt}
        />
      }
    />
  );
  const retry = (): HTMLElement | null => screen.queryByTestId('tab-fault-retry');
  const refresh = (): HTMLElement | null => screen.queryByTestId('box-refresh');
  const tried = (): string | null => screen.queryByTestId('tab-fault-tried')?.textContent ?? null;

  it('spins "Try again" and "Refresh" for the hold, then says when it tried and that nothing changed', () => {
    const onRetry = vi.fn();
    render(column({ ...UNREADABLE, onRetry }));
    expect(spins(retry())).toBe(false);
    expect(tried()).toBeNull();

    fireEvent.click(retry() ?? document.body);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(spins(retry())).toBe(true);
    expect(spins(refresh())).toBe(true);
    expect(tried()).toBeNull();

    pass(READ_HOLD_MS - 1);
    expect(spins(retry())).toBe(true);
    pass(1);
    expect(spins(retry())).toBe(false);
    expect(spins(refresh())).toBe(false);
    // The time the press was made at, though the clock has run on.
    expect(tried()).toBe(`Tried again at ${formatReadTime(PRESSED)} · no change`);
  });

  it('takes "Refresh" as the same try while a card stands', () => {
    const onRefresh = vi.fn();
    render(column({ ...UNREADABLE, onRetry: () => undefined }, onRefresh));

    fireEvent.click(refresh() ?? document.body);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(spins(retry())).toBe(true);
    pass(READ_HOLD_MS);
    expect(tried()).toBe(`Tried again at ${formatReadTime(PRESSED)} · no change`);
  });

  it('spins "Refresh" with no card standing and leaves no line, its hint saying when the spec was read', () => {
    const onRefresh = vi.fn();
    const readAt = PRESSED - 90_000;
    render(column(null, onRefresh, readAt));

    fireEvent.mouseEnter(refresh() ?? document.body);
    pass(500);
    expect(screen.getByTestId('box-read-at').textContent).toBe(`Read at ${formatReadTime(readAt)}Refresh`);

    fireEvent.click(refresh() ?? document.body);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(spins(refresh())).toBe(true);
    pass(READ_HOLD_MS);
    expect(spins(refresh())).toBe(false);
    expect(tried()).toBeNull();
  });

  it('spins a try that waits on a server for as long as it waits, past the hold', () => {
    const onRetry = vi.fn();
    const { rerender } = render(column({ ...NO_ANSWER, onRetry }));

    fireEvent.click(retry() ?? document.body);
    rerender(column({ ...NO_ANSWER, onRetry, retrying: true }));
    pass(READ_HOLD_MS * 5);
    expect(spins(retry())).toBe(true);
    expect(tried()).toBeNull();

    rerender(column({ ...NO_ANSWER, onRetry, retrying: false }));
    expect(spins(retry())).toBe(false);
    expect(tried()).toBe(`Tried again at ${formatReadTime(PRESSED)} · no change`);
  });

  it('holds a server’s try that answers at once for the hold all the same', () => {
    const onRetry = vi.fn();
    const { rerender } = render(column({ ...NO_ANSWER, onRetry }));

    fireEvent.click(retry() ?? document.body);
    rerender(column({ ...NO_ANSWER, onRetry, retrying: true }));
    rerender(column({ ...NO_ANSWER, onRetry, retrying: false }));
    expect(spins(retry())).toBe(true);
    expect(tried()).toBeNull();
    pass(READ_HOLD_MS);
    expect(tried()).toBe(`Tried again at ${formatReadTime(PRESSED)} · no change`);
  });

  it('says the time alone where the card says something else after the try', () => {
    const onRetry = vi.fn();
    const { rerender } = render(column({ ...NO_ANSWER, onRetry }));

    fireEvent.click(retry() ?? document.body);
    rerender(column({ ...NO_ANSWER, onRetry, retrying: true }));
    pass(READ_HOLD_MS);
    rerender(column({ ...NO_ANSWER, details: ['The server asked for a sign-in.'], onRetry, retrying: false }));
    expect(tried()).toBe(`Tried again at ${formatReadTime(PRESSED)}`);
  });

  it('has no line once the try took the card away, nor under a card that comes later', () => {
    const onRetry = vi.fn();
    const { rerender } = render(column({ ...NO_ANSWER, onRetry }));

    fireEvent.click(retry() ?? document.body);
    rerender(column({ ...NO_ANSWER, onRetry, retrying: true }));
    pass(READ_HOLD_MS);
    rerender(column(null));
    expect(screen.queryByTestId('tab-fault')).toBeNull();

    rerender(column({ ...UNREADABLE, onRetry }));
    expect(tried()).toBeNull();
  });

  it('does not call a card that comes where none stood a second try', () => {
    const { rerender } = render(column(null));

    fireEvent.click(refresh() ?? document.body);
    rerender(column({ ...UNREADABLE, onRetry: () => undefined }));
    pass(READ_HOLD_MS);
    expect(screen.getByTestId('tab-fault-sentence').textContent).toBe(UNREADABLE.sentence);
    expect(tried()).toBeNull();
  });

  it('takes the line away once the card says something else', () => {
    const onRetry = vi.fn();
    const { rerender } = render(column({ ...UNREADABLE, onRetry }));

    fireEvent.click(retry() ?? document.body);
    pass(READ_HOLD_MS);
    expect(tried()).not.toBeNull();

    rerender(column({ ...UNREADABLE, details: ['a key is written twice'], onRetry }));
    expect(tried()).toBeNull();
  });
});

describe("an HTTP request's Spec tab, at a read made again", () => {
  const linking = (specUid: string): Draft => ({ ...emptyDraft(), specLink: { specUid } });
  const tab = (draft: Draft) => (
    <SpecTab
      workspaceId="ws1"
      collection={undefined}
      requestName="Books"
      draft={draft}
      setDraft={() => undefined}
      mayCreateSpec={false}
    />
  );

  it('says when a text that does not read was tried again', () => {
    mockUseSpecs.mockReturnValue([makeSpec('openapi-3.1', 'openapi: [3.1')]);
    render(tab(linking('spc00001')));

    fireEvent.click(screen.getByTestId('request-spec-tab-fault-retry'));
    expect(spins(screen.getByTestId('request-spec-tab-fault-retry'))).toBe(true);
    expect(spins(screen.getByTestId('request-spec-select-refresh'))).toBe(true);
    pass(READ_HOLD_MS);
    expect(screen.getByTestId('request-spec-tab-fault-tried').textContent).toBe(
      `Tried again at ${formatReadTime(PRESSED)} · no change`,
    );
  });

  it('says in the hint of "Refresh" when the spec was read, and the new time after a press', () => {
    mockUseSpecs.mockReturnValue([BOOKS]);
    render(tab(linking(BOOKS.uid)));
    const hint = (): string => {
      fireEvent.mouseEnter(screen.getByTestId('request-spec-select-refresh'));
      pass(500);
      return screen.getByTestId('request-spec-select-read-at').textContent ?? '';
    };
    expect(hint()).toBe(`Read at ${formatReadTime(PRESSED)}Refresh`);

    const later = PRESSED + 61_000;
    vi.setSystemTime(later);
    fireEvent.click(screen.getByTestId('request-spec-select-refresh'));
    pass(READ_HOLD_MS);
    expect(hint()).toBe(`Read at ${formatReadTime(later)}Refresh`);
    expect(screen.queryByTestId('request-spec-tab-fault-tried')).toBeNull();
  });
});

describe('the five readers, each saying when it last read', () => {
  const LATER = PRESSED + 61_000;

  it('the HTTP reader: at its first read, on a fresh read, and when the text changes', () => {
    mockUseSpecs.mockReturnValue([BOOKS]);
    const draft: Draft = { ...emptyDraft(), specLink: { specUid: BOOKS.uid } };
    const hook = renderHook(() => useRequestSpecBinding('ws1', undefined, draft, 'Books'));
    expect(hook.result.current.readAt).toBe(PRESSED);

    vi.setSystemTime(LATER);
    hook.rerender();
    expect(hook.result.current.readAt).toBe(PRESSED);
    act(() => hook.result.current.refresh());
    expect(hook.result.current.readAt).toBe(LATER);

    vi.setSystemTime(LATER + 1000);
    mockUseSpecs.mockReturnValue([makeSpec('openapi-3.1', 'openapi: [3.1')]);
    hook.rerender();
    expect(hook.result.current.readAt).toBe(LATER + 1000);
  });

  it('the WebSocket reader', () => {
    mockUseSpecs.mockReturnValue([makeSpec('asyncapi', '')]);
    const hook = renderHook(() =>
      useWsComposeAids({
        specLink: { specUid: 'spc00001' },
        workspaceId: 'ws1',
        socketioFlavor: false,
        setDraft: () => undefined,
        onApplied: () => undefined,
      }),
    );
    expect(hook.result.current.census.readAt).toBe(PRESSED);

    vi.setSystemTime(LATER);
    act(() => hook.result.current.refreshCensus());
    expect(hook.result.current.census.readAt).toBe(LATER);
  });

  it('the MQTT reader', () => {
    mockUseSpecs.mockReturnValue([makeSpec('asyncapi', '')]);
    const hook = renderHook(() =>
      useMqttComposeAids({
        specLink: { specUid: 'spc00001' },
        workspaceId: 'ws1',
        setDraft: () => undefined,
        onApplied: () => undefined,
      }),
    );
    expect(hook.result.current.census.readAt).toBe(PRESSED);

    vi.setSystemTime(LATER);
    act(() => hook.result.current.refreshCensus());
    expect(hook.result.current.census.readAt).toBe(LATER);
  });

  it('the gRPC reader', () => {
    mockUseSpecs.mockReturnValue([makeSpec('protobuf', 'syntax = "proto3";')]);
    const hook = renderHook(() => useGrpcSpecBinding({ specUid: 'spc00001' }, 'ws1'));
    expect(hook.result.current.readAt).toBe(PRESSED);

    vi.setSystemTime(LATER);
    act(() => hook.result.current.refreshDerivation());
    expect(hook.result.current.readAt).toBe(LATER);
  });

  it('the GraphQL reader', () => {
    const spec = makeSpec('graphql', 'type Query { orders: [String] }');
    const entity = buildEmptyGraphqlRequest({
      uid: 'gql00001',
      path: 'requests/shop-col00001/orders-gql00001',
      name: 'Orders',
    });
    const hook = renderHook(() =>
      useGraphqlSchema({
        entity,
        draft: draftFromGraphqlRequest(entity),
        workspaceId: null,
        binding: { kind: 'linked', source: 'request', spec, collection: null, drifted: false },
        executionPlace: null,
        executeGraphql: async () => null,
      }),
    );
    expect(hook.result.current.readAt).toBe(PRESSED);

    vi.setSystemTime(LATER);
    act(() => hook.result.current.refresh());
    expect(hook.result.current.readAt).toBe(LATER);
  });
});
