/**
 * What the page reads off one directory record, and two small helpers
 * for the words it is drawn with.
 */

import type { DirectoryUser } from '../use-server-directory';

/**
 * A machine identity: no password, no organization roles — data plane
 * only. A kind a newer server says that this page does not know reads as
 * a person (the forward-tolerant law); the server refuses regardless.
 */
export function isServiceAccount(user: DirectoryUser): boolean {
  return user.kind === 'service';
}

export function isDeactivated(user: DirectoryUser): boolean {
  return user.deactivatedAt !== null;
}

/**
 * Whether a record is the reader's own. The server says who the reader
 * is by the email they signed in with, and keeps an active email one
 * user's alone: a deactivated record that once held it is not them.
 */
export function isSelf(user: DirectoryUser, selfEmail: string | null): boolean {
  if (selfEmail === null || user.email === null || isDeactivated(user)) return false;
  return user.email.toLocaleLowerCase() === selfEmail.toLocaleLowerCase();
}

/** The first letters of a name's first two words, for the circle beside it. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => word !== '')
    .slice(0, 2)
    .map((word) => Array.from(word)[0].toLocaleUpperCase())
    .join('');
}

/** A phrase the catalog keeps for the middle of a line, set at the start of one. */
export function sentenceCase(text: string, locale: string): string {
  const [first, ...rest] = Array.from(text);
  return first === undefined ? text : `${first.toLocaleUpperCase(locale)}${rest.join('')}`;
}
