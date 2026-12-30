/**
 * MockCodeFace — the Code face of a mock's tab: the mock's file, typed
 * in, in place of the Routes and Settings tabs.
 *
 * The text is the tab's draft in another form (`mock-code`). Each change
 * of it is read at once: a text that reads is the draft, so the tab's
 * Save, its dirty mark and what it tells of another surface's save are
 * the draft's own; one that does not read leaves the draft as it last
 * read and says why over the text, with the line where it has one.
 *
 * The text is written again from the draft whenever the draft moves
 * under it — the tab's save landed, another surface saved, a conflict
 * was settled — but never while it holds what does not read yet: what a
 * person is typing is not taken from them.
 *
 * The route the tab shows is where the caret stands when the text opens,
 * and where it goes when another is asked for: brought into view where
 * it is out of it.
 */

import type { Mock } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Alert } from 'antd';
import type * as monaco from 'monaco-editor';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import CodeEditor from '../shared/CodeEditor';
import { type MockCodeProblem, mockCodeOf, mockCodeProblemSentence, readMockCode } from './mock-code';
import { draftFingerprint, type MockDraft } from './mock-draft';

interface MockCodeFaceProps {
  mock: Mock;
  /** The saved mock as one text: what tells a save from a render. */
  saved: string;
  draft: MockDraft;
  /** The draft's fingerprint, as the tab holds it. */
  fingerprint: string;
  /** The route the tab shows. */
  routeUid: string | undefined;
  problem: MockCodeProblem | null;
  onDraft: (draft: MockDraft) => void;
  onProblem: (problem: MockCodeProblem | null) => void;
}

const MockCodeFace: React.FC<MockCodeFaceProps> = ({
  mock,
  saved,
  draft,
  fingerprint,
  routeUid,
  problem,
  onDraft,
  onProblem,
}) => {
  const t = useT();
  const [text, setText] = useState(() => mockCodeOf(mock, draft));
  // What the text stands for: the saved mock and the draft it was written from, or last read as.
  const standsFor = useRef({ saved, fingerprint });
  // The ids given to rows written without one, by place: a row keeps its id from one read to the next.
  const given = useRef(new Map<string, string>());
  const [editor, setEditor] = useState<monaco.editor.IStandaloneCodeEditor | null>(null);

  const uidAt = useCallback((place: string): string => {
    const held = given.current.get(place);
    if (held !== undefined) return held;
    const uid = generateUid();
    given.current.set(place, uid);
    return uid;
  }, []);

  useEffect(() => {
    if (problem !== null) return;
    const stood = standsFor.current;
    if (stood.saved === saved && stood.fingerprint === fingerprint) return;
    standsFor.current = { saved, fingerprint };
    given.current.clear();
    setText(mockCodeOf(mock, draft));
  }, [mock, saved, draft, fingerprint, problem]);

  useEffect(() => () => onProblem(null), [onProblem]);

  const handleChange = (next: string) => {
    setText(next);
    const reading = readMockCode(next, mock, uidAt);
    if ('problem' in reading) {
      onProblem(reading.problem);
      return;
    }
    const read = draftFingerprint(reading.draft);
    const moved = read !== standsFor.current.fingerprint;
    standsFor.current = { saved, fingerprint: read };
    onProblem(null);
    if (moved) onDraft(reading.draft);
  };

  useEffect(() => {
    const model = editor?.getModel();
    if (!editor || !model || routeUid === undefined) return;
    const found = model.findMatches(`^\\s*(- )?uid: ["']?${routeUid}["']?\\s*$`, false, true, true, null, false)[0];
    if (found === undefined) return;
    editor.revealLineInCenterIfOutsideViewport(found.range.startLineNumber);
    editor.setPosition({ lineNumber: found.range.startLineNumber, column: 1 });
  }, [editor, routeUid]);

  return (
    <div className="oh-mock-code" data-testid="mock-code">
      {problem !== null && (
        <Alert
          type="error"
          showIcon
          banner
          data-testid="mock-code-problem"
          title={mockCodeProblemSentence(problem, t)}
        />
      )}
      <CodeEditor
        fill
        value={text}
        onChange={handleChange}
        language="yaml"
        variableAutoComplete={false}
        onEditorMount={setEditor}
      />
    </div>
  );
};

export default MockCodeFace;
