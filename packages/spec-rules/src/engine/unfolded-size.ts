/**
 * How many places a YAML text holds once every alias in it is unfolded
 * — counted on the text's tree, where an alias is still one node.
 *
 * YAML lets a part be named once and stand in many places, and a part
 * that stands in many places may hold parts that do too: a text of a
 * few lines can stand for billions of places. The engine's parser
 * unfolds every alias into a copy of its own and has no bound, so a
 * stranger's text is counted here first; an anchored part is counted
 * once, however many places it stands in.
 */

import { Kind, load } from '@stoplight/yaml-ast-parser';

function partsOf(node: object & Record<'kind', unknown>): unknown[] {
  if (node.kind === Kind.MAP && 'mappings' in node && Array.isArray(node.mappings)) return node.mappings;
  if (node.kind === Kind.SEQ && 'items' in node && Array.isArray(node.items)) return node.items;
  if (node.kind === Kind.MAPPING && 'value' in node) return [node.value];
  return [];
}

function placesOf(node: unknown, bound: number, counted: Map<unknown, number>): number {
  if (typeof node !== 'object' || node === null || !('kind' in node)) return 1;
  if (node.kind === Kind.ANCHOR_REF) {
    const named = 'value' in node ? node.value : null;
    const known = counted.get(named);
    if (known !== undefined) return known;
    // An alias of the part it stands inside holds nothing more.
    counted.set(named, 1);
    const places = placesOf(named, bound, counted);
    counted.set(named, places);
    return places;
  }
  let places = 1;
  for (const part of partsOf(node)) {
    places += placesOf(part, bound, counted);
    if (places > bound) return bound + 1;
  }
  return places;
}

/** Whether a YAML text, with every alias unfolded, holds more places than `bound`. */
export function unfoldsPast(text: string, bound: number): boolean {
  try {
    return placesOf(load(text), bound, new Map()) > bound;
  } catch (error) {
    // A text nested past what the stack holds is past any bound.
    if (error instanceof RangeError) return true;
    throw error;
  }
}
