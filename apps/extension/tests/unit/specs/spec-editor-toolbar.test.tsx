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
  return { find: vi.fn(), replace: vi.fn(), format: vi.fn(), text: () => '' };
}

function renderToolbar(overrides: Partial<React.ComponentProps<typeof SpecEditorToolbar>> = {}) {
  const target = makeTarget();
  const onWrapChange = vi.fn();
  const onGoToSymbol = vi.fn();
  const onConvert = vi.fn();
  const onUpgrade = vi.fn();
  const view = render(
    <SpecEditorToolbar
      formatLabel="OpenAPI 3.1"
      upgradeTo={null}
      onUpgrade={onUpgrade}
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
  return { view, target, onWrapChange, onGoToSymbol, onConvert, onUpgrade };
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
  it('shows the format as its tab says it, as a mark, and what the text is written in on the picker', () => {
    renderToolbar({ formatLabel: 'OpenAPI 3.2' });
    expect(screen.getByTestId('spec-format').textContent).toBe('OpenAPI 3.2');
    expect(screen.getByTestId('spec-syntax').tagName).toBe('BUTTON');
    expect(screen.getByTestId('spec-syntax-label').textContent).toBe('YAML');
  });

  it('a root whose syntax is its file’s keeps the plain mark', () => {
    renderToolbar({ formatLabel: 'Protobuf 3', syntaxLabel: 'PROTO', syntax: null, language: 'protobuf' });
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

  it('the format is a plain mark on a text no upgrade is offered for, at the picker’s size as the syntax mark is', () => {
    renderToolbar({ formatLabel: 'Protobuf 3', syntaxLabel: 'PROTO', syntax: null, language: 'protobuf' });
    const format = screen.getByTestId('spec-format');
    const syntax = screen.getByTestId('spec-syntax');
    expect(format.tagName).not.toBe('BUTTON');
    expect(format.style.height).not.toBe('');
    expect(format.style.height).toBe(syntax.style.height);
    expect(format.style.fontSize).toBe('12px');
    expect(syntax.style.fontSize).toBe('12px');
  });

  it('the format is a picker on a text that can be upgraded: what the text is, marked, over the upgrade', async () => {
    const { onUpgrade } = renderToolbar({ formatLabel: 'OpenAPI 2.0', upgradeTo: 'OpenAPI 3.1' });
    const format = screen.getByTestId('spec-format');
    expect(format.tagName).toBe('BUTTON');
    expect(screen.getByTestId('spec-format-label').textContent).toBe('OpenAPI 2.0');
    fireEvent.click(format);
    await waitFor(() => expect(document.querySelector('.ant-dropdown-menu')).not.toBeNull());
    expect(pickerRows()).toEqual([
      { name: 'OpenAPI 2.0', current: true },
      { name: 'Upgrade to OpenAPI 3.1', current: false },
    ]);
    fireEvent.click(screen.getByRole('menuitem', { name: 'OpenAPI 2.0' }));
    expect(onUpgrade).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Upgrade to OpenAPI 3.1' }));
    expect(onUpgrade).toHaveBeenCalledTimes(1);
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

  it('a row that goes while its check stands takes the check’s timer with it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const set = vi.spyOn(window, 'setTimeout');
    const cleared = vi.spyOn(window, 'clearTimeout');
    try {
      renderToolbar();
      const copy = screen.getByTestId('spec-copy');
      fireEvent.click(copy);
      await waitFor(() => expect(copy.querySelector('.anticon-check')).not.toBeNull());
      const beat = set.mock.results[set.mock.calls.findIndex(([, delay]) => delay === 1500)];
      expect(beat?.type).toBe('return');
      cleanup();
      expect(cleared).toHaveBeenCalledWith(beat?.value);
    } finally {
      set.mockRestore();
      cleared.mockRestore();
    }
  });
});
