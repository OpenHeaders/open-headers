import { joinPageRules } from './part';
import { createStreamRules } from './patch-event-source';

/** The part on `EventSource`. */
export function joinStreamRules(): void {
  joinPageRules('streams', createStreamRules);
}
