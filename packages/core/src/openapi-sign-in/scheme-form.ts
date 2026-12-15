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
 */

import type { OpenApiSignInRule } from './sign-in-rule';

/** The flows a scheme names of itself, each by the name a newer text writes it under. */
const FLOW_NAMES: Readonly<Record<string, string>> = {
  implicit: 'implicit',
  password: 'password',
  application: 'clientCredentials',
  accessCode: 'authorizationCode',
};

/** What a flow says that a scheme of the older form says beside its flow's name. */
const FLOW_KEYWORDS = ['authorizationUrl', 'tokenUrl', 'scopes'] as const;

/** Everything a scheme of the older form says of its one flow: the flow's name, and what the flow says. */
const OWN_FLOW_KEYWORDS: readonly string[] = ['flow', ...FLOW_KEYWORDS];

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
