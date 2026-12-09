/**
 * The built-in sets of rules — the ones a spec is checked against with
 * nothing set up: the engine's own OpenAPI set and its AsyncAPI set, as
 * published, bundled with the build. Nothing is fetched.
 *
 * The published sets are typed against a copy of the engine's shared
 * types that is not the engine's own, so their type says nothing here:
 * a set is taken as a value of no known shape and the engine's own
 * check is what says it is a ruleset.
 */

import { assertValidRuleset, type RulesetDefinition } from '@stoplight/spectral-core';
import { asyncapi, oas } from '@stoplight/spectral-rulesets';
import type { RuledFormat } from '../finding';

export function builtInRuleset(format: RuledFormat): RulesetDefinition {
  const published: unknown = format === 'asyncapi' ? asyncapi : oas;
  assertValidRuleset(published);
  return published;
}
