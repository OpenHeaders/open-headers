/**
 * The rules file's text and what stands under it — the row of buttons
 * every text's row holds, the editor on YAML filling the tab, and the
 * strip. The refusals of a refused text are underlined in the text and
 * listed by the strip; a row there moves the caret to its refusal.
 *
 * The buffer is the person's own: it is typed in whoever may save, and
 * only a Save writes it.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type React from 'react';
import { useCallback, useMemo, useRef } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { LanguageId } from '../../../languages/registry';
import CodeEditor from '../../shared/CodeEditor';
import type { CodeEditorActionsTarget } from '../../shared/CodeEditorActions';
import { useProblemsInText } from '../problems/use-problems-in-text';
import TextToolbarButtons from '../TextToolbarButtons';
import { useTextWrap } from '../use-text-wrap';
import type { RulesFileCheckStanding } from './rules-file-check-standing';
import { rulesFileProblems } from './rules-file-problems';
import RulesFileStrip from './RulesFileStrip';

/** A rules file is written in YAML; one written in JSON reads as YAML too. */
const LANGUAGE: LanguageId = 'yaml';

const NO_PROBLEMS: readonly SpecProblem[] = [];

interface RulesFileEditorProps {
  text: string;
  onChange: (text: string) => void;
  /** How the text stands, as last asked. */
  standing: RulesFileCheckStanding;
  /** A person asked for the reading again. */
  onCheckAgain: () => void;
}

const RulesFileEditor: React.FC<RulesFileEditorProps> = ({ text, onChange, standing, onCheckAgain }) => {
  const t = useT();
  const actionsRef = useRef<CodeEditorActionsTarget | null>(null);
  const { wrap, setWrap, wordWrapOverride } = useTextWrap();
  const textRef = useRef(text);
  textRef.current = text;
  const getText = useCallback(() => textRef.current, []);

  const problems = useMemo(
    () => (standing.kind === 'refused' ? rulesFileProblems(t, standing.rows) : NO_PROBLEMS),
    [standing, t],
  );
  const { attach, reveal } = useProblemsInText(problems);

  return (
    <>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', paddingBottom: 6 }} data-testid="rules-file-toolbar">
          <TextToolbarButtons
            language={LANGUAGE}
            actionsTarget={actionsRef}
            wrap={wrap}
            onWrapChange={setWrap}
            getText={getText}
          />
        </div>
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <CodeEditor
            fill
            value={text}
            onChange={onChange}
            language={LANGUAGE}
            variableAutoComplete={false}
            actions="external"
            actionsRef={actionsRef}
            wordWrapOverride={wordWrapOverride}
            onEditorMount={attach}
          />
        </div>
      </div>
      <RulesFileStrip standing={standing} problems={problems} onCheckAgain={onCheckAgain} onReveal={reveal} />
    </>
  );
};

export default RulesFileEditor;
