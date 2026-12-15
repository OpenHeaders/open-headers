/**
 * The markdown editor's own keys as bindings of the page's keymap:
 * bold, italic and link, each writing markdown around the selection.
 */

import { markdownKeymapBindings } from '@openheaders/ui/workbench/components/shared/markdown-keymap-bindings';
import type * as monaco from 'monaco-editor';
import { describe, expect, it, vi } from 'vitest';

/** A one-line buffer with nothing selected, caret at its start. */
function fakeEditor() {
  const executeEdits = vi.fn();
  const position = { lineNumber: 1, column: 1 };
  const api = {
    getModel: () => ({
      getValueInRange: () => '',
      getOffsetAt: () => 0,
      getPositionAt: () => position,
    }),
    getSelection: () => ({ startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 }),
    executeEdits,
    setSelection: vi.fn(),
    focus: vi.fn(),
  };
  return { editor: api as unknown as monaco.editor.ICodeEditor, executeEdits };
}

function written(executeEdits: ReturnType<typeof vi.fn>): string[] {
  return executeEdits.mock.calls.map(([, edits]) => edits[0].text);
}

describe('the markdown editor’s keys', () => {
  it('are bold, italic and link, on the chords every markdown field has', () => {
    const { editor } = fakeEditor();

    expect(markdownKeymapBindings(() => editor).map((binding) => binding.chord())).toEqual(['mod+b', 'mod+i', 'mod+k']);
  });

  it('write markdown into the editor they are declared for', () => {
    const { editor, executeEdits } = fakeEditor();

    for (const binding of markdownKeymapBindings(() => editor)) binding.run();

    expect(written(executeEdits)).toEqual(['**bold**', '*italic*', '[link text](url)']);
  });

  it('are not live before the editor is mounted', () => {
    const bindings = markdownKeymapBindings(() => null);

    expect(bindings.map((binding) => binding.when?.())).toEqual([false, false, false]);
    expect(() => {
      for (const binding of bindings) binding.run();
    }).not.toThrow();
  });
});
