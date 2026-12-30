/**
 * A request no collection holds yet — `unsaved-request.ts`, and what the
 * tab strip, the breadcrumb and the close guard read off it.
 *
 * Pins:
 *   - it stands under no collection's path;
 *   - renamed, it keeps its kind, its uid and its place; given a place,
 *     it takes the path;
 *   - its tab is a tab not made yet (the grey dot, a Save that asks
 *     where) and reads "Scratch Request" in the breadcrumb, under each
 *     of the four tab modes; a saved request's tab is neither.
 */

import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyWebSocketRequest,
} from '@openheaders/core/utils';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { scratchLabelFor } from '@openheaders/ui/workbench/breadcrumbs';
import { isCreateDraftMode } from '@openheaders/ui/workbench/components/tabbar/tab-format';
import type { TabMode, UnsavedRequest, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { isUnsavedRequestTab, unsavedRequestAs, unsavedRequestPath } from '@openheaders/ui/workbench/unsaved-request';
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

const AT = { uid: 'req00001', name: 'Order stream', path: unsavedRequestPath('Order stream', 'req00001') };

const UNSAVED: readonly (readonly [TabMode, UnsavedRequest])[] = [
  ['grpc-edit', { kind: 'grpc', request: buildEmptyGrpcRequest(AT) }],
  ['websocket-edit', { kind: 'websocket', request: buildEmptyWebSocketRequest({ ...AT, flavor: 'socketio' }) }],
  ['mqtt-edit', { kind: 'mqtt', request: buildEmptyMqttRequest(AT) }],
  ['graphql-edit', { kind: 'graphql', request: buildEmptyGraphqlRequest(AT) }],
];

const tab = (mode: TabMode, unsavedRequest?: UnsavedRequest): WorkbenchTab => ({
  id: `tab-${mode}`,
  label: 'Order stream',
  ruleType: '',
  dirty: false,
  mode,
  ...(unsavedRequest !== undefined ? { unsavedRequest } : {}),
});

function translate(): Translate {
  return renderHook(() => useT()).result.current;
}

describe('a request no collection holds yet', () => {
  it('stands under no collection’s path', () => {
    expect(AT.path).toMatch(/^requests\/draft\/[^/]+req00001$/);
  });

  it.each(UNSAVED)('renamed, keeps its kind, its uid and its place (%s)', (_mode, unsaved) => {
    const renamed = unsavedRequestAs(unsaved, 'Checkout stream');

    expect(renamed.kind).toBe(unsaved.kind);
    expect(renamed.request).toEqual({ ...unsaved.request, name: 'Checkout stream' });
  });

  it.each(UNSAVED)('given a place, takes the path and the name it is saved under (%s)', (_mode, unsaved) => {
    const placed = unsavedRequestAs(unsaved, 'Checkout stream', 'requests/checkout-col00001/checkout-stream-req00001');

    expect(placed.request).toEqual({
      ...unsaved.request,
      name: 'Checkout stream',
      path: 'requests/checkout-col00001/checkout-stream-req00001',
    });
  });
});

describe('the tab of a request no collection holds yet', () => {
  it.each(UNSAVED)('is a tab not made yet, and says so in the breadcrumb (%s)', (mode, unsaved) => {
    const held = tab(mode, unsaved);

    expect(isUnsavedRequestTab(held)).toBe(true);
    expect(isCreateDraftMode(held)).toBe(true);
    expect(scratchLabelFor(held, translate())).toBe('Scratch Request');
  });

  it.each(UNSAVED)('is a saved request’s tab once it holds none (%s)', (mode) => {
    const saved = tab(mode);

    expect(isUnsavedRequestTab(saved)).toBe(false);
    expect(isCreateDraftMode(saved)).toBe(false);
    expect(scratchLabelFor(saved, translate())).toBeNull();
  });

  it('leaves an HTTP request’s new tab as it was', () => {
    expect(isCreateDraftMode(tab('request-create'))).toBe(true);
    expect(scratchLabelFor(tab('request-create'), translate())).toBe('Scratch Request');
  });
});
