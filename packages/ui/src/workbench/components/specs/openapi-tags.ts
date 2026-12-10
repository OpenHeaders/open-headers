/**
 * OpenAPI's tags — what a tag is by its name. A part names its tags by
 * their names, never by a reference: a name is one of the document's
 * tags where the document lists a tag by it, and a tag all the same
 * where it lists none — said by the parts that name it and nowhere
 * else.
 */

import type { OpenApiReading } from './openapi-reading';
import { own, text } from './spec-doc-values';

/** A tag the document lists: its own part, and what the document says of it. */
export interface OpenApiTagListed {
  outlineKey: string;
  description?: string;
}

/** The tag the document lists by a name; undefined for a name it lists none by. */
export function openApiTagListed(reading: OpenApiReading, name: string): OpenApiTagListed | undefined {
  const tag = reading.tags.find((held) => held.name === name);
  if (tag === undefined) return undefined;
  const description = text(own(reading.read(tag).value, 'description'));
  return { outlineKey: tag.outlineKey, ...(description !== undefined ? { description } : {}) };
}
