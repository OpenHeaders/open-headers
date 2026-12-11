// @vitest-environment jsdom
/**
 * CodeEditorActions — the Find / Replace / Format / Copy cluster: names
 * ride every toolbar row by default and only the corner overlay drops
 * them; Format stays live for a language without a formatter (the
 * editor resolves the click); a buffer that can be typed in carries
 * Find, Replace and Format, and one that is only read Find and Copy of
 * its whole text — unless its host says its own row copies; a small
 * value shown in place has Copy alone.
 */

import CodeEditorActions, {
  type CodeEditorActionsTarget,
} from '@openheaders/ui/workbench/components/shared/CodeEditorActions';
// Registers the keyboard.* settings the cluster's shortcut hints read.
import '@openheaders/ui/workbench/settings/schema/keyboard';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const WHOLE_TEXT = '{\n  "type": "object"\n}';

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function target(): { ref: React.RefObject<CodeEditorActionsTarget>; actions: CodeEditorActionsTarget } {
  const actions = { find: vi.fn(), replace: vi.fn(), format: vi.fn(), text: () => WHOLE_TEXT };
  return { ref: { current: actions }, actions };
}

describe('CodeEditorActions', () => {
  it('shows icon + name for Find, Replace and Format on a formattable language', () => {
    const { ref, actions } = target();
    render(<CodeEditorActions target={ref} language="json" />);
    expect(screen.getByTestId('code-editor-find').textContent).toBe('Find');
    expect(screen.getByTestId('code-editor-replace').textContent).toBe('Replace');
    const format = screen.getByTestId('code-editor-format') as HTMLButtonElement;
    expect(format.textContent).toBe('Format');
    expect(format.disabled).toBe(false);
    fireEvent.click(format);
    expect(actions.format).toHaveBeenCalledTimes(1);
  });

  it('keeps Format live for a language without a formatter — the editor resolves the click', () => {
    const { ref, actions } = target();
    render(<CodeEditorActions target={ref} language="text" />);
    const format = screen.getByTestId('code-editor-format') as HTMLButtonElement;
    expect(format.disabled).toBe(false);
    fireEvent.click(format);
    expect(actions.format).toHaveBeenCalledTimes(1);
  });

  it('drops the names only in the icons-only corner form', () => {
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" iconsOnly />);
    expect(screen.getByTestId('code-editor-find').textContent).toBe('');
    expect(screen.getByTestId('code-editor-find').getAttribute('aria-label')).toBe('Find');
  });

  it('carries no Copy on a buffer that can be typed in', () => {
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" />);
    expect(screen.queryByTestId('code-editor-copy')).toBeNull();
  });

  it('carries Find and Copy on a read-only buffer, Copy last', () => {
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" readOnly />);
    expect(screen.queryByTestId('code-editor-replace')).toBeNull();
    expect(screen.queryByTestId('code-editor-format')).toBeNull();
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('data-testid'))).toEqual([
      'code-editor-find',
      'code-editor-copy',
    ]);
    expect(screen.getByTestId('code-editor-copy').textContent).toBe('Copy');
  });

  it('copies the buffer’s whole text, and the mark is a tick for a moment after', async () => {
    vi.useFakeTimers();
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" readOnly iconsOnly />);
    const copy = screen.getByTestId('code-editor-copy');
    // The corner form: the mark alone, its name said to a reader.
    expect(copy.textContent).toBe('');
    expect(copy.getAttribute('aria-label')).toBe('Copy');
    expect(copy.getAttribute('data-copied')).toBe('false');
    await act(async () => {
      fireEvent.click(copy);
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(WHOLE_TEXT);
    expect(copy.getAttribute('data-copied')).toBe('true');
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(copy.getAttribute('data-copied')).toBe('false');
  });

  it('copies nothing while no buffer is mounted', () => {
    render(<CodeEditorActions target={{ current: null }} language="json" readOnly />);
    fireEvent.click(screen.getByTestId('code-editor-copy'));
    expect(writeText).not.toHaveBeenCalled();
  });

  it('brings no Copy to a read-only host whose own row copies', () => {
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" readOnly copy={false} />);
    expect(screen.getByTestId('code-editor-find')).toBeTruthy();
    expect(screen.queryByTestId('code-editor-copy')).toBeNull();
  });

  it('is Copy alone for a small value shown in place, typed in or only read', () => {
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" copyAlone iconsOnly />);
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('data-testid'))).toEqual([
      'code-editor-copy',
    ]);
    cleanup();
    render(<CodeEditorActions target={ref} language="json" readOnly copyAlone iconsOnly />);
    expect(screen.getAllByRole('button').map((button) => button.getAttribute('data-testid'))).toEqual([
      'code-editor-copy',
    ]);
  });

  it('rests with the cluster where the host shows no buffer', () => {
    const { ref } = target();
    render(<CodeEditorActions target={ref} language="json" readOnly disabled />);
    expect((screen.getByTestId('code-editor-copy') as HTMLButtonElement).disabled).toBe(true);
  });
});
