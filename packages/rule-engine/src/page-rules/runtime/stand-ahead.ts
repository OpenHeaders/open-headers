/**
 * The rules' place ahead of a page's listeners on a socket or a stream. It is
 * opened at once, also while the rules are awaited: what it says is kept till
 * they are there and told then, in order, and the rules meet it before the
 * page's listeners do, whenever the page added those.
 */

import type { Wait } from './hold';

type Act = (event: MessageEvent) => void;
export type ListenAhead = (type: string, act: Act) => void;

/** `types`: what it may say without being asked. `wait`: absent where its rules
 *  are there. `attach` adds what they do. */
export function standAhead(
  target: EventTarget,
  types: readonly string[],
  wait: Wait | undefined,
  attach: (listen: ListenAhead) => void,
): void {
  const { addEventListener } = target;
  const listen = (type: string, listener: Act): void => addEventListener.call(target, type, listener as EventListener);
  if (!wait) {
    attach(listen);
    return;
  }
  const acts = new Map<string, Act[]>();
  const kept: Event[] = [];
  let isKeeping = true;
  const placeFor = (type: string): Act[] => {
    const own = acts.get(type) ?? [];
    if (acts.has(type)) return own;
    acts.set(type, own);
    listen(type, (event) => {
      if (isKeeping) {
        event.stopImmediatePropagation();
        kept.push(event);
        return;
      }
      for (const act of own) if (!event.cancelBubble) act(event);
    });
    return own;
  };
  types.forEach(placeFor);
  // An event of a name the server chose is kept from the moment the page listens for it.
  target.addEventListener = (...args: Parameters<EventTarget['addEventListener']>): void => {
    placeFor(args[0]);
    Reflect.apply(addEventListener, target, args);
  };
  wait(() => {
    Reflect.deleteProperty(target, 'addEventListener');
    attach((type, act) => placeFor(type).push(act));
    isKeeping = false;
    // Told once, an event cannot be told again: a copy says the same.
    for (const event of kept) target.dispatchEvent(Reflect.construct(event.constructor, [event.type, event]));
  });
}
