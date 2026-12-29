// @vitest-environment jsdom
/**
 * The sidebar SPECS header's `+` menu: one row per starter text, read
 * as the sidebar row it makes — the format's mark (its word and
 * version), its name, and at the row's end the kind it feeds
 * (HTTP / gRPC / WS / MQTT / GQL). AsyncAPI feeds two kinds, so each of
 * its versions has two rows; rows of one spec type stand together, the
 * newest version first, set off from the other types by a divider. Each
 * row creates its own starter's spec.
 */

import SpecsSection from '@openheaders/ui/workbench/components/sidebar/SpecsSection';
import {
  ASYNCAPI_31_WEBSOCKET_SCAFFOLD,
  PROTO_EDITION_2023_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { ASYNCAPI_26_MQTT_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold-asyncapi-26';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sectionList } from '../helpers/section-list';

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
  it('offers one row per starter — mark, name, kind — a spec type’s versions together and set off, and creates from that starter', async () => {
    const createNewSpec = vi.fn(async () => undefined);
    render(
      <SpecsSection
        sectionsExpanded={{ specs: true }}
        toggleSection={() => undefined}
        createNewSpec={createNewSpec}
        rows={[]}
        list={sectionList()}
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
      [['OAS', '3.2'], 'OpenAPI 3.2', 'HTTP'],
      [['OAS', '3.1'], 'OpenAPI 3.1', 'HTTP'],
      [['OAS', '3.0'], 'OpenAPI 3.0', 'HTTP'],
      [['OAS', '2.0'], 'OpenAPI 2.0', 'HTTP'],
      '—',
      [['PROTO', '2023'], 'Protobuf Edition 2023', 'gRPC'],
      [['PROTO', '3'], 'Protobuf 3', 'gRPC'],
      [['PROTO', '2'], 'Protobuf 2', 'gRPC'],
      '—',
      [['ASYNC', '3.1'], 'AsyncAPI 3.1', 'WS'],
      [['ASYNC', '3.1'], 'AsyncAPI 3.1', 'MQTT'],
      [['ASYNC', '3.0'], 'AsyncAPI 3.0', 'WS'],
      [['ASYNC', '3.0'], 'AsyncAPI 3.0', 'MQTT'],
      [['ASYNC', '2.6'], 'AsyncAPI 2.6', 'WS'],
      [['ASYNC', '2.6'], 'AsyncAPI 2.6', 'MQTT'],
      '—',
      [['GQL'], 'GraphQL', 'GQL'],
    ]);
    expect(items[7].querySelector('.ant-dropdown-menu-item-extra span')?.getAttribute('title')).toBe('WebSocket');
    fireEvent.click(items[12]);
    expect(createNewSpec).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'mqtt', format: 'asyncapi', content: ASYNCAPI_26_MQTT_SCAFFOLD }),
    );
    fireEvent.click(items[7]);
    expect(createNewSpec).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'websocket', format: 'asyncapi', content: ASYNCAPI_31_WEBSOCKET_SCAFFOLD }),
    );
    fireEvent.click(items[4]);
    expect(createNewSpec).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'grpc', format: 'protobuf', content: PROTO_EDITION_2023_SCAFFOLD }),
    );
  });
});
