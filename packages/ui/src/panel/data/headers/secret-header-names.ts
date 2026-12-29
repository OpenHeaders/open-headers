/**
 * Which headers carry a secret, by name.
 *
 * The list is name-based (not value-based) because secret-shaped
 * heuristics on values produce too many false positives. It matches the
 * common credential-carrying header names plus name-suffix patterns
 * (`*-token`, `*-key`, `*-secret`, etc.) that vendors use widely.
 *
 * Two things lean on it: what the Raw Data section masks in a copied
 * snippet, and which headers of an observed response are left out of a
 * mock's answer.
 */

const EXACT_NAMES = new Set<string>([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'x-csrf-token',
  'x-xsrf-token',
  'x-access-token',
  'x-session-id',
  'x-session-token',
  'x-amz-security-token',
]);

const SUFFIX_PATTERNS = ['-token', '-secret', '-key', '-credential', '-session', '-auth', '-password', '-passwd'];

export function isSecretHeaderName(name: string): boolean {
  const lower = name.toLowerCase();
  if (EXACT_NAMES.has(lower)) return true;
  return SUFFIX_PATTERNS.some((s) => lower.endsWith(s));
}
