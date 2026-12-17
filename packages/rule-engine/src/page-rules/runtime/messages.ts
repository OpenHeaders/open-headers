/** What socket and stream rules share: which messages one acts on, and the
 *  messages made in the page, which no rule takes for the server's. */

import type { PageMessageFilter } from '../types';

/**
 * A filter reads text: with one, binary messages are left alone; without one,
 * every message is acted on.
 */
export function compileMessageTest(filter: PageMessageFilter | undefined): (data: unknown) => boolean {
  if (!filter) return () => true;
  if (filter.matchType === 'contains') return (data) => typeof data === 'string' && data.includes(filter.value);
  let regex: RegExp;
  try {
    regex = new RegExp(filter.value, 'i');
  } catch {
    return () => false;
  }
  return (data) => typeof data === 'string' && regex.test(data);
}

const madeHere = new WeakSet<Event>();

export function isMadeHere(event: Event): boolean {
  return madeHere.has(event);
}

export function deliver(target: EventTarget, type: string, init: MessageEventInit): void {
  const event = new MessageEvent(type, init);
  madeHere.add(event);
  target.dispatchEvent(event);
}

/** A capture carries text; a binary message is told by its absence. */
export function textOnly(data: unknown): { original: string } | Record<string, never> {
  return typeof data === 'string' ? { original: data } : {};
}

/**
 * A constructor of the browser's that tells `made` of each object it makes,
 * before the page has it: a listener added there runs ahead of the page's own.
 * A proxy, so its statics, its prototype and the page's subclasses of it are
 * the browser's.
 */
export function watchConstructor<C extends new (...args: never[]) => object>(
  original: C,
  made: (object: InstanceType<C>, url: string) => void,
): C {
  const watched: C = new Proxy(original, {
    construct(target, args, newTarget) {
      const object = Reflect.construct(target, args, newTarget === watched ? target : newTarget) as InstanceType<C>;
      made(object, String(args[0]));
      return object;
    },
  });
  return watched;
}
