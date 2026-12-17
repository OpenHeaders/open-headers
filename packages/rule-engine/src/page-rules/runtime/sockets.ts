import { joinPageRules } from './part';
import { createSocketRules } from './patch-web-socket';

/** The part on `WebSocket`. */
export function joinSocketRules(): void {
  joinPageRules('sockets', createSocketRules);
}
