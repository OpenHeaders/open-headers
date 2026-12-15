/**
 * What an example of an OpenAPI document says its value is, and what it
 * says that the format has it say apart. Read once of an example, for
 * every reader that takes a value from one: none of them reads an
 * example's `value`, `dataValue` or `serializedValue` itself.
 *
 * An example says its value as data under `value`. Where its text's
 * examples say more (`body-rule`) it says its data under `dataValue`
 * too, and under `serializedValue` the text a call carries it as. Its
 * data is said one way: under `value` where it says both.
 *
 * An example gives one value: its data, and — where it says none and
 * what takes the value is a text — what it says as sent.
 *
 * The format has an example say `value` alone: one that says it beside
 * `dataValue` or `serializedValue`, or `serializedValue` beside an
 * address the value is kept at (`externalValue`), is said to be wrong
 * there, and is read all the same.
 */

import type { OpenApiBodyRule } from './body-rule';

/** What an example writes of its value, each under the format's keyword for it. */
interface Written {
  value?: unknown;
  dataValue?: unknown;
  serializedValue?: unknown;
  externalValue?: unknown;
}

/** The keyword an example says its data under. */
export type OpenApiExampleDataKeyword = 'value' | 'dataValue';

/** Every keyword an example of any version's text says its data under. */
export const OPENAPI_EXAMPLE_DATA_KEYWORDS: readonly OpenApiExampleDataKeyword[] = ['value', 'dataValue'];

/** The keyword an example says its value under as a call carries it. */
export const OPENAPI_EXAMPLE_SENT_KEYWORD = 'serializedValue';

export interface OpenApiExampleSaid {
  /** Its value as data, and the keyword it says it under. */
  data?: { keyword: OpenApiExampleDataKeyword; value: unknown };
  /** Its value as a call carries it. */
  sent?: string;
}

/** Two keywords an example says together that the format has it say apart. */
export interface OpenApiExampleFault {
  kind: 'said-together';
  keyword: string;
  beside: string;
}

const APART: readonly (readonly [keyof Written, keyof Written])[] = [
  ['value', 'dataValue'],
  ['value', 'serializedValue'],
  ['externalValue', 'serializedValue'],
];

function written(example: unknown): Written | undefined {
  if (typeof example !== 'object' || example === null) return undefined;
  const says: Written = example;
  return says;
}

function sentText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined;
}

/** What an example says its value is, by its document's rule; nothing for a value that is no example. */
export function openApiExampleSaid(rule: OpenApiBodyRule, example: unknown): OpenApiExampleSaid {
  const says = written(example);
  if (says === undefined) return {};
  const keyword: OpenApiExampleDataKeyword = says.value !== undefined || !rule.exampleWays ? 'value' : 'dataValue';
  const value = says[keyword];
  const sent = rule.exampleWays ? sentText(says.serializedValue) : undefined;
  return {
    ...(value !== undefined ? { data: { keyword, value } } : {}),
    ...(sent !== undefined ? { sent } : {}),
  };
}

/**
 * The one value an example gives: its data, and where it says none and
 * what takes the value is a text (`text`) what it says as sent.
 * Undefined for an example that gives none.
 */
export function openApiExampleValue(rule: OpenApiBodyRule, example: unknown, text: boolean): unknown {
  const { data, sent } = openApiExampleSaid(rule, example);
  if (data !== undefined) return data.value;
  return text ? sent : undefined;
}

/** The keywords an example says its value under, by its document's rule, in the order the format lists them. */
function valueKeywords(rule: OpenApiBodyRule): readonly string[] {
  return rule.exampleWays ? ['dataValue', OPENAPI_EXAMPLE_SENT_KEYWORD, 'value'] : ['value'];
}

/**
 * Whether an example takes a keyword it says its value under, by the
 * keywords it writes (`says`) and its document's rule: one its text's
 * examples say, that it does not write, and that the format has it say
 * apart from none it writes.
 */
export function openApiExampleTakes(
  rule: OpenApiBodyRule,
  keyword: string,
  says: (keyword: string) => boolean,
): boolean {
  if (!valueKeywords(rule).includes(keyword) || says(keyword)) return false;
  if (!rule.exampleWays) return true;
  return !APART.some(([one, other]) => (one === keyword && says(other)) || (other === keyword && says(one)));
}

/** What an example says together that the format has it say apart, by its document's rule. */
export function openApiExampleFaults(rule: OpenApiBodyRule, example: unknown): OpenApiExampleFault[] {
  const says = written(example);
  if (says === undefined || !rule.exampleWays) return [];
  return APART.flatMap(([keyword, beside]): OpenApiExampleFault[] =>
    says[keyword] !== undefined && says[beside] !== undefined ? [{ kind: 'said-together', keyword, beside }] : [],
  );
}
