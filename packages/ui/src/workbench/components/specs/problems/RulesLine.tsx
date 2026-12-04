/**
 * The right side of a strip — one sentence, whatever a tab adds after
 * it, and the press that asks the rules again where it is offered. A
 * sentence that leads somewhere is itself a press. The frame a spec's
 * tab and the rules file's tab both draw.
 */

import { Button } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

interface RulesLineProps {
  sentence: string;
  /** What pressing the sentence opens; absent or `null` where it opens nothing. */
  onPressSentence?: (() => void) | null;
  /** The press that asks again; `null` where it is not offered. */
  onCheckAgain: (() => void) | null;
  children?: React.ReactNode;
}

const RulesLine: React.FC<RulesLineProps> = ({ sentence, onPressSentence, onCheckAgain, children }) => {
  const t = useT();
  return (
    <span className="oh-spec-rules-line" data-testid="spec-rules-line">
      {onPressSentence ? (
        <Button
          type="link"
          size="small"
          className="oh-spec-rules-open"
          onClick={onPressSentence}
          data-testid="spec-rules-sentence"
        >
          {sentence}
        </Button>
      ) : (
        <span data-testid="spec-rules-sentence">{sentence}</span>
      )}
      {children}
      {onCheckAgain !== null && (
        <Button
          type="link"
          size="small"
          className="oh-spec-rules-again"
          onClick={onCheckAgain}
          data-testid="spec-rules-again"
        >
          {t('workbench.editors.spec.rules.again')}
        </Button>
      )}
    </span>
  );
};

export default RulesLine;
