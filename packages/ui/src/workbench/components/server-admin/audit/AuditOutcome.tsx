/** Whether what a line asked was allowed: a dot and a word, as a Paired devices line says its state. */

import { Badge } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type AuditLine, outcomeOf } from './audit-line';
import { OUTCOME_TONE, OUTCOME_WORDS } from './audit-words';

const AuditOutcome: React.FC<{ line: AuditLine }> = ({ line }) => {
  const t = useT();
  const outcome = outcomeOf(line);
  return (
    <span data-outcome={outcome}>
      <Badge status={OUTCOME_TONE[outcome]} text={t(OUTCOME_WORDS[outcome])} />
    </span>
  );
};

export default AuditOutcome;
