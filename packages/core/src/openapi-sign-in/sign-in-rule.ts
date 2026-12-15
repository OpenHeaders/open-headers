/**
 * What a security scheme of an OpenAPI document says of itself beside
 * its type and what its type asks, by the version the document's text
 * declares.
 *
 * Every 3.x text has a scheme of OAuth 2.0 offer four flows. A 3.2 text
 * has it offer one more, the flow a device with no browser of its own
 * signs in by (`deviceAuthorization`), and say where its authorization
 * server's own metadata is read (`oauth2MetadataUrl`). A 3.2 text has a
 * scheme of any type say that it is no longer to be used too
 * (`deprecated`).
 *
 * A 2.0 text has a scheme say its type and its flow another way
 * (`scheme-form`): basic sign-in is a type of its own, and a scheme of
 * OAuth 2.0 says its one flow of itself.
 *
 * A text that declares no version is read by the newest rule: nothing
 * says it is an older one's.
 */

import { type SpecVersion, specVersionAtLeast, specVersionBefore } from '../spec-version';

export interface OpenApiSignInRule {
  /** Whether a scheme of OAuth 2.0 offers the flow a device with no browser signs in by. */
  readonly deviceFlow: boolean;
  /** Whether a scheme of OAuth 2.0 says where its authorization server's metadata is read. */
  readonly serverMetadata: boolean;
  /** Whether a scheme says that it is no longer to be used. */
  readonly deprecates: boolean;
  /** Whether basic sign-in is a type of its own, and a scheme of OAuth 2.0 says its one flow of itself. */
  readonly oneFlow: boolean;
}

const BEFORE_3_2: OpenApiSignInRule = { deviceFlow: false, serverMetadata: false, deprecates: false, oneFlow: false };

const BEFORE_3_0: OpenApiSignInRule = { ...BEFORE_3_2, oneFlow: true };

/** Everything a security scheme of a text of the newest version says. */
export const OPENAPI_NEWEST_SIGN_IN_RULE: OpenApiSignInRule = {
  deviceFlow: true,
  serverMetadata: true,
  deprecates: true,
  oneFlow: false,
};

export function openApiSignInRule(declared: SpecVersion | null): OpenApiSignInRule {
  if (declared === null || specVersionAtLeast(declared, 3, 2)) return OPENAPI_NEWEST_SIGN_IN_RULE;
  return specVersionBefore(declared, 3) ? BEFORE_3_0 : BEFORE_3_2;
}
