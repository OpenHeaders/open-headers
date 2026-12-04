// @vitest-environment jsdom
/**
 * The sidebar SPECS header's `+` menu: one row per request kind a spec
 * feeds (HTTP / gRPC / WS / MQTT / GQL), led by the same code badge the
 * New Request menu teaches — the menu reads as a mapping, not a
 * glossary of spec formats. AsyncAPI feeds two kinds, so it has two
 * rows, and each row creates its own kind's spec.
 */

import SpecsSection from '@openheaders/ui/workbench/components/sidebar/SpecsSection';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

afterEach(() => {
  cleanup();
});

describe('specs section create menu', () => {
  it('offers one row per request kind, led by its badge, and creates that kind', async () => {
    const createNewSpec = vi.fn(async () => undefined);
    render(
      <SpecsSection
        sectionsExpanded={{ specs: true }}
        toggleSection={() => undefined}
        createNewSpec={createNewSpec}
        rulesFileNode={null}
        specNodes={[]}
        renderTreeNodeRow={() => <span />}
        renderNodes={() => null}
      />,
    );
    fireEvent.click(screen.getByTestId('sidebar-create-spec'));
    const items = await screen.findAllByRole('menuitem');
    const rows = items.map((el) => (el.textContent ?? '').replace(/\s+/g, ' ').trim());
    expect(rows).toEqual(['HTTPOpenAPI 3.1', 'gRPCProtobuf 3', 'WSAsyncAPI 3.0', 'MQTTAsyncAPI 3.0', 'GQLGraphQL']);
    fireEvent.click(items[3]);
    expect(createNewSpec).toHaveBeenCalledWith('mqtt');
  });
});
