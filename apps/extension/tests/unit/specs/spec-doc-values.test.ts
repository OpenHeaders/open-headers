/**
 * A spec's document walked for its mappings.
 *
 * Pins the contract: every mapping the document holds is visited once,
 * the document itself first and each before what it holds, in the order
 * the document writes them, with the names from the root down to it; an
 * item of a list goes by its place in the list, and a list is no
 * mapping itself; a plain value is none. A document deeper than any
 * text is written is walked to a depth and no further.
 */

import { eachRecord, type Json } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import { describe, expect, it } from 'vitest';

function visited(root: Json): string[] {
  const places: string[] = [];
  eachRecord(root, (_record, path) => places.push(path.join('/')));
  return places;
}

describe('every mapping a document holds', () => {
  it('is visited once, the document first and each before what it holds, in the order written', () => {
    const root: Json = {
      info: { title: 'Notes', contact: { name: 'John Doe' } },
      paths: { '/notes': { get: { summary: 'List notes' } } },
    };
    expect(visited(root)).toEqual(['', 'info', 'info/contact', 'paths', 'paths//notes', 'paths//notes/get']);
  });

  it('goes by its place in a list where a list holds it, and a list is none itself', () => {
    const root: Json = { servers: [{ url: 'https://api.openheaders.io' }, 'stray', [{ deep: true }]] };
    expect(visited(root)).toEqual(['', 'servers/0', 'servers/2/0']);
  });

  it('is given as the document holds it', () => {
    const contact = { name: 'John Doe' };
    const root: Json = { info: { contact } };
    const held: Json[] = [];
    eachRecord(root, (record) => held.push(record));
    expect(held[0]).toBe(root);
    expect(held[2]).toBe(contact);
  });

  it('is none for a plain value: a word, a number, nothing', () => {
    expect(visited({ title: 'Notes', count: 3, none: null, on: true })).toEqual(['']);
  });

  it('is walked to a depth and no further, in a document that holds itself', () => {
    const root: Json = {};
    root.again = root;
    const places = visited(root);
    expect(places.length).toBeGreaterThan(1);
    expect(places.length).toBeLessThan(100);
  });
});
