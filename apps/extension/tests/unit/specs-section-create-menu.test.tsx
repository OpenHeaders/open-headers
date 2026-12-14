// @vitest-environment jsdom
/**
 * The sidebar SPECS header's `+` menu: one row per request kind a spec
 * feeds, read as the sidebar row it makes — the format's mark (its word
 * and version), its name, and at the row's end the kind it feeds
 * (HTTP / gRPC / WS / MQTT / GQL). AsyncAPI feeds two kinds, so it has
 * two rows; rows of one spec type stand together, set off from the
 * other types by a divider. Each row creates its own kind's spec.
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
  it('offers one row per request kind — mark, name, kind — with a spec type’s rows set off, and creates that kind', async () => {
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
    const rows = [...(items[0].parentElement?.children ?? [])].map((row) => {
      if (row.getAttribute('role') === 'separator') return '—';
      const mark = row.querySelector('[data-testid="spec-format-tag"]');
      const feeds = row.querySelector('.ant-dropdown-menu-item-extra');
      const name = feeds?.previousSibling;
      return [[...(mark?.children ?? [])].map((part) => part.textContent), name?.textContent, feeds?.textContent];
    });
    expect(rows).toEqual([
      [['OAS', '3.1'], 'OpenAPI 3.1', 'HTTP'],
      [['PROTO', '3'], 'Protobuf 3', 'gRPC'],
      '—',
      [['ASYNC', '3.0'], 'AsyncAPI 3.0', 'WS'],
      [['ASYNC', '3.0'], 'AsyncAPI 3.0', 'MQTT'],
      '—',
      [['GQL'], 'GraphQL', 'GQL'],
    ]);
    expect(items[2].querySelector('.ant-dropdown-menu-item-extra span')?.getAttribute('title')).toBe('WebSocket');
    fireEvent.click(items[3]);
    expect(createNewSpec).toHaveBeenCalledWith('mqtt');
  });
});
