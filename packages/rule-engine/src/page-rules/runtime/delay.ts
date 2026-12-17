import type { DelayPageRule } from '../types';
import { heldWhileWanted } from './hold';
import { type PageTools, type RequestActions, signalOf } from './request-actions';

/** Holds the request, then lets it go on its way. */
export function delayActions(rule: DelayPageRule, { reports, hold }: PageTools): RequestActions {
  const wait = (go: () => void): void => {
    setTimeout(go, rule.delayMs);
  };
  return {
    fetch({ url }, args, next) {
      if (hold.isLeaving()) return next(args);
      reports.fire(rule.uid, url, 'delay');
      return heldWhileWanted(signalOf(args), wait).then(() => next(args));
    },
    send(request, body, next) {
      if (!request.async || hold.isLeaving()) {
        next(body);
        return;
      }
      reports.fire(rule.uid, request.url, 'delay');
      request.hold(wait, () => next(body));
    },
  };
}
