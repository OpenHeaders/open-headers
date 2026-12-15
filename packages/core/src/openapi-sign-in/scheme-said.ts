/**
 * What a security scheme of an OpenAPI document says under the keywords
 * its text's version has it say more (`sign-in-rule`). Read once of a
 * scheme, for the import that makes a sign-in of it and for every reader
 * that draws it: a text of a version that has no such keyword says
 * nothing under it, whatever it writes there.
 */

import type { OpenApiSignInRule } from './sign-in-rule';

/** The keyword a scheme says it is no longer to be used under. */
export const OPENAPI_SCHEME_DEPRECATED = 'deprecated';
/** The keyword a scheme of OAuth 2.0 says where its authorization server's metadata is read under. */
export const OPENAPI_OAUTH_METADATA = 'oauth2MetadataUrl';
/** The flow a device with no browser of its own signs in by, as a scheme of OAuth 2.0 names it. */
export const OPENAPI_DEVICE_FLOW = 'deviceAuthorization';
/** The keyword that flow says the address a device asks for its code at under. */
export const OPENAPI_DEVICE_FLOW_URL = 'deviceAuthorizationUrl';

function own(scheme: unknown, keyword: string): unknown {
  if (typeof scheme !== 'object' || scheme === null || !Object.hasOwn(scheme, keyword)) return undefined;
  const says: Record<string, unknown> = { ...scheme };
  return says[keyword];
}

/** Whether a scheme says that it is no longer to be used, by its document's rule. */
export function openApiSchemeDeprecated(rule: OpenApiSignInRule, scheme: unknown): boolean {
  return rule.deprecates && own(scheme, OPENAPI_SCHEME_DEPRECATED) === true;
}

/**
 * Where a scheme says its authorization server's metadata is read, by
 * its document's rule; undefined for one that says no address there.
 */
export function openApiOAuthMetadataUrl(rule: OpenApiSignInRule, scheme: unknown): string | undefined {
  if (!rule.serverMetadata) return undefined;
  const url = own(scheme, OPENAPI_OAUTH_METADATA);
  return typeof url === 'string' && url.trim() !== '' ? url : undefined;
}
