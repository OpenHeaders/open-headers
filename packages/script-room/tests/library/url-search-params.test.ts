/**
 * The library's `URLSearchParams` as a script finds it, against the
 * platform's own: each snippet runs once in a room a host would open,
 * in the built engine, and once on the platform, and must say the same
 * — how a list is made, how it reads and writes the text of a form, and
 * what each method does to it. The list writes a text's bytes with the
 * library's encoder, which runs in the engine alone.
 */

import { describe, expect, it } from 'vitest';
import { runOneShot } from '../../src/one-shot-run';
import { logged, makeOneShot, notingRunHost } from '../runs';

/** What a snippet says in a room: a line for every `log`, and for what it threw. */
async function saidInARoom(body: string): Promise<string[]> {
  const noting = notingRunHost();
  const result = await runOneShot(
    makeOneShot(
      `const log = (...values) => console.log(JSON.stringify(values));
       try { ${body} } catch (failure) { console.log('threw ' + (failure instanceof Error ? failure.name : typeof failure)); }`,
    ),
    noting.host,
  );
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  expect(result.succeeded).toBe(true);
  return logged(result);
}

/** What the same snippet says on the platform. */
function saidOnThePlatform(body: string): string[] {
  const lines: string[] = [];
  const log = (...values: unknown[]): void => {
    lines.push(JSON.stringify(values));
  };
  try {
    Reflect.apply(new Function('log', body), undefined, [log]);
  } catch (failure) {
    lines.push(`threw ${failure instanceof Error ? failure.name : typeof failure}`);
  }
  return lines;
}

const LIST = `const params = new URLSearchParams('b=2&a=1&b=3&c=&a=4');`;
const ALL = `log([...params], params.toString(), params.size);`;

const SNIPPETS: Array<[name: string, body: string]> = [
  ['made of nothing', `for (const init of [undefined, null, '']) { const params = new URLSearchParams(init); ${ALL} }`],
  [
    'made of a text, with or without its question mark',
    `for (const init of ['a=1&b=2', '?a=1&b=2', '??a=1', 'a', '=', '&&', 'a=b=c', 5, true]) { const params = new URLSearchParams(init); ${ALL} }`,
  ],
  [
    'made of pairs, of an object, of a map, of another list',
    `for (const init of [[['a', '1'], ['a', '2']], { a: '1', b: 2, c: null }, new Map([['m', 'n']]), new URLSearchParams('x=1&y=2'), new Set([['s', 't']])]) {
       const params = new URLSearchParams(init); ${ALL}
     }`,
  ],
  ['made of a pair that is no pair', `new URLSearchParams([['a', '1', 'more']]);`],
  ['made of a pair that is a text', `new URLSearchParams(['ab']);`],
  [
    'reading what a form wrote',
    `const params = new URLSearchParams('a=1+2&b=%41%2B%20&c=%zz&d=%4&e=%&f=%F0%9F%98%80&g=%E0%A4%A&h=%C3%28&i=%ff&j+k=l%3Dm&%26=%3D');
     ${ALL}`,
  ],
  [
    'writing what a form reads',
    `const params = new URLSearchParams();
     for (const text of ['a b', 'a+b', 'a&b=c', '100%', '*-._~', "!'()", 'é', '€', '\\u{1f600}', '\\ud800', 'x\\udc00y', '\\u0000\\n\\t', '/?#[]@:;,$']) params.append(text, text);
     ${ALL}`,
  ],
  [
    'asked for its values',
    `${LIST} log(params.get('a'), params.get('c'), params.get('none'), params.getAll('b'), params.getAll('none'));
     log(params.has('a'), params.has('none'), params.has('a', '4'), params.has('a', '2'), params.has('c', ''));`,
  ],
  [
    'given more',
    `${LIST} params.append('a', '5'); params.append('d', 'x y'); params.append(1, null); params.append('u', undefined); ${ALL}`,
  ],
  ['having a name set that it holds twice', `${LIST} params.set('b', 'only'); ${ALL}`],
  ['having a name set that it does not hold', `${LIST} params.set('z', '26'); ${ALL}`],
  ['having a name removed', `${LIST} params.delete('b'); params.delete('none'); ${ALL}`],
  ['having one value of a name removed', `${LIST} params.delete('b', '3'); params.delete('a', 'none'); ${ALL}`],
  [
    'sorted, the pairs of one name staying as they were',
    `const params = new URLSearchParams('z=1&a=2&z=0&\\u{1f600}=3&\\uff46=4&A=5&a=1&=6'); params.sort(); ${ALL}`,
  ],
  [
    'gone through by its four ways',
    `${LIST} log([...params.keys()], [...params.values()], [...params.entries()]);
     const seen = []; params.forEach(function (value, name, parent) { seen.push([value, name, parent === params, this.mine]); }, { mine: true }); log(seen);
     log(typeof params[Symbol.iterator], params.entries()[Symbol.iterator] !== undefined);`,
  ],
  [
    'changed while it is gone through',
    `${LIST} const seen = []; for (const [name, value] of params) { seen.push(name + value); if (name === 'b') params.delete('c'); if (seen.length === 2) params.append('late', '1'); }
     log(seen);`,
  ],
  ['asked to go through itself with no function', `${LIST} params.forEach('no function');`],
  ['written as a text by any road', `${LIST} log(String(params), params + '', JSON.stringify({ params }));`],
  ['asked to work for what is no list of its own', `URLSearchParams.prototype.get.call({}, 'a');`],
];

describe("the library's URLSearchParams", () => {
  it.each(SNIPPETS)('says what the platform says when it is %s', async (_name, body) => {
    const platform = saidOnThePlatform(body);
    expect(platform.length).toBeGreaterThan(0);
    expect(await saidInARoom(body)).toEqual(platform);
  });
});
