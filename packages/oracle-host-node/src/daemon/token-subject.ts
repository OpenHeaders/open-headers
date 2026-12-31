/**
 * Whom a new token is for. A token bound to no one signs in as this
 * host's operator, so the operator alone makes one: any other caller
 * who names no user is making a token of their own.
 */

import type { AdminCaller } from './admin-channels';

export function subjectOfNewToken(named: string | undefined, caller: AdminCaller | undefined): string | undefined {
  if (named !== undefined) return named;
  if (caller === undefined || caller.operator) return undefined;
  return caller.userId;
}
