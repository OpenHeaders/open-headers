/**
 * when-source — a "when" row's `of`, as the editor shows it: a pick of
 * which value of the call is read, and the name it is read by. The row
 * stores one text, as the file writes it (`headers.X-Client`,
 * `body.apiKey`); the editor splits it here and joins it back, so
 * nobody has to know the spelling. The spelling itself is the call's
 * own (`CALL_MEMBER_FORMS`).
 *
 * The split is the editor's, more lenient than the call's own reader:
 * a name still being written (`headers.`) is a header with no name yet.
 */

import { CALL_MEMBER_FORMS, type CallMemberKind, callMemberTakesName } from '@openheaders/core/mock';

export type WhenSource = CallMemberKind;

export const WHEN_SOURCES: readonly WhenSource[] = CALL_MEMBER_FORMS.map((form) => form.kind);

export interface WhenOf {
  source: WhenSource;
  /** What the value is read by: a name, or a path inside a JSON body. Empty for a source that has none. */
  name: string;
}

/** Whether a source is read by a name. */
export const whenSourceTakesName = callMemberTakesName;

/** Read a row's `of`, or `null` where it names no value of the call. */
export function splitWhenOf(of: string): WhenOf | null {
  for (const form of CALL_MEMBER_FORMS) {
    if (!form.takesName && of === form.text) return { source: form.kind, name: '' };
  }
  // A body that is a list at its root is read as `body[0].id`.
  if (of.startsWith('body[')) return { source: 'body-value', name: of.slice('body'.length) };
  for (const form of CALL_MEMBER_FORMS) {
    if (form.takesName && of.startsWith(`${form.text}.`)) {
      return { source: form.kind, name: of.slice(form.text.length + 1) };
    }
  }
  return null;
}

export function joinWhenOf({ source, name }: WhenOf): string {
  const text = CALL_MEMBER_FORMS.find((form) => form.kind === source)?.text ?? source;
  if (!callMemberTakesName(source)) return text;
  return source === 'body-value' && name.startsWith('[') ? `${text}${name}` : `${text}.${name}`;
}
