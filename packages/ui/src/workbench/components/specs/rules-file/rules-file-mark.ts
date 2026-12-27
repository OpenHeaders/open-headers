/**
 * The rules' mark where a spec wears its format's word — its row in
 * Specs, its tab and the tab's header: the word of the button its rules
 * feed, drawn as a spec's own mark. Vocabulary, like a format's word:
 * not localized.
 */

import type React from 'react';
import { specFormatTag } from '../../sidebar/icons';

const RULES_FILE_MARK = 'LINT';

/** `inColumn` — right-aligned in the specs' mark column, as on the sidebar's row. */
export function rulesFileMark(inColumn: boolean): React.ReactNode {
  return specFormatTag(RULES_FILE_MARK, null, null, inColumn, 'rules-file-mark');
}
