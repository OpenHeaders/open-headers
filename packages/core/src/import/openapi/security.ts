/**
 * Security schemes → AuthConfig arms.
 *
 * The document's security schemes, read where it keeps them
 * (`openapi-parts`), build once into a scheme table (each
 * unmappable scheme drops ONCE, at table-build time); `security`
 * requirement lists then resolve against it — the document-level list
 * becomes the collection's default auth (requests inherit, D2 spine),
 * an operation-level list overrides per request.
 *
 * Mapping: http basic/bearer/digest → native arms; apiKey
 * header/query → `api-key` (cookie drops — session state); oauth2
 * flows → the Phase G arms (authorizationCode = the plain flow riding
 * the PKCE wire flow with the pair suppressed via `grantType`;
 * clientCredentials; password; implicit = PERMANENT drop, OAuth 2.1
 * reason); openIdConnect / mutualTLS drop with notes. OpenAPI
 * documents never carry client credentials — oauth2 configs land with
 * `{{clientId}}` / `{{clientSecret}}` template placeholders and a
 * transform naming the fill-in.
 *
 * What a scheme says more by its text's version is read by the
 * document's rule (`openapi-sign-in`): the device flow lands the
 * device-code arm with its own endpoint; the address of the
 * authorization server's metadata lands as the issuer the editor
 * discovers endpoints from, where an issuer can be told from it; a
 * scheme that is no longer to be used imports as any other, and is
 * passed over where the list offers a way that names none (below). A
 * scheme of a text that says its type and its one flow the older way
 * is read in the form every newer text writes one in, and what is
 * said of its flow names it as the text does.
 *
 * Requirement semantics: alternatives (OR, multiple requirement
 * objects) import the first one with the others named in a transform —
 * or, where the first names a scheme that is no longer to be used, the
 * first that names none and can be imported; combined schemes inside
 * one requirement (AND) import the
 * first with the rest named — a request carries one auth config. An
 * authored requirement that maps to nothing lands `none`, NEVER
 * `inherit` (the D2 law — inheriting would silently substitute the
 * ancestor's auth for authored auth).
 */

import { issuerOfMetadataUrl } from '../../oauth/discovery';
import { type OpenApiPartRule, openApiPartSection } from '../../openapi-parts';
import {
  OPENAPI_DEVICE_FLOW,
  OPENAPI_DEVICE_FLOW_URL,
  OPENAPI_OAUTH_METADATA,
  type OpenApiSignInRule,
  openApiFlowWritten,
  openApiOAuthMetadataUrl,
  openApiSchemeDeprecated,
  openApiSchemeForm,
} from '../../openapi-sign-in';
import type { AuthConfig } from '../../types/request';
import { generateUid } from '../../utils/workspace';
import { isRecord } from '../data-scan/json';
import { type ImportReport, recordDrop, recordTransform } from '../report';
import type { RefResolver } from './ref';

type SchemeEntry =
  | { kind: 'auth'; deprecated: boolean; build: (scopes: string[]) => AuthConfig }
  | { kind: 'dropped' }
  | { kind: 'unknown' };

export type SecuritySchemeTable = Map<string, SchemeEntry>;

export function buildSecuritySchemes(
  doc: Record<string, unknown>,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiSignInRule,
  parts: OpenApiPartRule,
): SecuritySchemeTable {
  const table: SecuritySchemeTable = new Map();
  const section = openApiPartSection(parts, 'securitySchemes') ?? [];
  const kept = section.reduce<unknown>((held, name) => (isRecord(held) ? held[name] : undefined), doc);
  const rawSchemes = section.length > 0 && isRecord(kept) ? kept : {};
  for (const [name, rawScheme] of Object.entries(rawSchemes)) {
    const schemePath = `${section.join('.')}.${name}`;
    const resolved = resolver.resolve(rawScheme);
    if (!resolved.ok || !isRecord(resolved.value)) {
      recordDrop(report, { path: schemePath, reason: 'Security scheme is not a resolvable object — skipped.' });
      table.set(name, { kind: 'dropped' });
      continue;
    }
    const scheme = openApiSchemeForm(rule, resolved.value);
    table.set(name, isRecord(scheme) ? buildScheme(scheme, schemePath, resolver, report, rule) : { kind: 'dropped' });
  }
  return table;
}

/** The config a scheme makes of the scopes a requirement asks of it. */
type SchemeBuild = (scopes: string[]) => AuthConfig;

function buildScheme(
  scheme: Record<string, unknown>,
  schemePath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiSignInRule,
): SchemeEntry {
  const build = buildSchemeAuth(scheme, schemePath, resolver, report, rule);
  if (build === 'dropped' || build === 'unknown') return { kind: build };
  return { kind: 'auth', deprecated: openApiSchemeDeprecated(rule, scheme), build };
}

function buildSchemeAuth(
  scheme: Record<string, unknown>,
  schemePath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiSignInRule,
): SchemeBuild | 'dropped' | 'unknown' {
  const type = typeof scheme.type === 'string' ? scheme.type : '';
  switch (type) {
    case 'http':
      return buildHttpScheme(scheme, schemePath, report);
    case 'apiKey':
      return buildApiKeyScheme(scheme, schemePath, report);
    case 'oauth2':
      return buildOAuth2Scheme(scheme, schemePath, resolver, report, rule);
    case 'openIdConnect':
      recordDrop(report, {
        path: schemePath,
        reason:
          "OpenID Connect scheme not imported — endpoint discovery from the issuer metadata is not supported; configure OAuth 2.0 with the provider's endpoints instead.",
        tracking: '#todo-openapi-oidc-discovery',
      });
      return 'dropped';
    case 'mutualTLS':
      recordDrop(report, {
        path: schemePath,
        reason:
          'Mutual-TLS scheme not imported — client certificates are request settings, not an auth config; attach the certificate in the request settings after import.',
        tracking: 'PERMANENT: mTLS is a request setting',
      });
      return 'dropped';
    default:
      recordDrop(report, {
        path: schemePath,
        reason: `Unknown security scheme type "${type}" — skipped.`,
        tracking: 'PERMANENT: auth picklist',
      });
      return 'unknown';
  }
}

function buildHttpScheme(
  scheme: Record<string, unknown>,
  schemePath: string,
  report: ImportReport,
): SchemeBuild | 'dropped' {
  const httpScheme = typeof scheme.scheme === 'string' ? scheme.scheme.toLowerCase() : '';
  if (httpScheme === 'basic') {
    return () => ({ type: 'basic', username: '', password: '' });
  }
  if (httpScheme === 'bearer') {
    return () => ({ type: 'bearer', token: '' });
  }
  if (httpScheme === 'digest') {
    return () => ({ type: 'digest', username: '', password: '' });
  }
  recordDrop(report, {
    path: schemePath,
    reason: `HTTP auth scheme "${httpScheme || '(unset)'}" has no counterpart — skipped.`,
    tracking: 'PERMANENT: auth picklist',
  });
  return 'dropped';
}

function buildApiKeyScheme(
  scheme: Record<string, unknown>,
  schemePath: string,
  report: ImportReport,
): SchemeBuild | 'dropped' {
  const keyName = typeof scheme.name === 'string' ? scheme.name : '';
  const location = typeof scheme.in === 'string' ? scheme.in : '';
  if (location === 'header' || location === 'query') {
    return () => ({ type: 'api-key', key: keyName, value: '', in: location });
  }
  recordDrop(report, {
    path: schemePath,
    reason:
      location === 'cookie'
        ? 'API key in a cookie not imported — cookies are session state the browser manages, not request authoring data.'
        : `API key location "${location || '(unset)'}" has no counterpart — skipped.`,
    tracking: location === 'cookie' ? 'PERMANENT: cookies out of scope' : 'PERMANENT: auth picklist',
  });
  return 'dropped';
}

/** Flow preference when a scheme declares several: those every 3.x text has a scheme offer. */
const OAUTH2_FLOW_ORDER = ['authorizationCode', 'clientCredentials', 'password'] as const;

type OAuth2FlowName = (typeof OAUTH2_FLOW_ORDER)[number] | typeof OPENAPI_DEVICE_FLOW;

/** The flows a scheme is imported by, the likeliest first: the device flow last, where the document's rule has one. */
function flowsImported(rule: OpenApiSignInRule): readonly OAuth2FlowName[] {
  return rule.deviceFlow ? [...OAUTH2_FLOW_ORDER, OPENAPI_DEVICE_FLOW] : OAUTH2_FLOW_ORDER;
}

function urlOf(flow: Record<string, unknown>, keyword: string): string | undefined {
  const url = flow[keyword];
  return typeof url === 'string' && url !== '' ? url : undefined;
}

/**
 * The issuer the editor discovers a scheme's endpoints from, by the
 * address the scheme says its authorization server's metadata is read
 * at; none for a scheme that says no address, and for an address no
 * issuer can be told from, which is said and left out.
 */
function issuerOf(
  scheme: Record<string, unknown>,
  schemePath: string,
  report: ImportReport,
  rule: OpenApiSignInRule,
): string | undefined {
  const metadataUrl = openApiOAuthMetadataUrl(rule, scheme);
  if (metadataUrl === undefined) return undefined;
  const issuer = issuerOfMetadataUrl(metadataUrl);
  if (issuer === null) {
    recordDrop(report, {
      path: `${schemePath}.${OPENAPI_OAUTH_METADATA}`,
      reason:
        'Authorization server metadata address not imported — it is not at a well-known address (RFC 8414), so no issuer can be told from it; the flow imports with the URLs the scheme writes.',
      tracking: 'PERMANENT: OAuth 2.0 discovery reads well-known addresses',
    });
    return undefined;
  }
  recordTransform(report, {
    path: `${schemePath}.${OPENAPI_OAUTH_METADATA}`,
    from: metadataUrl,
    to: `issuer ${issuer}`,
    reason:
      'The address of the authorization server metadata became the Issuer URL — Discover reads the current endpoints from it.',
  });
  return issuer;
}

function buildOAuth2Scheme(
  scheme: Record<string, unknown>,
  schemePath: string,
  resolver: RefResolver,
  report: ImportReport,
  rule: OpenApiSignInRule,
): SchemeBuild | 'dropped' {
  const resolvedFlows = resolver.resolve(scheme.flows);
  const flows = resolvedFlows.ok && isRecord(resolvedFlows.value) ? resolvedFlows.value : {};
  const imported = flowsImported(rule);

  if (isRecord(flows.implicit) && !imported.some((name) => isRecord(flows[name]))) {
    recordDrop(report, {
      path: schemePath,
      reason:
        'OAuth 2.0 "implicit" flow not imported — removed by OAuth 2.1 (fragment-delivered tokens, no refresh). Migrate the provider config to Authorization Code with PKCE.',
      tracking: 'PERMANENT: OAuth 2.0 implicit grant',
    });
    return 'dropped';
  }

  const flowName = imported.find((name) => isRecord(flows[name]));
  if (flowName === undefined) {
    recordDrop(report, {
      path: schemePath,
      reason: 'OAuth 2.0 scheme declares no mappable flow — skipped.',
      tracking: '#todo-oauth-grants',
    });
    return 'dropped';
  }
  const flow = flows[flowName] as Record<string, unknown>;

  const skipped = Object.keys(flows).filter((name) => name !== flowName && isRecord(flows[name]));
  if (skipped.length > 0) {
    recordTransform(report, {
      path: schemePath,
      from: `${skipped.length + 1} OAuth 2.0 flows`,
      to: flowName,
      reason: `One flow imports per scheme — ${flowName} was chosen; also declared: ${skipped.join(', ')}${skipped.includes('implicit') ? ' (implicit is removed by OAuth 2.1)' : ''}.`,
    });
  }

  const tokenUrl = urlOf(flow, 'tokenUrl');
  if (tokenUrl === undefined) {
    recordDrop(report, {
      path: schemePath,
      reason: `OAuth 2.0 ${openApiFlowWritten(rule, flowName)} flow not imported — the token URL is missing, and the flow cannot run without it.`,
      tracking: 'PERMANENT: OAuth 2.0 config completeness',
    });
    return 'dropped';
  }
  const deviceAuthorizationUrl = flowName === OPENAPI_DEVICE_FLOW ? urlOf(flow, OPENAPI_DEVICE_FLOW_URL) : undefined;
  if (flowName === OPENAPI_DEVICE_FLOW && deviceAuthorizationUrl === undefined) {
    recordDrop(report, {
      path: schemePath,
      reason: `OAuth 2.0 ${flowName} flow not imported — the device authorization URL is missing, and the flow cannot run without it.`,
      tracking: 'PERMANENT: OAuth 2.0 config completeness',
    });
    return 'dropped';
  }
  const authorizationUrl = urlOf(flow, 'authorizationUrl');
  const refreshUrl = urlOf(flow, 'refreshUrl');
  const declaredScopes = isRecord(flow.scopes) ? Object.keys(flow.scopes) : [];
  const issuer = issuerOf(scheme, schemePath, report, rule);

  recordTransform(report, {
    path: schemePath,
    from: 'oauth2 scheme without client credentials',
    to: '{{clientId}} / {{clientSecret}} placeholders',
    reason:
      'OpenAPI documents describe the provider, not your registration — fill the client id (and secret, if confidential) before the first token exchange.',
  });

  return (requirementScopes) => ({
    type: 'oauth2',
    credentialRef: generateUid(),
    ...(issuer !== undefined ? { issuer } : {}),
    ...(flowName === 'authorizationCode'
      ? { flow: 'authorization-code-pkce' as const, grantType: 'authorization-code' as const }
      : flowName === 'clientCredentials'
        ? { flow: 'client-credentials' as const }
        : flowName === OPENAPI_DEVICE_FLOW
          ? { flow: 'device-code' as const }
          : { flow: 'password-credentials' as const }),
    ...(authorizationUrl !== undefined ? { authorizationEndpoint: authorizationUrl } : {}),
    tokenEndpoint: tokenUrl,
    ...(deviceAuthorizationUrl !== undefined ? { deviceAuthorizationEndpoint: deviceAuthorizationUrl } : {}),
    ...(refreshUrl !== undefined && refreshUrl !== tokenUrl ? { refreshEndpoint: refreshUrl } : {}),
    clientId: '{{clientId}}',
    clientSecret: '{{clientSecret}}',
    scopes: requirementScopes.length > 0 ? requirementScopes : declaredScopes,
  });
}

/** The schemes a requirement names that are no longer to be used, in the order it names them. */
function deprecatedIn(requirement: Record<string, unknown>, table: SecuritySchemeTable): string[] {
  return Object.keys(requirement).filter((name) => {
    const entry = table.get(name);
    return entry?.kind === 'auth' && entry.deprecated;
  });
}

/**
 * Which requirement of a list is imported: the first — or, where the
 * first names a scheme that is no longer to be used, the first that
 * names none and can be imported, where the list offers one.
 */
function requirementImported(requirements: readonly Record<string, unknown>[], table: SecuritySchemeTable): number {
  if (deprecatedIn(requirements[0], table).length === 0) return 0;
  const current = requirements.findIndex(
    (requirement) =>
      deprecatedIn(requirement, table).length === 0 &&
      Object.keys(requirement).some((name) => table.get(name)?.kind === 'auth'),
  );
  return current === -1 ? 0 : current;
}

/** What a requirement names, as a report says it. */
function namedBy(requirement: Record<string, unknown>): string {
  return Object.keys(requirement).join(' + ') || '(empty)';
}

/**
 * Resolve a `security` requirement list to one auth config.
 * `undefined` = the list itself was absent/unusable (caller decides
 * inherit/none); an authored-but-unmappable list resolves to `none`.
 */
export function resolveSecurityRequirements(
  rawRequirements: unknown[],
  table: SecuritySchemeTable,
  jsonPath: string,
  report: ImportReport,
): AuthConfig | undefined {
  const requirements = rawRequirements.filter(isRecord);
  if (requirements.length === 0) return undefined;

  const imported = requirementImported(requirements, table);
  const requirement = requirements[imported];
  if (requirements.length > 1) {
    const alternatives = requirements
      .filter((_, index) => index !== imported)
      .map(namedBy)
      .join(', ');
    recordTransform(report, {
      path: jsonPath,
      from: `${requirements.length} alternative security requirements`,
      to: imported === 0 ? 'first requirement' : `requirement ${namedBy(requirement)}`,
      reason:
        imported === 0
          ? `A request carries one auth config — the first requirement was imported; alternatives: ${alternatives}.`
          : `A request carries one auth config — the first requirement names a deprecated scheme (${deprecatedIn(requirements[0], table).join(', ')}), so the first that names none was imported; alternatives: ${alternatives}.`,
    });
  }

  const names = Object.keys(requirement);
  // The empty requirement object `{}` means "optional auth" — nothing
  // to configure, an honest none.
  if (names.length === 0) return { type: 'none' };

  const mappableName = names.find((name) => table.get(name)?.kind === 'auth');
  if (mappableName === undefined) {
    // Every named scheme already dropped (with its reason) at
    // table-build time; authored security still never inherits.
    return { type: 'none' };
  }
  if (names.length > 1) {
    recordTransform(report, {
      path: jsonPath,
      from: `combined schemes ${names.join(' + ')}`,
      to: mappableName,
      reason: `A request carries one auth config — "${mappableName}" was imported; combine the others via headers if the API requires them together.`,
    });
  }
  const entry = table.get(mappableName) as Extract<SchemeEntry, { kind: 'auth' }>;
  if (entry.deprecated) {
    recordTransform(report, {
      path: jsonPath,
      from: `deprecated scheme ${mappableName}`,
      to: mappableName,
      reason: `"${mappableName}" is marked deprecated and the list offers no way that names no deprecated scheme — it was imported as it stands; the API asks its consumers to move off it.`,
    });
  }
  const scopes = Array.isArray(requirement[mappableName])
    ? (requirement[mappableName] as unknown[]).filter((s): s is string => typeof s === 'string')
    : [];
  return entry.build(scopes);
}
