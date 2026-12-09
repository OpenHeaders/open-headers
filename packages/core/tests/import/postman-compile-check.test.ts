/**
 * The import's compile check: what a script may write compiles, what the
 * mapping breaks and what never compiled does not, each fault at the
 * script's own line; its verdict is the script runner's own compile's;
 * and the import builds no code to reach it.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { RequestSnapshot } from '@openheaders/core/scripts';
import { holdByTimer } from '@openheaders/core/scripts/run-deadline';
import { executeScript } from '@openheaders/core/scripts/runner';
import { describe, expect, it } from 'vitest';
import { compileFault } from '../../src/import/postman/compile-check';

type Text = [name: string, source: string];

const COMPILES: Text[] = [
  ['a plain line', 'console.log("hello");'],
  ['a return at the top', 'if (!x) { return 1; }\nconsole.log(x);'],
  ['an await at the top', 'const v = await oh.variables.get("a");'],
  ['an async function called at once', '(async () => {\n  const s = await oh.variables.get("S");\n})();'],
  ['an awaited test with an async callback', 'await oh.test("ok", async () => { await oh.variables.set("a", "1"); });'],
  ['optional chaining and the logical assignments', 'const a = b?.c ?? 1; let d; d ??= 2; d ||= 3; d &&= 4;'],
  [
    'a class with private names and a static block',
    'class A { #x = 1; static { A.z = 1; } has(o) { return #x in o; } }',
  ],
  ['numeric separators and a big integer', 'const n = 1_000n ** 2n;'],
  [
    'a regular expression with named groups and the v flag',
    '/(?<y>\\d{4})(?<=a)b/dsu.test("x"); /[\\p{L}--[a-z]]/v.test("x");',
  ],
  ['a loop over an async source', 'for await (const x of y) { console.log(x); }'],
  ['a label', 'outer: for (const a of b) { for (const c of a) { if (c) continue outer; else break outer; } }'],
  ['an async generator', 'async function* g() { yield* h(); yield await 1; }'],
  ['new.target at the top, which a function body may say', 'console.log(new.target);'],
  ['arguments at the top', 'console.log(arguments.length);'],
  ['await as a name in a plain function', 'function f() { var await = 1; return await; }'],
  ['an old-style comment', 'var a = 1;\n<!-- old style\nvar b = 2;'],
  ['a script that closes the async wrapper and opens another', '}); (() => {'],
];

/** What the room's engine compiles and an older engine may not: accepted, and left out of the tie with this suite's engine. */
const COMPILES_IN_A_NEWER_ENGINE: Text[] = [
  ['duplicate named groups', 'const r = /(?<a>x)|(?<a>y)/; r.test("x");'],
  ['a regular expression with modifiers', 'const r = /(?i:a)b/; r.test("x");'],
  ['a using declaration', '{ using r = open(); }'],
];

const DOES_NOT_COMPILE: Text[] = [
  ['an await in a plain function', 'function read() { return await oh.variables.get("k"); }\nread();'],
  ['an await in a plain callback of a test', 'await oh.test("ok", function () { await oh.variables.set("a", "1"); });'],
  ['an await in a plain arrow', '[1].forEach((x) => { await oh.variables.set("a", x); });'],
  ['an await in a plain method', 'const o = { m() { return await oh.variables.get("k"); } };'],
  ['an await in a class field', 'class A { x = await oh.variables.get("k"); }'],
  ['an await in a default parameter', 'async function f(a = await oh.variables.get("k")) {}'],
  ['an open brace', 'if (a) {'],
  ['a script that closes the function it runs in', '})(); } ; function x() { (async () => {'],
  ['a name declared twice', 'let a = 1; let a = 2;'],
  ['with, in strict code', 'with (a) { b; }'],
  ['an old octal number, in strict code', 'var a = 010;'],
  ['a parameter named twice, in strict code', 'function f(a, a) {}'],
  ['a reserved word as a name, in strict code', 'var public = 1;'],
  ['a break to no label', 'break missing;'],
  ['a bad regular expression', '/(/.test("x");'],
  ['an unterminated string', 'const s = "abc;'],
  ['an import declaration', 'import x from "y";'],
  ['import.meta', 'console.log(import.meta.url);'],
  ['a number assigned to', '1 = 2;'],
  ['super outside a method', 'super.x;'],
  ['a private name nothing declares', 'class A { m() { return this.#nope; } }'],
  ['a const with no value', 'const a;'],
  ['await as a name at the top', 'var await = 1;'],
  ['a hashbang', '#!/usr/bin/env node\nconsole.log(1);'],
  ['a lone closing brace', '}'],
];

describe('compileFault', () => {
  it.each([...COMPILES, ...COMPILES_IN_A_NEWER_ENGINE])('finds none in %s', (_name, source) => {
    expect(compileFault(source)).toBeNull();
  });

  it.each(DOES_NOT_COMPILE)('finds one in %s', (_name, source) => {
    expect(compileFault(source)).not.toBeNull();
  });

  it("says the parser's words without its position, and the script's own line", () => {
    expect(compileFault('const a = 1;\nconst b = 2;\nlet a = 3;')).toEqual({
      words: "Identifier 'a' has already been declared",
      line: 3,
    });
  });

  it('counts a line from the first line of the script', () => {
    expect(compileFault('let a = 1; let a = 2;\nconst b = 2;\nconst c = 3;')?.line).toBe(1);
  });

  it('puts a fault past the end of the script at its last line', () => {
    expect(compileFault('const a = 1;\nif (a) {')).toEqual({ words: 'Unexpected token', line: 2 });
  });

  it('refuses a script that closes the function and opens one of its own, at the line it closed it', () => {
    expect(compileFault('const a = 1;\n})(); }\nfunction other() { (async () => {')).toEqual({
      words: 'The script closes the function it runs in',
      line: 2,
    });
  });
});

const REQUEST: RequestSnapshot = {
  method: 'GET',
  url: 'https://api.openheaders.io/v1/ping',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' },
};

/** Whether the runner's own compile refuses `source`. A first `return;` keeps one that compiles from doing anything. */
async function runnerRefuses(source: string): Promise<boolean> {
  const result = await executeScript(
    { executionId: 'exec-1', kind: 'pre-request', source: `return;\n${source}`, request: REQUEST },
    {
      sendHostRequest: async (request) => ({
        executionId: request.executionId,
        rpcId: request.rpcId,
        ok: true,
        value: null,
      }),
      holdToTime: holdByTimer,
    },
  );
  return result.error?.name === 'SyntaxError';
}

describe("the check and the script runner's own compile", () => {
  it.each([...COMPILES, ...DOES_NOT_COMPILE])('say the same of %s', async (_name, source) => {
    expect(compileFault(source) !== null).toBe(await runnerRefuses(source));
  });
});

describe('the import builds no code', () => {
  it('names no run-time code in any of its sources', () => {
    const folder = resolve(dirname(fileURLToPath(import.meta.url)), '../../src/import');
    const sources = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts'));
    expect(sources.length).toBeGreaterThan(50);
    const naming = sources.filter((file) =>
      /\bnew Function\b|\beval\s*\(|\bFunction\s*\(/.test(readFileSync(join(folder, file), 'utf8')),
    );
    expect(naming).toEqual([]);
  });
});
