/**
 * Inline helper code embedded (via template interpolation) in every dynamic
 * string-template injection script. These run in the page MAIN world as part
 * of the generated source — they are JS source strings, not real functions,
 * so they live as string constants here.
 */

import type { PageRequestGate } from '@openheaders/core/utils';

/** The head of a dynamic script: what oh-setup shares (`__oh`), and the test of
 *  the rule's own requests (`__ohTakes`). Runs inside the script's function, and
 *  ends it where oh-setup never ran. */
export function requestMatcherCode(gate: PageRequestGate, terminals: readonly PageRequestGate[]): string {
  return [
    'var __oh = window.__ohOrig;',
    'if (!__oh) return;',
    `var __ohTakes = __oh.matcher(${JSON.stringify(gate)}, ${JSON.stringify(terminals)});`,
  ].join('\n');
}

// GraphQL operation filter — parses the request body as JSON and tests
// the configured field (commonly `operationName`, or `query` for substring
// match) against the user's value. Returns true (pass-through) when no
// filter is configured. Returns false when a filter is configured and the
// body is missing, unparseable, or the field does not match — those are
// the cases where the rule should NOT fire.
export const GRAPHQL_MATCHER_CODE = [
  'function __ohMatchesGraphQL(bodyStr, filter) {',
  '  if (!filter || !filter.key) return true;',
  '  if (typeof bodyStr !== "string" || bodyStr.length === 0) return false;',
  '  try {',
  '    var parsed = JSON.parse(bodyStr);',
  '    if (parsed == null || typeof parsed !== "object") return false;',
  '    var v = parsed[filter.key];',
  '    if (typeof v !== "string") return false;',
  '    return filter.operator === "Contains" ? v.indexOf(filter.value) !== -1 : v === filter.value;',
  '  } catch (e) { return false; }',
  '}',
].join('\n');
