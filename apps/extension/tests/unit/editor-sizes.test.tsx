// @vitest-environment jsdom
/**
 * The request editor's sizes have one source (`editor-sizes`): a size
 * step. A surface that asks for none draws at the regular step, the
 * numbers the grid and its fields were first written with; a host that
 * mounts the provider gets the grid, the fields and the component theme
 * at its step, whatever the app's own density.
 */

import { EditorSizesProvider } from '@openheaders/ui/workbench/components/editor-sizes/EditorSizesProvider';
import { buildEditorTheme } from '@openheaders/ui/workbench/components/editor-sizes/editor-theme';
import { EDITOR_SIZE_STEPS } from '@openheaders/ui/workbench/components/editor-sizes/steps';
import KeyValueTable, { makeKvRow } from '@openheaders/ui/workbench/components/request-editor/KeyValueTable';
import { TEMPLATE_INPUT_LINE_HEIGHT, TemplateInput } from '@openheaders/ui/workbench/components/template-input';
// Side-effect import — TemplateInput reads workbench settings via
// useSyncExternalStore.
import '@openheaders/ui/workbench/settings/schema';
import { cleanup, render } from '@testing-library/react';
import { ConfigProvider, theme } from 'antd';
import type React from 'react';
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

const ROWS = [makeKvRow({ key: 'Accept', value: 'application/json' })];

/** The drawn sizes of the first user row of a key/value grid. */
function drawnGrid(container: HTMLElement) {
  const row = container.querySelector<HTMLElement>('.editable-grid-row');
  const handle = row?.querySelector<HTMLElement>('.editable-grid-drag-handle');
  const cell = row?.querySelector<HTMLElement>('.oh-template-input-editable');
  const check = row?.querySelector<HTMLInputElement>('input[type="checkbox"]');
  const header = container.querySelector<HTMLElement>('.editable-grid-header');
  return {
    rowLine: handle?.style.minHeight,
    cellLine: cell?.style.minHeight,
    cellText: cell?.style.fontSize,
    cellPadding: cell?.style.paddingTop,
    check: check?.style.width,
    headerText: header?.style.fontSize,
  };
}

function renderGrid(wrap: (grid: React.ReactElement) => React.ReactElement = (grid) => grid) {
  return render(wrap(<KeyValueTable rows={ROWS} onChange={vi.fn()} />));
}

/** The padding that centres one line of a cell's text in its row. */
const centred = (row: number, text: number): string => `${(row - text * TEMPLATE_INPUT_LINE_HEIGHT) / 2}px`;

describe('editor sizes — the steps', () => {
  it('the regular step is the editor as it was first drawn', () => {
    expect(EDITOR_SIZE_STEPS.regular).toEqual({
      step: 'regular',
      theme: null,
      field: 'middle',
      control: 24,
      cellText: 12,
      row: 32,
      cellPadding: 4,
      bandPadding: 6,
      headerAction: 20,
      headerActionText: 11,
      headerActionPadding: 3,
      rowAction: 20,
      check: 14,
    });
  });

  it('the compact step is the side tree: 12px text in 24px rows; the dense step the DevTools pane: 11px in 20px', () => {
    expect(EDITOR_SIZE_STEPS.compact).toMatchObject({ cellText: 12, row: 24, control: 24, field: 'small' });
    expect(EDITOR_SIZE_STEPS.compact.theme?.text).toBe(12);
    expect(EDITOR_SIZE_STEPS.dense).toMatchObject({ cellText: 11, row: 20, control: 20, field: 'small' });
    expect(EDITOR_SIZE_STEPS.dense.theme?.text).toBe(11);
  });
});

describe('editor sizes — the component theme of a step', () => {
  it('leaves the app its own theme at the regular step', () => {
    expect(buildEditorTheme(EDITOR_SIZE_STEPS.regular, 1, theme.defaultAlgorithm)).toBeNull();
  });

  it('sets the text, the small control and the tab bar of a step, on the algorithm it is handed', () => {
    expect(buildEditorTheme(EDITOR_SIZE_STEPS.compact, 1, theme.darkAlgorithm)).toEqual({
      algorithm: theme.darkAlgorithm,
      token: { fontSize: 12, controlHeightSM: 24 },
      components: {
        Tabs: { horizontalItemPaddingSM: '5px 0', horizontalItemGutter: 22 },
        Radio: { radioSize: 16, dotSize: 8 },
      },
    });
    expect(buildEditorTheme(EDITOR_SIZE_STEPS.dense, 1, theme.defaultAlgorithm)?.token).toEqual({
      fontSize: 11,
      controlHeightSM: 20,
    });
  });

  it("scales a step's text by the app's UI scale", () => {
    expect(buildEditorTheme(EDITOR_SIZE_STEPS.compact, 1.25, theme.defaultAlgorithm)?.token?.fontSize).toBe(15);
    expect(buildEditorTheme(EDITOR_SIZE_STEPS.dense, 0.9, theme.defaultAlgorithm)?.token?.fontSize).toBe(10);
  });
});

describe('editor sizes — what a host draws', () => {
  it('a grid no host sized draws its regular row: 12px cells in a 32px line', () => {
    const { container } = renderGrid();
    expect(drawnGrid(container)).toEqual({
      rowLine: '32px',
      cellLine: '32px',
      cellText: '12px',
      cellPadding: centred(32, 12),
      check: '14px',
      headerText: '12px',
    });
  });

  it('a grid in a compact editor draws 12px cells in a 24px line', () => {
    const { container } = renderGrid((grid) => <EditorSizesProvider step="compact">{grid}</EditorSizesProvider>);
    expect(drawnGrid(container)).toEqual({
      rowLine: '24px',
      cellLine: '24px',
      cellText: '12px',
      cellPadding: centred(24, 12),
      check: '14px',
      headerText: '12px',
    });
  });

  it('a grid in a dense editor draws 11px cells in a 20px line, its tick box 12px', () => {
    const { container } = renderGrid((grid) => <EditorSizesProvider step="dense">{grid}</EditorSizesProvider>);
    expect(drawnGrid(container)).toEqual({
      rowLine: '20px',
      cellLine: '20px',
      cellText: '11px',
      cellPadding: centred(20, 11),
      check: '12px',
      headerText: '11px',
    });
  });

  it('a field that names no size is a middle one alone and a small one inside a step', () => {
    const field = (container: HTMLElement) => container.querySelector<HTMLElement>('.oh-template-input-editable');
    const alone = render(<TemplateInput value="" onChange={vi.fn()} />);
    expect(field(alone.container)?.style.minHeight).toBe('32px');
    expect(field(alone.container)?.style.fontSize).toBe('14px');
    cleanup();

    const dense = render(
      <EditorSizesProvider step="dense">
        <TemplateInput value="" onChange={vi.fn()} />
      </EditorSizesProvider>,
    );
    expect(field(dense.container)?.style.minHeight).toBe('20px');
    expect(field(dense.container)?.style.fontSize).toBe('11px');
    cleanup();

    const named = render(
      <EditorSizesProvider step="dense">
        <TemplateInput value="" onChange={vi.fn()} size="large" />
      </EditorSizesProvider>,
    );
    expect(field(named.container)?.style.minHeight).toBe('40px');
  });
});

describe("editor sizes — under the app's own density", () => {
  /** Says the theme's text and small control where it is mounted. */
  const Probe: React.FC = () => {
    const { token } = theme.useToken();
    return <span data-testid="probe">{`${token.fontSize}/${token.controlHeightSM}`}</span>;
  };
  const DENSE_APP = { algorithm: [theme.defaultAlgorithm, theme.compactAlgorithm] };
  const said = (ui: React.ReactElement): string | null =>
    render(<ConfigProvider theme={DENSE_APP}>{ui}</ConfigProvider>).getByTestId('probe').textContent;

  it("the app's Density: Compact shrinks what no host sized", () => {
    expect(said(<Probe />)).toBe('12/21');
  });

  it('a step keeps its own text and control under it', () => {
    expect(
      said(
        <EditorSizesProvider step="compact">
          <Probe />
        </EditorSizesProvider>,
      ),
    ).toBe('12/24');
    cleanup();
    expect(
      said(
        <EditorSizesProvider step="dense">
          <Probe />
        </EditorSizesProvider>,
      ),
    ).toBe('11/20');
  });
});
