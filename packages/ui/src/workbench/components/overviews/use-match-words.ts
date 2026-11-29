/**
 * useMatchWords — how an Overview list words a condition that does not
 * say what it is by its values alone (`ruleMatchText`): named in a word
 * or two, as the popup's rule tables name it, a domain type as the rule
 * editor calls it. The rule list's match column and the conditions a
 * template carries are written with the same words.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { CONDITION_SHORT_LABEL_KEYS } from '@openheaders/ui/shared/condition-short-labels';
import { useMemo } from 'react';
import { DOMAIN_TYPES } from '../rule/condition-types';
import type { MatchWords } from './rule-overview-model';

export function useMatchWords(): MatchWords {
  const t = useT();
  return useMemo(
    (): MatchWords => ({
      label: (type) => t(CONDITION_SHORT_LABEL_KEYS[type]),
      domainType: (value) => {
        const known = DOMAIN_TYPES.find((each) => each.value === value);
        return known === undefined ? value : t(known.labelKey);
      },
    }),
    [t],
  );
}
