/**
 * What a value of data typed on a spec's page is refused for — asked
 * while it is typed, before a page asks the tab to write it. This is
 * the door: it hands the text to what the plan itself writes the value
 * by (`yaml-data`), so a text a page gives is one the plan takes.
 *
 * A value is typed as the JSON it is read as. A text that is no JSON is
 * refused with the JSON reader's own sentence, and one the text's
 * syntax cannot say — a name said twice in one mapping — with its
 * reader's.
 */

import { yamlDataLines } from './yaml-data';

/** Why a text typed for a value of data is none, in its reader's own sentence; null for one a page gives. */
export function specDataFault(typed: string): string | null {
  const read = yamlDataLines('value', typed);
  return 'fault' in read ? read.fault : null;
}
