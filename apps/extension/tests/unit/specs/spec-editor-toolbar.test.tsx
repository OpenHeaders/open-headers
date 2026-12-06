// @vitest-environment jsdom
/**
 * SpecEditorToolbar — the row between a spec tab's header and its
 * text: the format mark and the syntax picker (a plain mark on a root
 * whose syntax is its file's), then Go to symbol, Find / Replace /
 * Format, the Editor menu and Copy, each an icon and a name, driving
 * the editor from outside.
 */

import '@openheaders/ui/workbench/settings/schema/keyboard';
import '@openheaders/ui/workbench/settings/schema/editor';
import type { CodeEditorActionsTarget } from '@openheaders/ui/workbench/components/shared/CodeEditorActions';
import SpecEditorToolbar from '@openheaders/ui/workbench/components/specs/SpecEditorToolbar';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

afterEach(cleanup);

function makeTarget(): CodeEditorActionsTarget {
  return { find: vi.fn(), replace: vi.fn(), format: vi.fn() };
}

function renderToolbar(overrides: Partial<React.ComponentProps<typeof SpecEditorToolbar>> = {}) {
  const target = makeTarget();
  const onWrapChange = vi.fn();
  const onGoToSymbol = vi.fn();
  const onConvert = vi.fn();
  const view = render(
    <SpecEditorToolbar
      format="openapi-3.1"
      syntaxLabel="YAML"
      syntax="yaml"
      onConvert={onConvert}
      language="yaml"
      actionsTarget={{ current: target }}
      wrap={false}
      onWrapChange={onWrapChange}
      getText={() => 'openapi: 3.1.0\n'}
      onGoToSymbol={onGoToSymbol}
      {...overrides}
    />,
  );
  return { view, target, onWrapChange, onGoToSymbol, onConvert };
}

/** The picker's rows — the glyph's own letters (the SVG's text, a prefix) stripped. */
const pickerRows = (): Array<{ name: string; current: boolean }> =>
  Array.from(document.querySelectorAll('.ant-dropdown-menu-item')).map((row) => ({
    name: (row.textContent ?? '').slice(row.querySelector('svg')?.textContent?.length ?? 0),
    current: row.classList.contains('ant-dropdown-menu-item-selected'),
  }));

async function openSyntaxPicker(): Promise<void> {
  fireEvent.click(screen.getByTestId('spec-syntax'));
  await waitFor(() => expect(document.querySelector('.ant-dropdown-menu')).not.toBeNull());
}

describe('SpecEditorToolbar', () => {
  it('shows the format as a mark and what the text is written in on the picker', () => {
    renderToolbar();
    expect(screen.getByTestId('spec-format').textContent).toBe('OpenAPI 3.1');
    expect(screen.getByTestId('spec-syntax').tagName).toBe('BUTTON');
    expect(screen.getByTestId('spec-syntax-label').textContent).toBe('YAML');
  });

  it('holds a strip it is given in place of the text’s buttons, and keeps the marks', () => {
    renderToolbar({ format: 'asyncapi', strip: <span data-testid="the-strip">Servers</span> });
    expect(screen.getByTestId('the-strip').textContent).toBe('Servers');
    expect(screen.getByTestId('spec-format').textContent).toBe('AsyncAPI 3.0');
    expect(screen.getByTestId('spec-syntax-label').textContent).toBe('YAML');
    expect(screen.queryByTestId('spec-toolbar-buttons')).toBeNull();
    expect(screen.queryByTestId('spec-go-to-symbol')).toBeNull();
  });

  it('a root whose syntax is its file’s keeps the plain mark', () => {
    renderToolbar({ format: 'protobuf', syntaxLabel: 'PROTO', syntax: null, language: 'protobuf' });
    const mark = screen.getByTestId('spec-syntax');
    expect(mark.tagName).not.toBe('BUTTON');
    expect(mark.textContent).toBe('PROTO');
  });

  it('the picker lists YAML and JSON, the current one marked; picking the other asks for the conversion', async () => {
    const { onConvert } = renderToolbar({ syntax: 'json' });
    expect(screen.getByTestId('spec-syntax-label').textContent).toBe('JSON');
    await openSyntaxPicker();
    expect(pickerRows()).toEqual([
      { name: 'YAML', current: false },
      { name: 'JSON', current: true },
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'YAML' }));
    expect(onConvert).toHaveBeenCalledTimes(1);
    expect(onConvert).toHaveBeenCalledWith('yaml');
  });

  it('picking the syntax the text already is asks for nothing', async () => {
    const { onConvert } = renderToolbar();
    await openSyntaxPicker();
    fireEvent.click(screen.getByRole('menuitem', { name: 'YAML' }));
    expect(onConvert).not.toHaveBeenCalled();
  });

  it('names every button beside its icon', () => {
    renderToolbar();
    const names = Array.from(screen.getByTestId('spec-toolbar-buttons').querySelectorAll('button')).map((button) => ({
      name: button.textContent,
      icon: button.querySelector('.anticon') !== null,
    }));
    expect(names).toEqual([
      { name: 'Go to symbol', icon: true },
      { name: 'Find', icon: true },
      { name: 'Replace', icon: true },
      { name: 'Format', icon: true },
      { name: 'Editor', icon: true },
      { name: 'Copy', icon: true },
    ]);
  });

  it('runs the editor through its action surface', () => {
    const { target } = renderToolbar();
    fireEvent.click(screen.getByTestId('code-editor-find'));
    fireEvent.click(screen.getByTestId('code-editor-replace'));
    fireEvent.click(screen.getByTestId('code-editor-format'));
    expect(target.find).toHaveBeenCalledTimes(1);
    expect(target.replace).toHaveBeenCalledTimes(1);
    expect(target.format).toHaveBeenCalledTimes(1);
  });

  it('asks for the list of parts from Go to symbol', () => {
    const { onGoToSymbol } = renderToolbar();
    fireEvent.click(screen.getByTestId('spec-go-to-symbol'));
    expect(onGoToSymbol).toHaveBeenCalledTimes(1);
  });

  it('toggles Wrap from the Editor menu', async () => {
    const { onWrapChange } = renderToolbar();
    fireEvent.click(screen.getByTestId('spec-editor-menu'));
    fireEvent.click(await screen.findByText('Wrap'));
    expect(onWrapChange).toHaveBeenCalledWith(true);
  });

  it('copies the text as it stands and shows the check', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    let text = 'openapi: 3.1.0\n';
    renderToolbar({ getText: () => text });
    text = 'openapi: 3.1.1\n';
    const copy = screen.getByTestId('spec-copy');
    expect(copy.querySelector('.anticon-copy')).not.toBeNull();
    fireEvent.click(copy);
    expect(writeText).toHaveBeenCalledWith('openapi: 3.1.1\n');
    await waitFor(() => expect(copy.querySelector('.anticon-check')).not.toBeNull());
  });
});
