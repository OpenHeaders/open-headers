/** The standing rules on fetch and XHR, and which of them one request meets. */

import type { PageRuleList, RequestPageRule } from '../types';
import { delayActions } from './delay';
import { absoluteUrl } from './gates';
import { headerMergeActions } from './header-merge';
import type { PageTools, RequestActions } from './request-actions';
import { requestBodyActions } from './request-body';
import type { RequestTest } from './request-test';
import { responseActions } from './response';

interface StandingRule {
  takes: RequestTest;
  yieldsToBlock: boolean;
  actions: RequestActions;
}

export interface RequestRules {
  replace(list: PageRuleList): void;
  /** Whether any rule stands: where none does, a call goes straight on. */
  any(): boolean;
  /** Whether a rule reads the headers an XHR is given. */
  mergesRequestHeaders(): boolean;
  /** The rules that take a request, in the list's order. */
  takenBy(url: string, method: string): readonly RequestActions[];
}

const NONE: readonly RequestActions[] = [];

function actionsOf(rule: RequestPageRule, tools: PageTools): RequestActions {
  switch (rule.kind) {
    case 'delay':
      return delayActions(rule, tools);
    case 'request-body':
      return requestBodyActions(rule, tools);
    case 'response':
      return responseActions(rule, tools);
    case 'header-merge':
      return headerMergeActions(rule, tools);
  }
}

export function createRequestRules(tools: PageTools): RequestRules {
  let standing: readonly StandingRule[] = [];
  let blocks: readonly RequestTest[] = [];
  let mergesHeaders = false;

  return {
    replace(list) {
      const rules = list.rules.filter((rule): rule is RequestPageRule => rule.kind !== 'ws' && rule.kind !== 'sse');
      standing = rules.map((rule) => ({
        takes: tools.testOf(rule.gate),
        yieldsToBlock: rule.kind !== 'header-merge',
        actions: actionsOf(rule, tools),
      }));
      blocks = list.blocks.map(({ gate }) => tools.testOf(gate));
      mergesHeaders = rules.some((rule) => rule.kind === 'header-merge' && rule.requestMerges.length > 0);
    },
    any: () => standing.length > 0,
    mergesRequestHeaders: () => mergesHeaders,
    takenBy(url, method) {
      if (standing.length === 0) return NONE;
      const absolute = absoluteUrl(url);
      const verb = method.toUpperCase();
      const taking = standing.filter((rule) => rule.takes(absolute, verb));
      if (taking.length === 0) return NONE;
      const blocked = blocks.some((takes) => takes(absolute, verb));
      return taking.filter((rule) => !(blocked && rule.yieldsToBlock)).map((rule) => rule.actions);
    },
  };
}
