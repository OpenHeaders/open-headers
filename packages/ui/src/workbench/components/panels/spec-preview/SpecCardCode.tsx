/**
 * SpecCardCode — a part's own lines of the text as the code they are,
 * in the app's own code view: coloured by the syntax they are written
 * in, numbered and set as the editor's settings say, and read only. The
 * view is as tall as its lines up to seventeen of them; a longer text
 * scrolls inside it.
 */

import type React from 'react';
import { useCallback, useState } from 'react';
import CodeEditor from '../../shared/CodeEditor';
import type { SpecTextSyntax } from '../../specs/spec-text-syntax';

/** The lines the view shows before its text scrolls inside it. */
const MOST_LINES = 17;
/** A line's height until the view has said its own. */
const LINE_GUESS = 18;

type CodeEditorMount = NonNullable<React.ComponentProps<typeof CodeEditor>['onEditorMount']>;

interface SpecCardCodeProps {
  text: string;
  syntax: SpecTextSyntax;
}

const SpecCardCode: React.FC<SpecCardCodeProps> = ({ text, syntax }) => {
  const [height, setHeight] = useState(() => Math.min(MOST_LINES, text.split('\n').length) * LINE_GUESS);
  // The view knows what its lines take, wrapped ones too: it is fitted to that at every change of it.
  const handleMount = useCallback<CodeEditorMount>((editor, monacoApi) => {
    const fit = () => {
      const most = MOST_LINES * editor.getOption(monacoApi.editor.EditorOption.lineHeight);
      setHeight(Math.min(editor.getContentHeight(), most));
    };
    fit();
    editor.onDidContentSizeChange(fit);
  }, []);
  return (
    <div style={{ marginTop: 4, fontWeight: 400 }} data-testid="spec-card-code" data-syntax={syntax}>
      <CodeEditor
        value={text}
        language={syntax}
        readOnly
        variableAutoComplete={false}
        minHeight={height}
        onEditorMount={handleMount}
      />
    </div>
  );
};

export default SpecCardCode;
