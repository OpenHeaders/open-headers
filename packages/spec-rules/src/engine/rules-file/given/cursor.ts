/**
 * A place in a `given` while it is read: what comes next, and how to
 * stop with a reason at the character the reading is on.
 */

import { type GivenFaultKind, GivenStop } from './fault';

const SPACE = /[ \t]/;

export class GivenCursor {
  at = 0;

  constructor(readonly text: string) {}

  get done(): boolean {
    return this.at >= this.text.length;
  }

  /** The next character; empty at the end. */
  get next(): string {
    return this.text.charAt(this.at);
  }

  startsWith(literal: string): boolean {
    return this.text.startsWith(literal, this.at);
  }

  /** Step over `literal` if it comes next. */
  take(literal: string): boolean {
    if (!this.startsWith(literal)) return false;
    this.at += literal.length;
    return true;
  }

  /** The run of characters from here that `character` matches, stepped over. */
  takeWhile(character: RegExp): string {
    const start = this.at;
    while (!this.done && character.test(this.next)) this.at += 1;
    return this.text.slice(start, this.at);
  }

  skipSpaces(): void {
    this.takeWhile(SPACE);
  }

  stop(kind: GivenFaultKind, at = this.at): never {
    throw new GivenStop({ kind, at });
  }
}
