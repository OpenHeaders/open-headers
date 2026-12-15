/**
 * A security scheme of a document whose schemes say their type and
 * their flow the older way (`sign-in-rule`), given in the form every
 * newer text writes one in, so one reader takes a scheme of any
 * version.
 *
 * Such a text has basic sign-in be a type of its own (`basic`), where
 * a newer one has it be the scheme of HTTP sign-in that goes by that
 * name. It has a scheme of OAuth 2.0 say its one flow of itself — the
 * flow's name under `flow`, its addresses and its scopes beside it —
 * where a newer one has it say each flow it offers under the flow's
 * name. Two flows go by another name there: `application` is the flow
 * a newer text calls `clientCredentials`, `accessCode` the one it calls
 * `authorizationCode`.
 *
 * A scheme of any other type says the same in both.
 *
 * What a scheme is one of goes by the form too: such a text has three
 * types and carries a key in the query or in a header; a newer one has
 * five, and carries a key in a cookie too. A scheme of the older form
 * says of its flow what the flow asks: the address a person signs in
 * at, the address a token is asked at, or both, and its scopes.
 */

import type { OpenApiSignInRule } from './sign-in-rule';

/** The flows a scheme names of itself, each by the name a newer text writes it under. */
const FLOW_NAMES: Readonly<Record<string, string>> = {
  implicit: 'implicit',
  password: 'password',
  application: 'clientCredentials',
  accessCode: 'authorizationCode',
};

/** The keyword a scheme of the older form names its one flow under. */
export const OPENAPI_OWN_FLOW = 'flow';

const AUTHORIZATION_URL = 'authorizationUrl';
const TOKEN_URL = 'tokenUrl';
const SCOPES = 'scopes';

/** What a flow says that a scheme of the older form says beside its flow's name. */
const FLOW_KEYWORDS = [AUTHORIZATION_URL, TOKEN_URL, SCOPES] as const;

/** Everything a scheme of the older form says of its one flow: the flow's name, and what the flow says. */
const OWN_FLOW_KEYWORDS: readonly string[] = [OPENAPI_OWN_FLOW, ...FLOW_KEYWORDS];

/** What each flow asks a scheme of the older form to say beside its name. */
const FLOW_ASKS: Readonly<Record<string, readonly string[]>> = {
  implicit: [AUTHORIZATION_URL, SCOPES],
  password: [TOKEN_URL, SCOPES],
  application: [TOKEN_URL, SCOPES],
  accessCode: [AUTHORIZATION_URL, TOKEN_URL, SCOPES],
};

const OLDER_TYPES: readonly string[] = ['basic', 'apiKey', 'oauth2'];
const TYPES: readonly string[] = ['apiKey', 'http', 'mutualTLS', 'oauth2', 'openIdConnect'];
const OLDER_KEY_PLACES: readonly string[] = ['query', 'header'];
const KEY_PLACES: readonly string[] = [...OLDER_KEY_PLACES, 'cookie'];

/** The types a scheme says it is one of, by its document's rule, in the order the format lists them. */
export function openApiSchemeTypes(rule: OpenApiSignInRule): readonly string[] {
  return rule.oneFlow ? OLDER_TYPES : TYPES;
}

/** Where a scheme that asks for a key says a call carries it, by its document's rule. */
export function openApiKeyPlaces(rule: OpenApiSignInRule): readonly string[] {
  return rule.oneFlow ? OLDER_KEY_PLACES : KEY_PLACES;
}

/**
 * The names a scheme of OAuth 2.0 says its one flow by, by its
 * document's rule, in the order the format lists them; none in a
 * document whose schemes say each flow under the flow's name.
 */
export function openApiOwnFlows(rule: OpenApiSignInRule): readonly string[] {
  return rule.oneFlow ? Object.keys(FLOW_NAMES) : [];
}

/**
 * What a scheme of the older form says of its flow beside the flow's
 * name, by the flow it names; none for a name that is no flow's.
 */
export function openApiOwnFlowKeywords(flow: string | undefined): readonly string[] {
  return flow !== undefined && Object.hasOwn(FLOW_ASKS, flow) ? FLOW_ASKS[flow] : [];
}

type Written = Record<string, unknown>;

function written(value: unknown): Written | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const says: Written = { ...value };
  return says;
}

function flowsOf(scheme: Written): Written {
  const name =
    typeof scheme.flow === 'string' && Object.hasOwn(FLOW_NAMES, scheme.flow) ? FLOW_NAMES[scheme.flow] : null;
  if (name === null) return {};
  const flow: Written = {};
  for (const keyword of FLOW_KEYWORDS) {
    if (scheme[keyword] !== undefined) flow[keyword] = scheme[keyword];
  }
  return { [name]: flow };
}

/**
 * A scheme in the form every newer text writes one in, by its
 * document's rule: as it is written, for a document whose schemes are
 * of that form already and for what is no scheme.
 */
export function openApiSchemeForm(rule: OpenApiSignInRule, scheme: unknown): unknown {
  const says = rule.oneFlow ? written(scheme) : undefined;
  if (says === undefined) return scheme;
  if (says.type === 'basic') return { ...says, type: 'http', scheme: 'basic' };
  if (says.type !== 'oauth2') return says;
  const beside = Object.entries(says).filter(([keyword]) => !OWN_FLOW_KEYWORDS.includes(keyword));
  return { ...Object.fromEntries(beside), flows: flowsOf(says) };
}

/**
 * The name a document's text writes a flow under, by its rule, for a
 * flow named as a newer text names it: what a reader says of a flow, it
 * says in the text's own word.
 */
export function openApiFlowWritten(rule: OpenApiSignInRule, flow: string): string {
  if (!rule.oneFlow) return flow;
  return Object.keys(FLOW_NAMES).find((name) => FLOW_NAMES[name] === flow) ?? flow;
}
