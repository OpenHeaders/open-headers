/**
 * What the strip says of the rules, at its right — one sentence for how
 * the text stands to them: which rules checked it (the built-in ones,
 * the workspace's rules file's, or the built-in ones because the rules
 * file was not used), that they run on another browser, that they did
 * not finish or could not run (with the press that asks again), or that
 * a person's ask is out. Nothing where there is nothing to say. A
 * sentence that names the rules file opens its tab, where a shell
 * provides the way there.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';
import type { RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useOpenRulesFile } from '../../../hooks/OpenRulesFileContext';
import RulesLine from './RulesLine';
import { offersAskAgain, rulesRunSentence } from './rules-run-end';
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

const SpecRulesLine: React.FC<SpecRulesLineProps> = ({ standing, onCheckAgain }) => {
  const t = useT();
  const openRulesFile = useOpenRulesFile();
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
    case 'failed':
    case 'asked-again':
      sentence = rulesRunSentence(t, standing);
      break;
  }

  const namesRulesFile = standing.kind === 'ran' && standing.rulesFile.kind !== 'none';

  return (
    <RulesLine
      sentence={sentence}
      onPressSentence={namesRulesFile ? openRulesFile : null}
      onCheckAgain={offersAskAgain(standing.kind) ? onCheckAgain : null}
    >
      {standing.kind === 'ran' && standing.leftOut > 0 && (
        <span data-testid="spec-rules-left-out">
          {t('workbench.editors.spec.rules.leftOut', { count: standing.leftOut })}
        </span>
      )}
    </RulesLine>
  );
};

export default SpecRulesLine;
