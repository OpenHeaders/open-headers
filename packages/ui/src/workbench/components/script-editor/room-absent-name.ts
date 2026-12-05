/**
 * The name a script reaches on other runtimes and the engine's room has
 * not: `Intl`. No list of ours declares it — the language's own library
 * does, so no declaration can take it out of what the editor offers —
 * and a script that uses it fails at its run. The editor underlines
 * each use and says why; the name stays among the suggestions.
 *
 * A use is the language's own `Intl`, and nothing else spelled so: the
 * word inside a text or a comment, a property or a parameter of that
 * name are no use. The language service tells them apart (measured, a
 * millisecond or two a word): a use is declared by the language's
 * library files and by no other.
 *
 * A script that declares the name itself is not marked at all. At its
 * run a script's own `Intl` is the one it reads; to the language
 * service a buffer is a global script, where that declaration collides
 * with the language's and its uses still read as the library's
 * (measured), so they cannot be told from uses of a name the room has
 * not.
 */

import type { ScriptDeclaration } from '../monaco/script-declarations';

/** The name a room has not. */
export const ROOM_ABSENT_NAME = 'Intl';

/** Where a word stands in a buffer. */
export interface WordSpan {
  offset: number;
  length: number;
}

/** Every place `ROOM_ABSENT_NAME` stands in `text` as a whole word, whatever it stands for there. */
export function absentNameWords(text: string): WordSpan[] {
  return Array.from(text.matchAll(new RegExp(`(?<![\\w$])${ROOM_ABSENT_NAME}(?![\\w$])`, 'g')), (match) => ({
    offset: match.index,
    length: ROOM_ABSENT_NAME.length,
  }));
}

/** Whether `fileName` is a file of the language's own library, as the language service names them. */
export function isLanguageLibraryFile(fileName: string): boolean {
  return /^lib\.[\w.]+\.d\.ts$/.test(fileName.slice(fileName.lastIndexOf('/') + 1));
}

/** Whether a name's declarations make it the language's own: there are some, and each is in the library. */
export function isLanguageOwnName(declarations: readonly ScriptDeclaration[]): boolean {
  return declarations.length > 0 && declarations.every(({ file }) => isLanguageLibraryFile(file));
}

/** The kinds the language service gives a name a script binds for itself — no property and no parameter. */
const BINDING_KINDS: ReadonlySet<string> = new Set(['const', 'let', 'var', 'function', 'class']);

/** Whether a name's declarations hold one a script wrote: a binding of its own, outside the library. */
export function isScriptOwnBinding(declarations: readonly ScriptDeclaration[]): boolean {
  return declarations.some(({ file, kind }) => !isLanguageLibraryFile(file) && BINDING_KINDS.has(kind));
}

/**
 * The uses of the absent name in `text`, each word's declarations
 * asked of `declaredAt`. None in a script that declares the name
 * itself.
 */
export async function absentNameUses(
  text: string,
  declaredAt: (offset: number) => Promise<readonly ScriptDeclaration[]>,
): Promise<WordSpan[]> {
  const uses: WordSpan[] = [];
  for (const word of absentNameWords(text)) {
    const declarations = await declaredAt(word.offset);
    if (isScriptOwnBinding(declarations)) return [];
    if (isLanguageOwnName(declarations)) uses.push(word);
  }
  return uses;
}
