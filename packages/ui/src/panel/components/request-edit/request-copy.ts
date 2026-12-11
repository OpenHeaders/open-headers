/**
 * A listed request as a copy to change by hand: the request its row would be
 * sent again as, laid out as the request editor's own draft, and that draft
 * read back as the request to send.
 *
 * The copy holds what the page's own code set and nothing the browser writes
 * by itself. Its address opens as the editor's bar and query rows, as
 * written; its headers as rows; its body by the type its headers declare —
 * a form of parts as the text it went out as, since its parts are told apart
 * by a boundary only its header names.
 *
 * It is handed over as written: the address the bar shows, with each `/:name`
 * segment a Path Parameters row fills; the rows that are ticked; the body as
 * typed. A body left as it was read is handed over as it was read, byte for
 * byte. A body that is not text is not typed over: it goes out as it was read.
 *
 * The host that sends it fills in its `{{references}}`, as a Send fills them:
 * a copy that holds none goes out as written, so one nothing was changed in
 * is the request sent again.
 */

import { convertHarRequest, createReport } from '@openheaders/core/import';
import type { EditedRequest, InspectorOverrideBody, SendAgainRequest } from '@openheaders/core/request-lifecycle';
import { enabledFormParts, wireTextBody } from '@openheaders/core/snippet';
import type { RequestBody } from '@openheaders/core/types';
import { buildUrlDisplay, parseUrlQuery, substitutePathParams } from '@openheaders/core/utils';
import { stableStringify } from '@openheaders/ui/shared/forms';
import {
  type Draft,
  derivePathParamRows,
  draftParamsToQueryParams,
  emptyDraft,
} from '@openheaders/ui/workbench/components/request-editor/draft';
import { makeKvRow } from '@openheaders/ui/workbench/components/request-editor/KeyValueTable';

export interface RequestCopy {
  /** The request as the editor's draft, as it was read. */
  readonly draft: Draft;
  /** The body as it was read; `null` for none. */
  readonly body: InspectorOverrideBody | null;
  /** The body is bytes, not text: the editor shows none of it. */
  readonly bodyIsBytes: boolean;
}

function contentTypeOf(request: SendAgainRequest): string {
  return request.headers.find(([name]) => name.toLowerCase() === 'content-type')?.[1] ?? '';
}

/** The body as the editor types it, by the type the request's headers declare. */
function bodyToEdit(request: SendAgainRequest): RequestBody {
  const body = request.body;
  if (body === null || body.encoding === 'base64') return { type: 'none' };
  const contentType = contentTypeOf(request);
  if (/^multipart\//i.test(contentType)) return { type: 'text', content: body.content };
  // The typing an imported request's body gets, read from its content type alone.
  const typed = convertHarRequest(
    {
      method: request.method,
      url: request.url,
      headers: [{ name: 'content-type', value: contentType }],
      postData: { mimeType: contentType, text: body.content },
    },
    0,
    createReport('har', 1),
  );
  return typed?.body ?? { type: 'text', content: body.content };
}

export function copyToEdit(request: SendAgainRequest): RequestCopy {
  const address = parseUrlQuery(request.url);
  return {
    draft: {
      ...emptyDraft(),
      method: request.method,
      url: address.base,
      params: address.params.map((param) =>
        makeKvRow({ key: param.key, value: param.value, hasEquals: param.hasEquals }),
      ),
      pathParams: derivePathParamRows(address.base, []),
      headers: request.headers.map(([key, value]) => makeKvRow({ key, value })),
      auth: { type: 'none' },
      body: bodyToEdit(request),
    },
    body: request.body,
    bodyIsBytes: request.body?.encoding === 'base64',
  };
}

/** The address the editor's bar shows, with each `/:name` segment its row fills. */
function addressOf(draft: Draft): string {
  const filled = new Map<string, string>();
  for (const row of draft.pathParams) {
    if (row.value.trim() !== '') filled.set(row.key, row.value);
  }
  const base = substitutePathParams(
    draft.url,
    (name) => filled.get(name) ?? null,
    (text) => text,
  );
  return buildUrlDisplay(base, draftParamsToQueryParams(draft.params));
}

function sameBody(a: RequestBody, b: RequestBody): boolean {
  return a === b || (a.type === b.type && stableStringify(a) === stableStringify(b));
}

function bodyOf(draft: Draft, copy: RequestCopy): InspectorOverrideBody | null {
  if (copy.bodyIsBytes || sameBody(draft.body, copy.draft.body)) return copy.body;
  if (draft.body.type === 'form') {
    const fields = new URLSearchParams();
    for (const part of enabledFormParts(draft.body.formParts)) fields.append(part.key, part.value);
    return { content: fields.toString(), encoding: '' };
  }
  const text = wireTextBody(draft.body);
  return text === null ? null : { content: text, encoding: '' };
}

/** The draft as the request to send. */
export function editedRequestOf(draft: Draft, copy: RequestCopy): EditedRequest {
  const headers: (readonly [string, string])[] = [];
  for (const row of draft.headers) {
    const name = row.key.trim();
    if (row.enabled && name !== '') headers.push([name, row.value]);
  }
  return { url: addressOf(draft), method: draft.method, headers, body: bodyOf(draft, copy) };
}

export function sameEditedRequest(a: EditedRequest, b: EditedRequest): boolean {
  if (a.url !== b.url || a.method !== b.method || a.headers.length !== b.headers.length) return false;
  if (a.headers.some(([name, value], at) => name !== b.headers[at]?.[0] || value !== b.headers[at]?.[1])) return false;
  if (a.body === null || b.body === null) return a.body === b.body;
  return a.body.encoding === b.body.encoding && a.body.content === b.body.content;
}
