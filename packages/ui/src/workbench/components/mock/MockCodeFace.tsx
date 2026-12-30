/**
 * MockCodeFace — the Code face of a mock's tab: the mock's file, typed
 * in, in place of the Routes and Settings tabs.
 *
 * The text is the tab's draft in another form (`mock-code`). Each change
 * of it is read at once: a text that reads is the draft, so the tab's
 * Save, its dirty mark and what it tells of another surface's save are
 * the draft's own; one that does not read leaves the draft as it last
 * read.
 *
 * It is laid out as a spec's text is. Over it the row every text has:
 * what it is written in, then Find, Replace, Format, the Editor menu and
 * Copy. Under it a strip that says the text has no problem, or the one
 * thing that keeps it from reading — with its line, where it has one,
 * and a press there puts the caret on it. The strip is always there, so
 * a half-typed line never moves the text.
 *
 * The text is written again from the draft whenever the draft moves
 * under it — the tab's save landed, another surface saved, a conflict
 * was settled — but never while it holds what does not read yet: what a
 * person is typing is not taken from them.
 *
 * The route the tab shows is marked down the text's edge, as the part
 * of a spec a row led to is, and is where the caret stands when the
 * text opens and where it goes when another is asked for: brought into
 * view where it is out of it.
 */

import { CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import type { Mock } from '@openheaders/core/types';
import { generateUid } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type * as monaco from 'monaco-editor';
import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeEditor from '../shared/CodeEditor';
import type { CodeEditorActionsTarget } from '../shared/CodeEditorActions';
import { SpecPlainMark } from '../specs/SpecFormatMark';
import { SPEC_TEXT_SYNTAX_LABELS } from '../specs/spec-text-syntax';
import TextToolbarButtons from '../specs/TextToolbarButtons';
import { useTextWrap } from '../specs/use-text-wrap';
import { type MockCodeProblem, mockCodeOf, mockCodeProblemSentence, readMockCode, routeLinesIn } from './mock-code';
import { draftFingerprint, type MockDraft } from './mock-draft';

const BAR_STYLE: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 8,
  rowGap: 4,
  paddingBottom: 6,
};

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
  const { token } = theme.useToken();
  const [text, setText] = useState(() => mockCodeOf(mock, draft));
  const textRef = useRef(text);
  textRef.current = text;
  const getText = useCallback(() => textRef.current, []);
  // What the text stands for: the saved mock and the draft it was written from, or last read as.
  const standsFor = useRef({ saved, fingerprint });
  // The ids given to rows written without one, by place: a row keeps its id from one read to the next.
  const given = useRef(new Map<string, string>());
  const [editor, setEditor] = useState<monaco.editor.IStandaloneCodeEditor | null>(null);
  const markRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);
  const actionsRef = useRef<CodeEditorActionsTarget | null>(null);
  const { wrap, setWrap, wordWrapOverride } = useTextWrap();

  const handleMount = useCallback((mounted: monaco.editor.IStandaloneCodeEditor) => {
    markRef.current = mounted.createDecorationsCollection();
    setEditor(mounted);
  }, []);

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

  // The lines the shown route stands on, as the text now says them.
  const shown = useMemo(() => (routeUid === undefined ? null : routeLinesIn(text, routeUid)), [text, routeUid]);
  const firstLine = shown?.first ?? null;
  const lastLine = shown?.last ?? null;
  const firstLineRef = useRef(firstLine);
  firstLineRef.current = firstLine;

  // The mark follows the text: a line typed into the route is under it.
  useEffect(() => {
    if (!editor) return;
    markRef.current?.set(
      firstLine === null || lastLine === null
        ? []
        : [
            {
              range: { startLineNumber: firstLine, startColumn: 1, endLineNumber: lastLine, endColumn: 1 },
              options: { isWholeLine: true, linesDecorationsClassName: 'oh-spec-nav-section' },
            },
          ],
    );
  }, [editor, firstLine, lastLine]);

  // The caret goes to a route when the tab comes to show it, not at each change of the text: the route
  // asked for is what moves it, and its line is read as it then stands.
  useEffect(() => {
    const line = firstLineRef.current;
    if (!editor || routeUid === undefined || line === null) return;
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.revealLineInCenterIfOutsideViewport(line);
  }, [editor, routeUid]);

  const problemLine = problem?.kind === 'unread' ? problem.line : null;
  const showProblem = () => {
    if (!editor || problemLine === null) return;
    editor.setPosition({ lineNumber: problemLine, column: 1 });
    editor.revealLineInCenterIfOutsideViewport(problemLine);
    editor.focus();
  };

  return (
    <div className="oh-mock-code" data-testid="mock-code">
      <div className="oh-mock-code-text">
        <div style={BAR_STYLE} data-testid="mock-code-toolbar">
          <SpecPlainMark testId="mock-code-syntax">{SPEC_TEXT_SYNTAX_LABELS.yaml}</SpecPlainMark>
          <TextToolbarButtons
            language="yaml"
            actionsTarget={actionsRef}
            wrap={wrap}
            onWrapChange={setWrap}
            getText={getText}
          />
        </div>
        <CodeEditor
          fill
          value={text}
          onChange={handleChange}
          language="yaml"
          variableAutoComplete={false}
          actions="external"
          actionsRef={actionsRef}
          wordWrapOverride={wordWrapOverride}
          onEditorMount={handleMount}
        />
      </div>
      <div
        className="oh-spec-problems-strip"
        style={{ borderTop: `1px solid ${token.colorBorderSecondary}`, color: token.colorTextTertiary }}
        data-testid="mock-code-strip"
      >
        {problem === null ? (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} data-testid="mock-code-clean">
            <CheckCircleOutlined style={{ color: token.colorSuccess }} />
            {t('workbench.editors.spec.validation.clean')}
          </span>
        ) : (
          <button
            type="button"
            className="oh-spec-problems-count"
            style={{ color: token.colorError, textAlign: 'start' }}
            onClick={showProblem}
            data-testid="mock-code-problem"
          >
            <CloseCircleOutlined />
            {mockCodeProblemSentence(problem, t)}
          </button>
        )}
      </div>
    </div>
  );
};

export default MockCodeFace;
