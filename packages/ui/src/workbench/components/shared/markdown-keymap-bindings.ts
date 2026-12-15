/**
 * The markdown editor's own keys — bold, italic, link — as bindings of
 * the page's keymap. Declared on the editor as a field, they are asked
 * ahead of the page's: inside it the chord writes markdown, as in every
 * markdown field, whatever the page binds to the same chord.
 */

import type { KeymapBinding } from '@openheaders/ui/shared/keyboard';
import { insertLink, type MarkdownEditor, toggleWrap } from './markdown-commands';

export function markdownKeymapBindings(editor: () => MarkdownEditor | null): KeymapBinding[] {
  const binding = (chord: string, command: (target: MarkdownEditor) => void): KeymapBinding => ({
    chord: () => chord,
    when: () => editor() !== null,
    run: () => {
      const target = editor();
      if (target) command(target);
    },
  });
  return [
    binding('mod+b', (target) => toggleWrap(target, '**', 'bold')),
    binding('mod+i', (target) => toggleWrap(target, '*', 'italic')),
    binding('mod+k', insertLink),
  ];
}
