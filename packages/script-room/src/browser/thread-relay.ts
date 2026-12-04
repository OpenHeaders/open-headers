/**
 * A frame's side of its page's threads — the frame starts a thread for
 * each number its page names, passes on what is said to it and from it,
 * and ends it when told (`./frame-link`). It decides nothing: which run
 * a thread gets, and when one is ended, is its page's rule.
 *
 * How a thread is started here is a starter like any other
 * (`../threads/thread-link`): `./blob-workers` in a browser. A thread
 * that could not be started is told to the page as one that ended, in
 * the host's own sentence.
 *
 * A thread the page ended, or that ended by itself, is forgotten: what
 * is said to its number after that reaches nothing.
 */

import { faultDetail } from '../fault-detail';
import type { StartedThread, ThreadStarter } from '../threads/thread-link';
import type { PageLink } from './frame-link';

/** Relays `page`'s threads, each started by `start`. */
export function relayThreads(page: PageLink, start: ThreadStarter): void {
  /** The numbers of the threads the page still holds here. */
  const held = new Set<number>();
  const threads = new Map<number, StartedThread>();

  function ended(thread: number, detail: string): void {
    if (!held.delete(thread)) return;
    threads.delete(thread);
    page.say({ thread, kind: 'ended', detail });
  }

  page.hear((message) => {
    const { thread } = message;
    switch (message.kind) {
      case 'start': {
        if (held.has(thread)) return;
        held.add(thread);
        try {
          const started = start(message.limits, {
            said(said) {
              if (held.has(thread)) page.say({ thread, kind: 'said', message: said });
            },
            ended: (detail) => ended(thread, detail),
          });
          // A thread that ended as it started is held no more: there is nothing to keep of it.
          if (held.has(thread)) threads.set(thread, started);
        } catch (fault) {
          ended(thread, faultDetail(fault));
        }
        return;
      }
      case 'say':
        threads.get(thread)?.say(message.message);
        return;
      case 'end': {
        const leaving = threads.get(thread);
        held.delete(thread);
        threads.delete(thread);
        leaving?.end();
        return;
      }
    }
  });
}
