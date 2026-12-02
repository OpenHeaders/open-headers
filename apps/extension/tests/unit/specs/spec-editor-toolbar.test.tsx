// @vitest-environment jsdom
/**
 * SpecEditorToolbar — the row between a spec tab's header and its
 * text: the two marks, then Go to symbol, Find / Replace / Format, the
 * Editor menu and Copy, each an icon and a name, driving the editor
 * from outside.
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
  const view = render(
    <SpecEditorToolbar
      format="openapi-3.1"
      syntaxLabel="YAML"
      language="yaml"
      actionsTarget={{ current: target }}
      wrap={false}
      onWrapChange={onWrapChange}
      getText={() => 'openapi: 3.1.0\n'}
      onGoToSymbol={onGoToSymbol}
      {...overrides}
    />,
  );
  return { view, target, onWrapChange, onGoToSymbol };
}

describe('SpecEditorToolbar', () => {
  it('shows the format and the syntax as marks', () => {
    renderToolbar();
    expect(screen.getByTestId('spec-format').textContent).toBe('OpenAPI 3.1');
    expect(screen.getByTestId('spec-syntax').textContent).toBe('YAML');
  });

  it('names every button beside its icon', () => {
    renderToolbar();
    const names = Array.from(screen.getByTestId('spec-toolbar').querySelectorAll('button')).map((button) => ({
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
