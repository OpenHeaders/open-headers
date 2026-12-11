/**
 * The texts of a listed request changed by hand that may hold a
 * `{{reference}}`: its address, the names and values of its headers, and a
 * body that is text. A body of bytes holds none and goes out as it was read;
 * a method is a word of its own.
 *
 * One walk says which texts those are, so what is read for references and
 * what is filled in can never be two lists.
 */

import type { EditedRequest } from './edited-request';

/** The request with each such text passed through `fill`, in the order they are written. */
export function fillEditedRequestTexts(edited: EditedRequest, fill: (text: string) => string): EditedRequest {
  const body = edited.body;
  return {
    url: fill(edited.url),
    method: edited.method,
    headers: edited.headers.map(([name, value]): readonly [string, string] => [fill(name), fill(value)]),
    body: body !== null && body.encoding === '' ? { content: fill(body.content), encoding: '' } : body,
  };
}

/** Every such text. */
export function editedRequestTexts(edited: EditedRequest): string[] {
  const texts: string[] = [];
  fillEditedRequestTexts(edited, (text) => {
    texts.push(text);
    return text;
  });
  return texts;
}
