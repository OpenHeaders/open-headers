/**
 * The name a room has not, as the script editor finds its uses: every
 * place the word stands, and which of them is the language's own `Intl`
 * — asked of the real compiler's language service over the editor's own
 * declarations, as Monaco's worker is asked.
 */

import { ohAmbientDts } from '@openheaders/ui/workbench/components/script-editor/oh-types';
import {
  absentNameUses,
  absentNameWords,
  isLanguageLibraryFile,
  isLanguageOwnName,
  isScriptOwnBinding,
  ROOM_ABSENT_NAME,
} from '@openheaders/ui/workbench/components/script-editor/room-absent-name';
import { ROOM_GLOBALS_DTS } from '@openheaders/ui/workbench/components/script-editor/sandbox-globals';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  lib: ['lib.esnext.d.ts'],
  allowJs: true,
  allowNonTsExtensions: true,
  strict: false,
  noEmit: true,
  types: [],
  typeRoots: [],
};

const SCRIPT_PATH = '/script.js';

/** The declarations of the name at `offset` of `script`, by the compiler's own language service. */
function declarationsIn(script: string) {
  const virtual = new Map<string, string>([
    ['/oh.d.ts', ohAmbientDts('pre-request')],
    ['/oh-globals.d.ts', ROOM_GLOBALS_DTS],
    [SCRIPT_PATH, script],
  ]);
  const service = ts.createLanguageService({
    getCompilationSettings: () => OPTIONS,
    getScriptFileNames: () => [...virtual.keys()],
    getScriptVersion: () => '1',
    getScriptSnapshot: (name) => {
      const text = virtual.get(name) ?? ts.sys.readFile(name);
      return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
    },
    getCurrentDirectory: () => '/',
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    fileExists: (name) => virtual.has(name) || ts.sys.fileExists(name),
    readFile: (name) => virtual.get(name) ?? ts.sys.readFile(name),
  });
  return async (offset: number) =>
    (service.getDefinitionAtPosition(SCRIPT_PATH, offset) ?? []).map((definition) => ({
      file: definition.fileName,
      kind: definition.kind,
    }));
}

/** `line:column` of each use, as a person reads a buffer. */
async function usesIn(script: string): Promise<string[]> {
  const uses = await absentNameUses(script, declarationsIn(script));
  return uses.map(({ offset, length }) => {
    const before = script.slice(0, offset).split('\n');
    expect(script.slice(offset, offset + length)).toBe(ROOM_ABSENT_NAME);
    return `${before.length}:${(before.at(-1)?.length ?? 0) + 1}`;
  });
}

describe('where the word stands', () => {
  it('is every whole word, whatever it stands for', () => {
    const text = `Intl; x.Intl; 'Intl'; // Intl`;
    expect(absentNameWords(text).map((word) => text.slice(word.offset, word.offset + word.length))).toEqual([
      'Intl',
      'Intl',
      'Intl',
      'Intl',
    ]);
  });

  it('is no part of a longer name', () => {
    expect(absentNameWords('myIntl; Intl2; $Intl; Intl$; _Intl; IntlFormat;')).toEqual([]);
  });
});

describe("a name that is the language's own", () => {
  const inLibrary = { file: 'lib.es5.d.ts', kind: 'module' };
  const inLibraryToo = { file: '/node_modules/typescript/lib/lib.es2020.intl.d.ts', kind: 'module' };
  const inTheBuffer = (kind: string) => ({ file: 'inmemory://model/1', kind });

  it('is declared by files of the language library, and by no other', () => {
    expect(isLanguageOwnName([inLibrary, inLibraryToo])).toBe(true);
    expect(isLanguageOwnName([inLibrary, inTheBuffer('const')])).toBe(false);
    expect(isLanguageOwnName([inTheBuffer('property')])).toBe(false);
    expect(isLanguageOwnName([])).toBe(false);
  });

  it.each(['const', 'let', 'var', 'function', 'class'])(
    'is a script’s own where the script binds it as a %s',
    (kind) => {
      expect(isScriptOwnBinding([inTheBuffer(kind)])).toBe(true);
    },
  );

  it('is no binding of a script’s as a property or a parameter, nor as anything the library declares', () => {
    expect(isScriptOwnBinding([inTheBuffer('property')])).toBe(false);
    expect(isScriptOwnBinding([inTheBuffer('parameter')])).toBe(false);
    expect(isScriptOwnBinding([{ file: 'lib.es5.d.ts', kind: 'function' }])).toBe(false);
    expect(isScriptOwnBinding([])).toBe(false);
  });

  it.each(['file:///oh-globals.d.ts', 'file:///oh.d.ts', 'inmemory://model/1', '/lib/script.js', 'library.d.ts'])(
    'counts %s as no file of the library',
    (fileName) => {
      expect(isLanguageLibraryFile(fileName)).toBe(false);
    },
  );
});

describe('the uses of Intl in a script, by the language service', () => {
  it('are the name itself, however it is reached', async () => {
    expect(
      await usesIn(`const made = new Intl.NumberFormat('en');
globalThis.Intl;
typeof Intl;`),
    ).toEqual(['1:18', '2:12', '3:8']);
  });

  it('are not the word in a text or a comment, nor a property or a parameter of that name', async () => {
    expect(
      await usesIn(`const text = 'Intl in a text'; // Intl in a comment
const held = { Intl: 1 }; held.Intl;
function shadow(Intl) { return Intl; }`),
    ).toEqual([]);
  });

  it.each([
    `const Intl = { NumberFormat: class {} };\nnew Intl.NumberFormat();`,
    `let Intl = 1;\nIntl;`,
    `var Intl = 1;\nIntl;`,
    `function Intl() {}\nIntl();`,
    `class Intl {}\nnew Intl();`,
    `new Intl.NumberFormat();\nconst Intl = { NumberFormat: class {} };`,
  ])('are none in a script that declares the name itself: %s', async (script) => {
    expect(await usesIn(script)).toEqual([]);
  });

  it('are found one by one among what is not one', async () => {
    expect(await usesIn(`const held = { Intl: 1 };\nconsole.log(held.Intl, Intl.DateTimeFormat, 'Intl');`)).toEqual([
      '2:24',
    ]);
  });
});
