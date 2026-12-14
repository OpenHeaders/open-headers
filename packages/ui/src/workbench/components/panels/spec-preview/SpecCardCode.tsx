/**
 * SpecCardCode — a part's own lines of the text as the code they are,
 * in the app's own code view: coloured by the syntax they are written
 * in — a text as a call carries it in none — numbered as the editor's
 * settings say, and read only. Its letters
 * are the card's own, smaller than a buffer's (`spec-card-sizes`), and
 * a line longer than the view is wrapped, whatever the editor's own
 * settings: the view is a value read in a card, in the room the card
 * has, and no text scrolled sideways. The
 * view is as tall as its lines up to seventeen of them; a longer text
 * scrolls inside it (`useSpecCodeFit`, which a host's own box of the
 * same lines is sized and fitted by too).
 *
 * What a host stands in the box's corner — what takes an example out —
 * stands there beside the view's own Copy (`corner`).
 */

import type React from 'react';
import { useCallback, useState } from 'react';
import CodeEditor from '../../shared/CodeEditor';
import type { SpecCardCodeSyntax } from '../../specs/spec-card';
import { type SpecCodeSize, useSpecCodeSize } from './spec-card-sizes';

/** The lines the view shows before its text scrolls inside it. */
const MOST_LINES = 17;

type CodeEditorMount = NonNullable<React.ComponentProps<typeof CodeEditor>['onEditorMount']>;

/**
 * How a code view of a text stands in a card: in the card's own letters
 * of code, and as tall as its lines, up to the most a card shows. The
 * view knows what its lines take, wrapped ones too: it is fitted to
 * that at every change of it, once it has mounted; until then a line is
 * taken to be as high as the card says one is.
 */
export function useSpecCodeFit(text: string): { height: number; onMount: CodeEditorMount; textSize: SpecCodeSize } {
  const textSize = useSpecCodeSize();
  const [height, setHeight] = useState(() => Math.min(MOST_LINES, text.split('\n').length) * textSize.lineHeight);
  const onMount = useCallback<CodeEditorMount>((editor, monacoApi) => {
    const fit = () => {
      const most = MOST_LINES * editor.getOption(monacoApi.editor.EditorOption.lineHeight);
      setHeight(Math.min(editor.getContentHeight(), most));
    };
    fit();
    editor.onDidContentSizeChange(fit);
  }, []);
  return { height, onMount, textSize };
}

interface SpecCardCodeProps {
  text: string;
  syntax: SpecCardCodeSyntax;
  /** What a host stands in the box's corner, beside Copy; nothing where it stands none. */
  corner?: React.ReactNode;
}

const SpecCardCode: React.FC<SpecCardCodeProps> = ({ text, syntax, corner = null }) => {
  const { height, onMount, textSize } = useSpecCodeFit(text);
  return (
    <div style={{ marginTop: 4, fontWeight: 400 }} data-testid="spec-card-code" data-syntax={syntax}>
      <CodeEditor
        value={text}
        language={syntax}
        readOnly
        variableAutoComplete={false}
        minHeight={height}
        onEditorMount={onMount}
        wordWrapOverride="on"
        textSizeOverride={textSize}
        cornerExtra={corner}
      />
    </div>
  );
};

export default SpecCardCode;
