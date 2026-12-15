/**
 * A content type kept as a reusable part, as an OpenAPI document says
 * one.
 *
 * A holder says what it carries under each content type it is offered
 * in: a request body, a response, a parameter and a header, each under
 * `content`. Where its text's content types can be reusable
 * (`body-rule`) the document keeps one among its reusable parts, in a
 * section of its own and under a name its author chose, and what a
 * holder writes under a content type may be a reference to it: the
 * content type then says what that part says. So may a reusable content
 * type itself, which then stands for another.
 *
 * In a text whose content types are each written where they stand, the
 * section is none of the format's, and what a holder writes under a
 * content type is read as it is written.
 */

import type { OpenApiBodyRule } from './body-rule';

/** The section of `components` a document keeps its reusable content types under. */
export const OPENAPI_REUSABLE_CONTENT_SECTION = 'mediaTypes';

/**
 * The reference a content type is written as, by its document's rule:
 * what names the reusable content type it stands for. Undefined for one
 * written where it stands, for a value that is no content type, and in
 * a text whose content types are all written where they stand.
 */
export function openApiContentReference(rule: OpenApiBodyRule, mediaType: unknown): string | undefined {
  if (!rule.reusableContent || typeof mediaType !== 'object' || mediaType === null) return undefined;
  const says: { $ref?: unknown } = mediaType;
  return typeof says.$ref === 'string' ? says.$ref : undefined;
}
