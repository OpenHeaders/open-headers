/**
 * Who may call a running mock (the mocks plan — ruling 6).
 *
 * A call is refused when its Host is not one the place answers to — a
 * name an attacker's DNS could point here — or when it carries an
 * Origin that is not allowed. A call with no Origin passes: a program,
 * the app's own sends.
 *
 * An origin is allowed when the mock names it, or when the place allows
 * it without being named. What a place allows is its own rule and is
 * never stored in the mock.
 *
 * A mock may ask its callers a key as well. That is held after these
 * two, by the runner, which holds the value the key was handed as.
 */

export interface MockPlacePolicy {
  /** Whether a call's Host names this place. */
  ownsHost(host: string | undefined): boolean;
  /** Whether a page of this origin may call a mock here without the mock naming it. */
  allowsOrigin(origin: string): boolean;
}

export type CallRefusal = { kind: 'host'; host: string } | { kind: 'origin'; origin: string };

export function refusalOf(
  host: string | undefined,
  origin: string | undefined,
  namedOrigins: readonly string[],
  policy: MockPlacePolicy,
): CallRefusal | null {
  if (!policy.ownsHost(host)) return { kind: 'host', host: host ?? '' };
  if (origin === undefined) return null;
  if (namedOrigins.includes(origin.toLowerCase()) || policy.allowsOrigin(origin)) return null;
  return { kind: 'origin', origin };
}
