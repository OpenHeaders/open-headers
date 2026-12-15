/**
 * A parameter that is the whole query string of a call
 * (`openapi-bodies`) → the request's query rows.
 *
 * A request's query is rows of a name and a value, so a whole query
 * string imports where it is such rows: said as a form, each of its
 * fields a row, as a form body's fields are — from the example its
 * content type gives, else the one the parameter gives itself, else one
 * for each property of its schema. The rows are sent where the
 * parameter is (`sent`), as a named parameter's row is. Said in any
 * other content type it is one text with no names in it, which no row
 * carries: it drops with that reason, never silently. Its content type
 * written as a reference to a reusable one is read through it
 * (`body.ts`), and drops with the reference's own reason where that
 * cannot be followed.
 */

import { type OpenApiBodyRule, openApiQueryIsForm, openApiWholeQueryContent } from '../../openapi-bodies';
import type { QueryParam } from '../../types/request';
import { generateUid } from '../../utils/workspace';
import { isRecord } from '../data-scan/json';
import { type ImportReport, recordDrop, recordTransform } from '../report';
import { formFields, mediaTypeExample, resolveMediaType } from './body';
import { type RefResolver, refDropReason } from './ref';
import type { OpenApiParameter } from './types';

export function buildWholeQueryRows(
  param: OpenApiParameter,
  jsonPath: string,
  sent: boolean,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiBodyRule,
): QueryParam[] {
  const said =
    typeof param.name === 'string' && param.name !== '' ? `Whole query string "${param.name}"` : 'Whole query string';
  const content = openApiWholeQueryContent(param);
  const read = content !== undefined ? resolveMediaType(content.entry, resolver, rule) : undefined;
  if (read !== undefined && !read.ok) {
    recordDrop(report, { path: jsonPath, reason: refDropReason(read.failure) });
    return [];
  }
  if (content === undefined || read === undefined || !isRecord(read.value)) {
    recordDrop(report, {
      path: jsonPath,
      reason: `${said} says no content type — the format has it say its value under \`content\`; not imported.`,
    });
    return [];
  }
  const { mediaType } = content;
  const entry = read.value;
  if (!openApiQueryIsForm(mediaType)) {
    recordDrop(report, {
      path: jsonPath,
      reason: `${said} is said as ${mediaType} — a request's query is rows of a name and a value, and only a form's fields (application/x-www-form-urlencoded) are such rows; not imported.`,
    });
    return [];
  }
  const example = mediaTypeExample(entry, resolver, rule, false) ?? mediaTypeExample(param, resolver, rule, false);
  const fields = formFields(example, entry.schema, resolver);
  if (fields.length === 0) {
    recordDrop(report, {
      path: jsonPath,
      reason: `${said} says no field — it gives no example and its schema no property to make a row of; not imported.`,
    });
    return [];
  }
  recordTransform(report, {
    path: jsonPath,
    from: `whole query string (${mediaType})`,
    to: `${fields.length} query parameter row${fields.length === 1 ? '' : 's'}`,
    reason: `${said} is a form — each of its fields became a query parameter row.`,
  });
  return fields.map(([key, value]) => ({ uid: generateUid(), key, value, ...(sent ? {} : { enabled: false }) }));
}
