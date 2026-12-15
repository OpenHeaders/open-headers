/**
 * What an example of an OpenAPI document says its value is, by the
 * version its text declares: `value` alone before 3.2; from 3.2 on its
 * data under `dataValue` too and what a call carries under
 * `serializedValue`. It gives one value, and the pairs the format has
 * it say apart are said to be wrong.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_BODY_RULE,
  openApiBodyRule,
  openApiExampleFaults,
  openApiExampleSaid,
  openApiExampleTakes,
  openApiExampleValue,
} from '../../src/openapi-bodies';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiBodyRule(v(3, 2));
const rule31 = openApiBodyRule(v(3, 1));

const ORDER = { id: 'o-2', total: 40 };
const SENT = '{"id":"o-2","total":40}';

describe('what an example says of its value, by version', () => {
  it('is its value one way before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiBodyRule(version).exampleWays).toBe(false);
    }
  });

  it('is its data and what a call carries from 3.2 on', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiBodyRule(version).exampleWays).toBe(true);
    }
  });

  it('is read by the newest rule in a text that declares no version', () => {
    expect(openApiBodyRule(null)).toBe(OPENAPI_NEWEST_BODY_RULE);
  });
});

describe('what an example of a 3.2 text says', () => {
  it('is its data under the keyword it says it by', () => {
    expect(openApiExampleSaid(rule32, { value: ORDER })).toEqual({ data: { keyword: 'value', value: ORDER } });
    expect(openApiExampleSaid(rule32, { dataValue: ORDER })).toEqual({ data: { keyword: 'dataValue', value: ORDER } });
  });

  it('is its data and what a call carries, where it says both', () => {
    expect(openApiExampleSaid(rule32, { dataValue: ORDER, serializedValue: SENT })).toEqual({
      data: { keyword: 'dataValue', value: ORDER },
      sent: SENT,
    });
  });

  it('is what a call carries alone, where it says no data', () => {
    expect(openApiExampleSaid(rule32, { summary: 'Two orders', serializedValue: 'a\nb\n' })).toEqual({
      sent: 'a\nb\n',
    });
  });

  it('is `value` where it says its data both ways', () => {
    expect(openApiExampleSaid(rule32, { value: 1, dataValue: 2 }).data).toEqual({ keyword: 'value', value: 1 });
  });

  it('keeps a value that is nothing, false or empty: it is said', () => {
    expect(openApiExampleSaid(rule32, { dataValue: null }).data).toEqual({ keyword: 'dataValue', value: null });
    expect(openApiExampleSaid(rule32, { dataValue: false }).data).toEqual({ keyword: 'dataValue', value: false });
    expect(openApiExampleSaid(rule32, { serializedValue: '' })).toEqual({ sent: '' });
  });

  it('reads a number a text writes as what a call carries, and nothing deeper', () => {
    expect(openApiExampleSaid(rule32, { serializedValue: 42 })).toEqual({ sent: '42' });
    expect(openApiExampleSaid(rule32, { serializedValue: { deep: true } })).toEqual({});
  });

  it('is nothing for one kept at an address, and for a value that is no example', () => {
    expect(openApiExampleSaid(rule32, { externalValue: 'https://openheaders.io/order.json' })).toEqual({});
    expect(openApiExampleSaid(rule32, 'order')).toEqual({});
    expect(openApiExampleSaid(rule32, undefined)).toEqual({});
  });
});

describe('the one value an example of a 3.2 text gives', () => {
  it('is its data, whatever takes it', () => {
    expect(openApiExampleValue(rule32, { value: ORDER }, false)).toBe(ORDER);
    expect(openApiExampleValue(rule32, { dataValue: ORDER, serializedValue: SENT }, false)).toBe(ORDER);
    expect(openApiExampleValue(rule32, { dataValue: ORDER, serializedValue: SENT }, true)).toBe(ORDER);
  });

  it('is what a call carries where it says no data and a text takes it', () => {
    expect(openApiExampleValue(rule32, { serializedValue: SENT }, true)).toBe(SENT);
    expect(openApiExampleValue(rule32, { serializedValue: SENT }, false)).toBeUndefined();
  });

  it('is none where it says neither', () => {
    expect(openApiExampleValue(rule32, { summary: 'An order' }, true)).toBeUndefined();
  });
});

describe('whether an example takes a keyword it says its value under, by the keywords it writes', () => {
  const says =
    (...written: string[]) =>
    (keyword: string) =>
      written.includes(keyword);

  it('is `value` in a 3.2 text where it writes none of the three', () => {
    expect(openApiExampleTakes(rule32, 'value', says('summary'))).toBe(true);
    expect(openApiExampleTakes(rule32, 'value', says('summary', 'externalValue'))).toBe(true);
    expect(openApiExampleTakes(rule32, 'value', says('summary', 'value'))).toBe(false);
    expect(openApiExampleTakes(rule32, 'value', says('dataValue'))).toBe(false);
    expect(openApiExampleTakes(rule32, 'value', says('serializedValue'))).toBe(false);
  });

  it('is its data and what a call carries in a 3.2 text, each beside the other and neither beside `value`', () => {
    expect(openApiExampleTakes(rule32, 'dataValue', says('summary'))).toBe(true);
    expect(openApiExampleTakes(rule32, 'dataValue', says('serializedValue'))).toBe(true);
    expect(openApiExampleTakes(rule32, 'dataValue', says('dataValue'))).toBe(false);
    expect(openApiExampleTakes(rule32, 'dataValue', says('value'))).toBe(false);
    expect(openApiExampleTakes(rule32, 'serializedValue', says('dataValue'))).toBe(true);
    expect(openApiExampleTakes(rule32, 'serializedValue', says('value'))).toBe(false);
    expect(openApiExampleTakes(rule32, 'serializedValue', says('serializedValue'))).toBe(false);
  });

  it('is not what a call carries beside an address the value is kept at', () => {
    expect(openApiExampleTakes(rule32, 'serializedValue', says('externalValue'))).toBe(false);
    expect(openApiExampleTakes(rule32, 'dataValue', says('externalValue'))).toBe(true);
  });

  it('is `value` alone before 3.2, whatever else it writes', () => {
    expect(openApiExampleTakes(rule31, 'value', says('summary'))).toBe(true);
    expect(openApiExampleTakes(rule31, 'value', says('dataValue', 'serializedValue'))).toBe(true);
    expect(openApiExampleTakes(rule31, 'value', says('value'))).toBe(false);
    expect(openApiExampleTakes(rule31, 'dataValue', says('summary'))).toBe(false);
    expect(openApiExampleTakes(rule31, 'serializedValue', says('summary'))).toBe(false);
  });

  it('is no keyword an example says no value under', () => {
    expect(openApiExampleTakes(rule32, 'summary', says())).toBe(false);
    expect(openApiExampleTakes(rule32, 'externalValue', says())).toBe(false);
  });
});

describe('the pairs an example of a 3.2 text says that the format has it say apart', () => {
  it('are `value` beside either new keyword, and an address beside what a call carries', () => {
    expect(openApiExampleFaults(rule32, { value: ORDER, dataValue: ORDER })).toEqual([
      { kind: 'said-together', keyword: 'value', beside: 'dataValue' },
    ]);
    expect(openApiExampleFaults(rule32, { value: ORDER, serializedValue: SENT })).toEqual([
      { kind: 'said-together', keyword: 'value', beside: 'serializedValue' },
    ]);
    expect(
      openApiExampleFaults(rule32, { externalValue: 'https://openheaders.io/order.json', serializedValue: SENT }),
    ).toEqual([{ kind: 'said-together', keyword: 'externalValue', beside: 'serializedValue' }]);
  });

  it('are each said of an example that says all of them', () => {
    expect(
      openApiExampleFaults(rule32, { value: 1, dataValue: 1, serializedValue: '1', externalValue: 'one.json' }),
    ).toHaveLength(3);
  });

  it('are none where it says its data and what a call carries the new way', () => {
    expect(openApiExampleFaults(rule32, { dataValue: ORDER, serializedValue: SENT })).toEqual([]);
    expect(openApiExampleFaults(rule32, { value: ORDER })).toEqual([]);
    expect(openApiExampleFaults(rule32, 'order')).toEqual([]);
  });
});

describe('the same examples in a text before 3.2', () => {
  it('say `value` alone: the new keywords are none of theirs', () => {
    expect(openApiExampleSaid(rule31, { dataValue: ORDER, serializedValue: SENT })).toEqual({});
    expect(openApiExampleSaid(rule31, { value: 1, dataValue: 2 })).toEqual({ data: { keyword: 'value', value: 1 } });
    expect(openApiExampleValue(rule31, { serializedValue: SENT }, true)).toBeUndefined();
  });

  it('have nothing wrong', () => {
    expect(openApiExampleFaults(rule31, { value: ORDER, dataValue: ORDER, serializedValue: SENT })).toEqual([]);
  });
});
