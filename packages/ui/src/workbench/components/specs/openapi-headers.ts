/**
 * OpenAPI's headers — what a header a response carries is written
 * under: its name, as HTTP writes one. The format takes any name there
 * but reads none of a `Content-Type` entry, which a response says by
 * the content types of its body.
 *
 * The ones a response is likeliest to carry are known. A reusable
 * header goes by a name its author chose, and is none of these.
 */

/** The headers a response is likeliest to carry. */
export const OPENAPI_KNOWN_RESPONSE_HEADERS: readonly string[] = [
  'Cache-Control',
  'Content-Disposition',
  'Content-Language',
  'ETag',
  'Last-Modified',
  'Link',
  'Location',
  'Retry-After',
  'Vary',
  'X-RateLimit-Limit',
  'X-RateLimit-Remaining',
  'X-RateLimit-Reset',
  'X-Request-Id',
];

/** Whether a text is a name HTTP writes a header under: one token, of the characters it takes in one. */
export function isHttpHeaderName(text: string): boolean {
  return /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(text);
}
