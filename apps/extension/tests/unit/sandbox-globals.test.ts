/**
 * The script editor's declared surface against the real compiler —
 * the ECMAScript lib, a script's globals (`sandbox-globals.ts`, in the
 * form every runtime shares and in the engine room's) and each slot
 * kind's `oh` ambient, exactly what Monaco's TypeScript service is fed.
 *
 * Contract: every shipped snippet of every kind typechecks clean
 * against both forms (the snippets and the promise never drift); the
 * browser's globals are not part of either, and the console has the
 * runner's five methods alone. The room's form is held to a real room:
 * what it offers of `crypto.subtle` works there, and what it leaves out
 * is what the room answers "not available" to.
 */

import { SCRIPT_KINDS } from '@openheaders/core/scripts';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { runOneShot } from '@openheaders/script-room/one-shot-run';
import { ohAmbientDts } from '@openheaders/ui/workbench/components/script-editor/oh-types';
import {
  ROOM_GLOBALS_DTS,
  SANDBOX_GLOBALS_DTS,
  scriptGlobalsDts,
} from '@openheaders/ui/workbench/components/script-editor/sandbox-globals';
import { getScriptSnippetGroups } from '@openheaders/ui/workbench/components/script-editor/script-snippets';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  lib: ['lib.esnext.d.ts'],
  allowJs: true,
  checkJs: true,
  strict: false,
  noEmit: true,
  types: [],
  typeRoots: [],
};

const OH_PATH = '/oh.d.ts';
const GLOBALS_PATH = '/oh-globals.d.ts';
const SCRIPT_PATH = '/script.js';

/** Parsed lib files are shared across programs — binding happens once
 *  per source file object. */
const libCache = new Map<string, ts.SourceFile | undefined>();

function check(ambient: string, script: string, globals: string = SANDBOX_GLOBALS_DTS): string[] {
  const virtual = new Map<string, string>([
    [OH_PATH, ambient],
    [GLOBALS_PATH, globals],
    [SCRIPT_PATH, script],
  ]);
  const base = ts.createCompilerHost(OPTIONS);
  const host: ts.CompilerHost = {
    ...base,
    fileExists: (name) => virtual.has(name) || base.fileExists(name),
    readFile: (name) => virtual.get(name) ?? base.readFile(name),
    getSourceFile: (name, languageVersion, onError) => {
      const text = virtual.get(name);
      if (text !== undefined) return ts.createSourceFile(name, text, languageVersion, true);
      if (!libCache.has(name)) libCache.set(name, base.getSourceFile(name, languageVersion, onError));
      return libCache.get(name);
    },
  };
  const program = ts.createProgram([OH_PATH, GLOBALS_PATH, SCRIPT_PATH], OPTIONS, host);
  return ts.getPreEmitDiagnostics(program).map((d) => {
    const where =
      d.file && d.start !== undefined
        ? `${d.file.fileName}:${d.file.getLineAndCharacterOfPosition(d.start).line + 1}`
        : '';
    return `${where} TS${d.code} ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`;
  });
}

/** The runner's wrapper: user source inside an async function. */
function wrap(code: string): string {
  return `(async () => {\n${code}\n})();\n`;
}

/** The two forms of a script's globals, by where a host's scripts run. */
const FORMS: Array<[form: string, globals: string]> = [
  ['every runtime', SANDBOX_GLOBALS_DTS],
  ["the engine's room", ROOM_GLOBALS_DTS],
];

/** What only the form every runtime shares declares of `crypto.subtle`. */
const PAST_HASHING_AND_HMAC = ['encrypt', 'decrypt', 'deriveBits', 'deriveKey'];

/** The diagnostics of one line that uses each of `members` on `crypto.subtle`. */
function subtleMembersUnknown(globals: string, members: string[]): string[] {
  const script = wrap(members.map((member) => `crypto.subtle.${member};`).join(' '));
  return check(ohAmbientDts('pre-request'), script, globals).filter((d) => d.includes('TS2339'));
}

describe('the script editor surface', () => {
  describe.each(FORMS)('as %s has it', (_form, globals) => {
    it.each(SCRIPT_KINDS)('every %s snippet typechecks against the lib, the globals and the kind ambient', (kind) => {
      const snippets = getScriptSnippetGroups(kind).flatMap((group) => group.snippets);
      expect(snippets.length).toBeGreaterThan(0);
      const script = snippets.map((snippet) => `// ${snippet.id}\n${wrap(snippet.code)}`).join('\n');
      expect(check(ohAmbientDts(kind), script, globals)).toEqual([]);
    });

    it('declares hashing and HMAC signing as a script writes them', () => {
      const script = wrap(`
const bytes = new TextEncoder().encode('abc');
const digest = await crypto.subtle.digest('SHA-256', bytes);
const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash: 'SHA-256' }, true, ['sign', 'verify']);
const made = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-512' }, true, ['sign']);
const signature = await crypto.subtle.sign('HMAC', key, bytes);
const held = await crypto.subtle.verify('HMAC', key, signature, bytes);
const raw = await crypto.subtle.exportKey('raw', key);
console.log(digest.byteLength, made, held, new TextDecoder('utf-8').decode(bytes), raw);
`);
      expect(check(ohAmbientDts('pre-request'), script, globals)).toEqual([]);
    });
  });

  it('is the form every runtime shares unless the host says its scripts run in the engine’s room', () => {
    expect(scriptGlobalsDts(false)).toBe(SANDBOX_GLOBALS_DTS);
    expect(scriptGlobalsDts(true)).toBe(ROOM_GLOBALS_DTS);
  });

  it('declares all of Web Crypto for every runtime, and hashing and HMAC alone for the room', () => {
    expect(subtleMembersUnknown(SANDBOX_GLOBALS_DTS, PAST_HASHING_AND_HMAC)).toEqual([]);
    const unknownInARoom = subtleMembersUnknown(ROOM_GLOBALS_DTS, PAST_HASHING_AND_HMAC);
    expect(unknownInARoom).toHaveLength(PAST_HASHING_AND_HMAC.length);
    for (const member of PAST_HASHING_AND_HMAC) {
      expect(unknownInARoom.some((d) => d.includes(`'${member}'`))).toBe(true);
    }
  });

  it('reads another encoding than UTF-8 for every runtime, and none for the room', () => {
    const script = wrap(`new TextDecoder('latin1');`);
    expect(check(ohAmbientDts('pre-request'), script, SANDBOX_GLOBALS_DTS)).toEqual([]);
    expect(check(ohAmbientDts('pre-request'), script, ROOM_GLOBALS_DTS).some((d) => d.includes('TS2345'))).toBe(true);
  });

  it('declares the shared globals a script can reach', () => {
    const script = wrap(`
const url = new URL('https://api.openheaders.io/v1/items?page=2');
const page = url.searchParams.get('page');
const bytes = new TextEncoder().encode(page ?? '');
const digest = await crypto.subtle.digest('SHA-256', bytes);
const id = crypto.randomUUID();
const text = new TextDecoder().decode(bytes);
const b64 = btoa(atob('aGk='));
const copy = structuredClone({ id, text, b64, size: digest.byteLength });
const started = performance.now();
const timer = setTimeout(() => clearTimeout(timer), 1);
queueMicrotask(() => console.debug(copy, started));
console.log(JSON.stringify(copy));
`);
    expect(check(ohAmbientDts('pre-request'), script)).toEqual([]);
  });

  it("leaves out the browser's globals and the console methods the runner does not capture", () => {
    const diagnostics = check(ohAmbientDts('pre-request'), wrap('document; window; fetch; console.table([]);'));
    // TS2584 names a browser global the lib would add; TS2304 any other.
    expect(diagnostics.filter((d) => /TS2(304|584) Cannot find name '(document|window|fetch)'/.test(d))).toHaveLength(
      3,
    );
    expect(diagnostics.some((d) => d.includes('TS2339') && d.includes("'table'"))).toBe(true);
  });
});

/** The names a type of the room's form lists, read from its text by the compiler. */
function literalsOf(typeName: string): string[] {
  const file = ts.createSourceFile(GLOBALS_PATH, ROOM_GLOBALS_DTS, ts.ScriptTarget.ESNext, true);
  const alias = file.statements.find(
    (statement): statement is ts.TypeAliasDeclaration =>
      ts.isTypeAliasDeclaration(statement) && statement.name.text === typeName,
  );
  if (alias === undefined || !ts.isUnionTypeNode(alias.type))
    throw new Error(`the room's form has no union ${typeName}`);
  return alias.type.types.flatMap((member) =>
    ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal) ? [member.literal.text] : [],
  );
}

/** The methods the room's form declares on `crypto.subtle`, read from its text by the compiler. */
function subtleMethodsOfTheRoom(): string[] {
  const file = ts.createSourceFile(GLOBALS_PATH, ROOM_GLOBALS_DTS, ts.ScriptTarget.ESNext, true);
  const subtle = file.statements.find(
    (statement): statement is ts.InterfaceDeclaration =>
      ts.isInterfaceDeclaration(statement) && statement.name.text === 'SubtleCrypto',
  );
  if (subtle === undefined) throw new Error("the room's form declares no SubtleCrypto");
  return subtle.members.flatMap((member) =>
    ts.isMethodSignature(member) && ts.isIdentifier(member.name) ? [member.name.text] : [],
  );
}

/** What a script logs in a real room, a line a `console.log`. */
async function loggedInARoom(source: string): Promise<string[]> {
  const faults: string[] = [];
  const result = await runOneShot(
    {
      executionId: 'exec-editor-surface',
      kind: 'pre-request',
      source,
      request: {
        method: 'GET',
        url: 'https://api.openheaders.io/v1/ping',
        headers: [],
        params: [],
        pathParams: [],
        body: { type: 'none' },
      },
    },
    {
      answer: async (request) => ({ executionId: request.executionId, rpcId: request.rpcId, ok: true, value: null }),
      limits: ROOM_LIMITS,
      noteFault: (detail) => faults.push(detail),
    },
  );
  expect(faults).toEqual([]);
  expect(result.error ?? null).toBeNull();
  return result.consoleLog.map((entry) => entry.args.join(' '));
}

describe("the room's form, held to a real room", () => {
  it('offers the six methods of crypto.subtle the room gives', () => {
    expect(subtleMethodsOfTheRoom().sort()).toEqual(
      ['digest', 'exportKey', 'generateKey', 'importKey', 'sign', 'verify'].sort(),
    );
  });

  it('every hash it offers hashes, makes a key, signs and verifies in a room', async () => {
    const hashes = literalsOf('OhDigestName');
    expect(hashes.length).toBeGreaterThan(0);
    const lines = await loggedInARoom(`
const bytes = new TextEncoder().encode('abc');
for (const hash of ${JSON.stringify(hashes)}) {
  const digest = await crypto.subtle.digest(hash, bytes);
  const key = await crypto.subtle.importKey('raw', bytes, { name: 'HMAC', hash }, true, ${JSON.stringify(literalsOf('OhHmacUsage'))});
  const made = await crypto.subtle.generateKey({ name: 'HMAC', hash: { name: hash } }, true, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, bytes);
  const held = await crypto.subtle.verify({ name: 'HMAC' }, key, signature, bytes);
  const raw = await crypto.subtle.exportKey('raw', key);
  console.log(hash, digest.byteLength > 0, made.type, key.algorithm.hash.name, held, raw.byteLength);
}`);
    expect(lines).toEqual(hashes.map((hash) => `${hash} true secret ${hash} true 3`));
  });

  it('leaves out exactly what a room answers "not available" to, and Intl is no name there', async () => {
    const lines = await loggedInARoom(`
for (const member of ${JSON.stringify(PAST_HASHING_AND_HMAC)}) {
  try { await crypto.subtle[member](); console.log(member, 'answered'); } catch (error) { console.log(member, error.name); }
}
try { await crypto.subtle.importKey('jwk', {}, { name: 'HMAC', hash: 'SHA-256' }, true, ['sign']); } catch (error) { console.log('jwk', error.name); }
try { new TextDecoder('latin1'); } catch (error) { console.log('latin1', error.name); }
console.log('Intl', typeof Intl);`);
    expect(lines).toEqual([
      ...PAST_HASHING_AND_HMAC.map((member) => `${member} NotSupportedError`),
      'jwk NotSupportedError',
      'latin1 RangeError',
      'Intl undefined',
    ]);
  });
});
