/** What one rule does to a request, whichever way the page sends it. */

import type { Hold, Wait } from './hold';
import type { Reports } from './reports';
import type { ThisPage } from './request-test';
import type { PageScripts } from './scripts';
import type { HeldReply } from './xhr-reply';

export type FetchArgs = Parameters<typeof fetch>;
export type XhrBody = Parameters<XMLHttpRequest['send']>[0];

/** The address and the method as the page gave them. */
export interface PageRequest {
  readonly url: string;
  readonly method: string;
}

/** What a reply says of itself before its body: a `Response`'s own part of it. */
export interface ReplyHead {
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
}

export interface XhrRequest extends PageRequest, Pick<HeldReply, 'change' | 'changeHeaders' | 'mock'> {
  /** The page waits inside `send` for a synchronous one: it cannot be held. */
  readonly async: boolean;
  /** What the page, then the rules, set a request header to. */
  header(name: string): string;
  /** The header's whole value, in place of what it was set to. */
  setHeader(name: string, value: string): void;
  /** Goes on when `wait` says so, unless the page has given the request up or
   *  opened the XHR for another by then. */
  hold(wait: Wait, goOn: () => void): void;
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
  readonly hold: Hold;
  readonly testOf: ThisPage['testOf'];
}

export function bodyText(body: unknown): string {
  return typeof body === 'string' ? body : body == null ? '' : String(body);
}

/** The `Request` the page called `fetch` with, where it made one. */
export function requestIn([input]: FetchArgs): Request | undefined {
  return typeof input === 'object' && input !== null && 'url' in input ? input : undefined;
}

/** What the page gives the call up by; the options' own wins over the `Request`'s. */
export function signalOf(args: FetchArgs): AbortSignal | null | undefined {
  return args[1]?.signal ?? requestIn(args)?.signal;
}

/** The `Request` whose own body is sent; the options may carry another. */
export function requestWithBody(args: FetchArgs): Request | undefined {
  return args[1]?.body == null ? requestIn(args) : undefined;
}

/** A body is read later, and off a copy: its first reader has it. */
export async function textOf(request: Request | Response): Promise<string> {
  return request.clone().text();
}

/** The browser sends no body with these, and refuses a `fetch` that has one. */
export function takesNoBody({ method }: PageRequest): boolean {
  return /^(get|head)$/i.test(method);
}
