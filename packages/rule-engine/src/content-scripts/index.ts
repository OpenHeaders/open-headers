/**
 * Fixed functions the background runs in a page, a frame or a worker when a
 * person asks for it there: a listed request sent again, a message passed on a
 * listed socket. Each is handed over as its own text with its data as one
 * argument, and leaves nothing behind.
 *
 * The rules that act inside a page are `@openheaders/rule-engine/page-rules`.
 */

export type { FuncInjection } from '../builders/types';
export type { SendAgainConfig, SendAgainOutcome } from './send-again';
export { buildSendAgainInjection } from './send-again';
export type { SocketActConfig, SocketActOutcome } from './stream-send';
export { SOCKET_SEND_FUNCTIONS } from './stream-send';
