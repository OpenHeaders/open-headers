/**
 * OpenAPI's statuses — what a response of an operation is written
 * under: a status code of three digits, a range of them by its first
 * digit (`4XX`), or `default`, for every status no other entry says.
 * The format takes no other name there.
 *
 * The ones a response is likeliest to be written under are known, each
 * with what HTTP calls it: the words a response written anew first says
 * as its description, which the format asks of every response.
 */

const DEFAULT = 'default';

/** What HTTP calls the statuses a response is likeliest to be written under. */
const PHRASES: ReadonlyMap<string, string> = new Map([
  ['200', 'OK'],
  ['201', 'Created'],
  ['202', 'Accepted'],
  ['204', 'No Content'],
  ['301', 'Moved Permanently'],
  ['302', 'Found'],
  ['304', 'Not Modified'],
  ['400', 'Bad Request'],
  ['401', 'Unauthorized'],
  ['403', 'Forbidden'],
  ['404', 'Not Found'],
  ['409', 'Conflict'],
  ['422', 'Unprocessable Content'],
  ['429', 'Too Many Requests'],
  ['500', 'Internal Server Error'],
  ['502', 'Bad Gateway'],
  ['503', 'Service Unavailable'],
]);

/** The statuses a response is likeliest to be written under. */
export const OPENAPI_KNOWN_STATUSES: readonly string[] = [...PHRASES.keys(), DEFAULT];

/** Whether a text is one the format writes a response under. */
export function isOpenApiStatus(text: string): boolean {
  return text === DEFAULT || /^[1-5](?:\d\d|XX)$/.test(text);
}

/** What HTTP calls a status; undefined for one it is not known to name, and for `default`. */
export function openApiStatusPhrase(status: string): string | undefined {
  return PHRASES.get(status);
}
