/**
 * What the strip says of the rules, at its right — one sentence for how
 * the text stands to them: which rules checked it (the built-in ones,
 * the workspace's rules file's, or the built-in ones because the rules
 * file was not used), that they run on another browser, that they did
 * not finish or could not run (with the press that asks again), or that
 * a person's ask is out. Nothing where there is nothing to say.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import { Button } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { SpecRulesStanding } from './spec-rules-standing';

/** A format's own name rides raw in every language. */
const RULED_FORMAT_NAMES: Record<RuledFormat, string> = { openapi: 'OpenAPI', asyncapi: 'AsyncAPI' };

/** Which rules checked a text, by how the check stood to the workspace's rules file. */
const RAN_SENTENCE_KEYS = {
  none: 'workbench.editors.spec.rules.builtIn',
  read: 'workbench.editors.spec.rules.fromRulesFile',
  refused: 'workbench.editors.spec.rules.rulesFileNotUsed',
} as const satisfies Record<RulesFileStanding['kind'], string>;

interface SpecRulesLineProps {
  standing: SpecRulesStanding;
  onCheckAgain: () => void;
}

/** A failure's sentence can run over lines; the strip keeps the first. */
function firstLine(text: string): string {
  const end = text.indexOf('\n');
  return end === -1 ? text : text.slice(0, end);
}

const SpecRulesLine: React.FC<SpecRulesLineProps> = ({ standing, onCheckAgain }) => {
  const t = useT();
  if (standing.kind === 'none' || standing.kind === 'pending') return null;

  let sentence: string;
  switch (standing.kind) {
    case 'ran':
      sentence = t(RAN_SENTENCE_KEYS[standing.rulesFile.kind], { format: RULED_FORMAT_NAMES[standing.format] });
      break;
    case 'elsewhere':
      sentence = t('workbench.editors.spec.rules.elsewhere', { format: RULED_FORMAT_NAMES[standing.format] });
      break;
    case 'gave-up':
      sentence = t('workbench.editors.spec.rules.gaveUp');
      break;
    case 'failed':
      sentence = t('workbench.editors.spec.rules.failed', { reason: firstLine(standing.error) });
      break;
    case 'asked-again':
      sentence = t('workbench.editors.spec.rules.checking');
      break;
  }
  const canAskAgain = standing.kind === 'gave-up' || standing.kind === 'failed';

  return (
    <span className="oh-spec-rules-line" data-testid="spec-rules-line">
      <span data-testid="spec-rules-sentence">{sentence}</span>
      {standing.kind === 'ran' && standing.leftOut > 0 && (
        <span data-testid="spec-rules-left-out">
          {t('workbench.editors.spec.rules.leftOut', { count: standing.leftOut })}
        </span>
      )}
      {canAskAgain && (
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

export default SpecRulesLine;
