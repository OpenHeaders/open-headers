/**
 * What a value of data typed on a spec's page is refused for.
 *
 * Pins the contract: a text that is JSON a text can say has no fault; a
 * text that is no JSON is refused with the JSON reader's own sentence,
 * and one that says a name twice in a mapping with the sentence of the
 * reader that writes it. A text with no fault is one the plan takes.
 */

import { planSpecData } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { specDataFault } from '@openheaders/ui/workbench/components/specs/spec-value-data';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const VALUE = ['components', 'requestBodies', 'NoteInput', 'content', 'application/json', 'examples', 'text', 'value'];

describe('a text typed for a value of data', () => {
  it('has no fault where it is JSON, of any kind and however it is spaced', () => {
    for (const typed of ['{}', '[]', 'null', '12', '"a text"', '{\n  "items": [],\n  "nextCursor": null\n}']) {
      expect(specDataFault(typed), typed).toBeNull();
    }
  });

  it('is refused with the JSON reader’s own sentence where it is no JSON', () => {
    const sentence = (text: string): string => {
      try {
        JSON.parse(text);
      } catch (err) {
        return err instanceof Error ? err.message : String(err);
      }
      throw new Error('the text is JSON');
    };
    for (const typed of ['{s}', '', '{"title": }', 'title: Shopping']) {
      expect(specDataFault(typed), JSON.stringify(typed)).toBe(sentence(typed));
    }
  });

  it('is refused where one mapping says a name twice', () => {
    expect(specDataFault('{"a":1,"a":2}')).toMatch(/^Map keys must be unique/);
  });

  it('is taken by the plan wherever it has no fault, and by none where it has one', () => {
    const plan = (json: string) => planSpecData(NOTES_HTTP, 'openapi-3.1', 'yaml', { path: VALUE, json });
    for (const typed of ['{}', '[1]', '"a"', '{"title":"Shopping"}']) {
      expect(specDataFault(typed), typed).toBeNull();
      expect(plan(typed), typed).not.toBeNull();
    }
    for (const typed of ['{s}', '{"a":1,"a":2}']) {
      expect(specDataFault(typed), typed).not.toBeNull();
      expect(plan(typed), typed).toBeNull();
    }
  });
});
