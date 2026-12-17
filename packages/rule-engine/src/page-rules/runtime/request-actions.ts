/** What one rule does to a request, whichever way the page sends it. */

import type { Reports } from './reports';
import type { PageScripts } from './scripts';

export type FetchArgs = Parameters<typeof fetch>;
export type XhrBody = Parameters<XMLHttpRequest['send']>[0];

/** The address and the method as the page gave them. */
export interface PageRequest {
  readonly url: string;
  readonly method: string;
}

export interface XhrRequest extends PageRequest {
  readonly xhr: XMLHttpRequest;
  /** What the page, then the rules, last set a request header to. */
  header(name: string): string;
  setHeader(name: string, value: string): void;
}

/**
 * `next` carries the request on: to the next rule that takes it, and after the
 * last to the function the page would have called.
 */
export interface RequestActions {
  fetch(request: PageRequest, args: FetchArgs, next: (args: FetchArgs) => Promise<Response>): Promise<Response>;
  send(request: XhrRequest, body: XhrBody, next: (body: XhrBody) => void): void;
}

/** What every rule's actions are built with. */
export interface PageTools {
  readonly reports: Reports;
  readonly scripts: PageScripts;
}

export function bodyText(body: unknown): string {
  return typeof body === 'string' ? body : body == null ? '' : String(body);
}
