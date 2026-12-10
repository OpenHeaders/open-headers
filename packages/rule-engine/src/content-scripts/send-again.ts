/**
 * Send again — the one function that makes a listed request once more, in
 * the page that made it.
 *
 * It goes through the page's own `fetch`, so every rule meets the new request
 * as it met the first, and the list shows it as a request of the page. The
 * answer is read to its end, which is what lets the request finish for the
 * capture, and thrown away: only the status goes back.
 *
 * The request is data. The function is fixed, takes no code, and leaves
 * nothing behind in the page.
 */

import type { FuncInjection } from '../builders/types';

export interface SendAgainConfig {
  url: string;
  method: string;
  headers: ReadonlyArray<readonly [name: string, value: string]>;
  /** A text, or bytes in base64. */
  body: { readonly content: string; readonly encoding: '' | 'base64' } | null;
  credentials: 'same-origin' | 'include';
}

/** What the function hands back. It ran in the page's world: read it as untrusted. */
export type SendAgainOutcome = { sent: true; status: number } | { sent: false };

export function buildSendAgainInjection(config: SendAgainConfig): FuncInjection {
  return { kind: 'func', func: sendAgainFunc as unknown as (cfg: never) => void, args: [config] };
}

function sendAgainFunc(cfg: SendAgainConfig): Promise<SendAgainOutcome> {
  const init: RequestInit = {
    method: cfg.method,
    headers: cfg.headers.map(([name, value]): [string, string] => [name, value]),
    credentials: cfg.credentials,
  };
  const notSent = (): SendAgainOutcome => ({ sent: false });
  // The page may have put anything in place of `fetch` or `atob`: whatever they do, the answer is one of the two.
  try {
    // No body arrives as no `body` at all: the browser drops a `null` under a key of an argument.
    const body = cfg.body ?? null;
    if (body?.encoding === 'base64') {
      const binary = window.atob(body.content);
      const bytes = new Uint8Array(binary.length);
      for (let at = 0; at < binary.length; at++) bytes[at] = binary.charCodeAt(at);
      init.body = bytes;
    } else if (body !== null) {
      init.body = body.content;
    }
    return window.fetch(cfg.url, init).then((response) => {
      const ended = (): SendAgainOutcome => ({ sent: true, status: response.status });
      return response.arrayBuffer().then(ended, ended);
    }, notSent);
  } catch {
    return Promise.resolve(notSent());
  }
}
