/**
 * The wrapper a rule installs in a page, whatever its type — the one door both
 * delivery paths (the `onCommitted` injector and the CDP bootstrap compiler) go
 * through, so a rule is the same wrapper by either.
 */

import type { Rule } from '@openheaders/core/types';
import type { Injection } from '../builders/types';
import { buildDelayInjection } from './delay';
import { buildHeaderMergeInjection } from './header-merge';
import { buildRequestBodyInjection } from './request-body';
import { buildResponseInjection } from './response';
import { buildSseInjection } from './sse';
import type { PageContext } from './types';
import { buildWsInjection } from './ws';

/** `null` when the rule has nothing to do in that page: no wrapper for its type,
 *  no URL conditions, or conditions no request of a page can meet there. */
export function buildPageInjection(rule: Rule, page: PageContext = {}): Injection | null {
  switch (rule.type) {
    case 'delay':
      return buildDelayInjection(rule, page);
    case 'request-body':
      return buildRequestBodyInjection(rule, page);
    case 'response':
      return buildResponseInjection(rule, page);
    case 'header':
      return buildHeaderMergeInjection(rule, page);
    case 'ws':
      return buildWsInjection(rule, page);
    case 'sse':
      return buildSseInjection(rule, page);
    default:
      return null;
  }
}
