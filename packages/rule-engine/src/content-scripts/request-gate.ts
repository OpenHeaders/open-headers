/**
 * What a wrapper is told about the requests it may act on, for a wrapper that
 * acts BEFORE the request is sent: a rule that asks something of the reply can
 * never prove itself there, so it has no gate and is not installed.
 */

import type { Rule } from '@openheaders/core/types';
import {
  compilePageRequestGate,
  isResponseGatedRule,
  type PageRequestGate,
  type PageRequestKind,
} from '@openheaders/core/utils';
import type { PageContext } from './types';

export function gateBeforeSend(rule: Rule, kind: PageRequestKind, page: PageContext): PageRequestGate | null {
  return isResponseGatedRule(rule) ? null : compilePageRequestGate(rule, kind, page.url);
}
