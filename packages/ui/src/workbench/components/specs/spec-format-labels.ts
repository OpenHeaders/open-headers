/**
 * How a spec's format is said — product vocabulary ("OpenAPI 3.1",
 * "Protobuf 3"), deliberately not localized. Every surface that names a
 * spec's format reads it here, so none drifts from another.
 *
 * The name is the family's; the version beside it is the one the spec's
 * text declares (`@openheaders/core/spec-version`). A text that
 * declares none — a blank one, a declaration half written — says the
 * version the spec was made as.
 */

import { type SpecFamily, type SpecVersion, specFamilyOf, specVersionText } from '@openheaders/core/spec-version';
import type { SpecFormat } from '@openheaders/core/types';

const FAMILY_NAMES: Record<SpecFamily, string> = {
  openapi: 'OpenAPI',
  asyncapi: 'AsyncAPI',
  protobuf: 'Protobuf',
  graphql: 'GraphQL',
};

/** A family's short word, as a spec's sidebar row and its tab lead with it. */
const FAMILY_WORDS: Record<SpecFamily, string> = {
  openapi: 'OAS',
  asyncapi: 'ASYNC',
  protobuf: 'PROTO',
  graphql: 'GQL',
};

/** The version a spec of each format is made as. GraphQL has no version. */
const MADE_AS: Record<SpecFormat, SpecVersion | null> = {
  'openapi-3.0': { major: 3, minor: 0, edition: false },
  'openapi-3.1': { major: 3, minor: 1, edition: false },
  protobuf: { major: 3, minor: null, edition: false },
  asyncapi: { major: 3, minor: 0, edition: false },
  graphql: null,
};

function saidVersion(format: SpecFormat, declared: SpecVersion | null): SpecVersion | null {
  return specFamilyOf(format) === 'graphql' ? null : (declared ?? MADE_AS[format]);
}

/**
 * A format's name with its version: "OpenAPI 3.2", "AsyncAPI 2.6",
 * "Protobuf 3", "Protobuf Edition 2023", "GraphQL".
 */
export function specFormatLabel(format: SpecFormat, declared: SpecVersion | null): string {
  const name = FAMILY_NAMES[specFamilyOf(format)];
  const version = saidVersion(format, declared);
  if (version === null) return name;
  return version.edition ? `${name} Edition ${specVersionText(version)}` : `${name} ${specVersionText(version)}`;
}

/** A format's short word and its version — the label above, cut to a tree tag. */
export function specFormatMark(
  format: SpecFormat,
  declared: SpecVersion | null,
): { word: string; version: string | null } {
  const version = saidVersion(format, declared);
  return { word: FAMILY_WORDS[specFamilyOf(format)], version: version === null ? null : specVersionText(version) };
}
