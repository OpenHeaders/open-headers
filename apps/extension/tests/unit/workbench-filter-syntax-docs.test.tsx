// @vitest-environment jsdom
/**
 * The workbench's Filter Syntax pages — the read behind the filter box's
 * (i) card. A host with the Traffic Monitor (`liveNetwork`) lists them
 * in its Docs window as a last area of their own, and every filter box
 * under the workbench links to the page on its toggles; a host without
 * lists nothing and its boxes' cards show no link.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { FilterInput } from '@openheaders/ui/panel/components/FilterInput';
import { DEFAULT_TEXT_MATCH_CONFIG } from '@openheaders/ui/panel/data/text-match';
import { DocsNavProvider, useDocsNavState } from '@openheaders/ui/shared/docs/use-docs-nav';
import { DOC_AREAS, hostDocAreas } from '@openheaders/ui/workbench/components/docs/registry';
import WorkbenchFilterSyntaxDocs from '@openheaders/ui/workbench/components/shell/WorkbenchFilterSyntaxDocs';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

/** The page Docs was last asked to open — what the host's Docs window reads. */
function AskedPage() {
  const { place } = useDocsNavState();
  return <output data-testid="asked">{place.kind === 'page' ? place.docId : 'none'}</output>;
}

function Workbench() {
  return (
    <DocsNavProvider>
      <WorkbenchFilterSyntaxDocs>
        <FilterInput
          value=""
          onChange={() => undefined}
          config={DEFAULT_TEXT_MATCH_CONFIG}
          onConfigChange={() => undefined}
          hasError={false}
        />
        <AskedPage />
      </WorkbenchFilterSyntaxDocs>
    </DocsNavProvider>
  );
}

function openCard(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'About text matching' }));
  act(() => {
    vi.advanceTimersByTime(200);
  });
  const card = document.querySelector<HTMLElement>('.oh-info-popover');
  if (card === null) throw new Error('the (i) opened no card');
  return card;
}

const sectionIds = (): string[] =>
  hostDocAreas().flatMap((area) => area.groups.flatMap((group) => group.sections.map((section) => section.id)));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  unregisterCapability('liveNetwork');
});

describe('a host without the Traffic Monitor', () => {
  it('lists the workbench’s own pages alone', () => {
    expect(hostDocAreas()).toBe(DOC_AREAS);
    expect(sectionIds().filter((id) => id.startsWith('filter-syntax'))).toEqual([]);
  });

  it('shows no link in a filter box’s card', () => {
    render(<Workbench />);
    expect(openCard().querySelector('.oh-info-popover-header-link')).toBeNull();
  });
});

describe('a host with the Traffic Monitor', () => {
  beforeEach(() => {
    registerCapability('liveNetwork', () => true);
  });

  it('lists the Filter Syntax pages as a last area of their own, and leaves every other page where it was', () => {
    const areas = hostDocAreas();
    expect(areas.at(-1)?.id).toBe('filter-syntax');
    expect(sectionIds().filter((id) => id.startsWith('filter-syntax'))).toEqual([
      'filter-syntax-text',
      'filter-syntax-properties',
      'filter-syntax-toggles',
      'filter-syntax-other-inputs',
    ]);
    expect(areas.slice(0, -1)).toEqual(DOC_AREAS);
  });

  it('opens Docs on the Match toggles page from a filter box’s card', () => {
    render(<Workbench />);
    expect(screen.getByTestId('asked').textContent).toBe('none');
    const link = openCard().querySelector<HTMLButtonElement>('.oh-info-popover-header-link');
    expect(link?.textContent).toBe('More information');
    if (link) fireEvent.click(link);
    expect(screen.getByTestId('asked').textContent).toBe('filter-syntax-toggles');
  });
});
