/**
 * A stranger's text, made plain before a host holds it: cut to a
 * length, and without the control characters a surface that prints it
 * would act on (a terminal reads them as commands). The tab and the
 * line feed stay — a script's console line may hold both.
 */

/** Whether a character is a C0 or C1 control character other than the tab and the line feed, or the delete character. */
function isControlCharacter(code: number): boolean {
  return (code < 0x20 && code !== 0x09 && code !== 0x0a) || (code >= 0x7f && code <= 0x9f);
}

export function plainText(text: string, maxLength: number): string {
  let plain = '';
  for (const character of text.slice(0, maxLength)) {
    if (!isControlCharacter(character.codePointAt(0) ?? 0)) plain += character;
  }
  return plain;
}
