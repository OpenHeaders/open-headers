import type { DelayPageRule } from '../types';
import type { PageTools, RequestActions } from './request-actions';

/** Holds the request, then lets it go on its way. */
export function delayActions(rule: DelayPageRule, { reports }: PageTools): RequestActions {
  return {
    fetch({ url }, args, next) {
      reports.fire(rule.uid, url, 'delay');
      return new Promise((resolve) => {
        setTimeout(() => resolve(next(args)), rule.delayMs);
      });
    },
    send({ url, async }, body, next) {
      if (!async) {
        next(body);
        return;
      }
      reports.fire(rule.uid, url, 'delay');
      setTimeout(() => next(body), rule.delayMs);
    },
  };
}
