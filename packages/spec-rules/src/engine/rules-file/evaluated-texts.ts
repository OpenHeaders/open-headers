/**
 * Every text of a rules file, walked once: none may hold the mark of a
 * part the engine evaluates.
 *
 * The engine prints a finding's sentence through a template, and a part
 * written `#{{…}}` is handed to an expression evaluator. A rule's own
 * sentence goes through it, and so does any text the engine's functions
 * print into theirs — a pattern, an allowed value, a property's name.
 * So the mark is refused wherever it stands, keys included.
 */

import { isRecord, type Refuse, type RulesFilePath } from './refusal';

const EVALUATED_MARK = '#{{';

export function refuseEvaluatedTexts(data: unknown, refuse: Refuse, path: RulesFilePath = []): void {
  if (typeof data === 'string') {
    if (data.includes(EVALUATED_MARK)) refuse('evaluated-text', path);
  } else if (Array.isArray(data)) {
    data.forEach((item, index) => {
      refuseEvaluatedTexts(item, refuse, [...path, index]);
    });
  } else if (isRecord(data)) {
    for (const [key, inner] of Object.entries(data)) {
      if (key.includes(EVALUATED_MARK)) refuse('evaluated-text', [...path, key]);
      refuseEvaluatedTexts(inner, refuse, [...path, key]);
    }
  }
}
