/**
 * What a field of a spec's page does with a text typed in it.
 *
 * Pins the contract: a typed text is given with the spaces around it
 * left out; no text, a text the field's owner refuses and the text the
 * field opened with are never given. A text never given is marked,
 * unless it is the one the field opened with — so a field that opens
 * with none stands unmarked until a text is typed, and one that opens
 * with a text its owner would refuse stands unmarked over it.
 */

import { specTypedText } from '@openheaders/ui/workbench/components/specs/visual/spec-typed-text';
import { describe, expect, it } from 'vitest';

describe('what a field does with a text typed in it', () => {
  it('gives the text, the spaces around it left out, and marks none it gives', () => {
    expect(specTypedText('notes', 'drafts')).toEqual({ given: 'drafts', marked: false });
    expect(specTypedText('notes', '  drafts ')).toEqual({ given: 'drafts', marked: false });
    expect(specTypedText('', 'drafts')).toEqual({ given: 'drafts', marked: false });
    // The spaces inside a text are its own.
    expect(specTypedText('', ' two words ')).toEqual({ given: 'two words', marked: false });
  });

  it('gives none for the text the field opened with, and marks none', () => {
    expect(specTypedText('notes', 'notes')).toEqual({ given: null, marked: false });
    expect(specTypedText('notes', ' notes ')).toEqual({ given: null, marked: false });
  });

  it('never gives no text, and marks it once the field opened with one', () => {
    expect(specTypedText('notes', '')).toEqual({ given: null, marked: true });
    expect(specTypedText('notes', '   ')).toEqual({ given: null, marked: true });
    // A field that opens with none stands unmarked until a text is typed.
    expect(specTypedText('', '')).toEqual({ given: null, marked: false });
    expect(specTypedText('', '  ')).toEqual({ given: null, marked: false });
  });

  it('never gives a text its owner refuses, asked with the spaces left out, and marks it', () => {
    const asked: string[] = [];
    const refuses = (typed: string) => {
      asked.push(typed);
      return typed === 'notes';
    };
    expect(specTypedText('', ' notes ', refuses)).toEqual({ given: null, marked: true });
    expect(specTypedText('', 'drafts', refuses)).toEqual({ given: 'drafts', marked: false });
    expect(asked).toEqual(['notes', 'drafts']);
    // The text the field opened with is unmarked, though its owner would refuse it typed anew.
    expect(specTypedText('notes', 'notes', refuses)).toEqual({ given: null, marked: false });
  });

  it('asks its owner of no text', () => {
    const refuses = () => {
      throw new Error('asked of no text');
    };
    expect(specTypedText('notes', '   ', refuses)).toEqual({ given: null, marked: true });
  });
});
