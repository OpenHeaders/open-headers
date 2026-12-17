/** The relay's question for a page whose list on disk lacks a rule. */

import { listForHost } from '@openheaders/rule-engine/page-rules';
import { WHOLE_RULES_WANTED } from '@openheaders/rule-engine/page-rules/relay';
import { readWholeRules } from '../../../page-rules-keeper';
import type { HandlerMap } from '../types';

export const pageRulesHandlers: HandlerMap = {
  /** A page is told of no rule that is not for it. */
  [WHOLE_RULES_WANTED]: ({ sender, respond }) => {
    const { hostname } = new URL(sender.url ?? 'about:blank');
    void readWholeRules().then((rules) => respond(listForHost(rules, hostname)));
    return true;
  },
};
