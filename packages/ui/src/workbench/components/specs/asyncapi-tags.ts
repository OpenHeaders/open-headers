/**
 * AsyncAPI's tags — which parts of a document say a tag the document
 * lists as its own (`asyncapi-reading`).
 *
 * A part says its tags in a list of its own, each written in place or
 * as a reference to a reusable tag. Nothing refers to where the
 * document lists a tag: a part says that tag where one of its own goes
 * by the same name. A part written as a reference says what its
 * reusable part says and is not said a second time.
 */

import { ASYNCAPI_TAGS } from '@openheaders/core/asyncapi';
import { ASYNCAPI_COMPONENT_KINDS } from './asyncapi-part-keys';
import type { AsyncApiPart, AsyncApiReading } from './asyncapi-reading';
import { list, own, text } from './spec-doc-values';
import { writesItself } from './spec-reading';

const usersBy = new WeakMap<AsyncApiReading, ReadonlyMap<string, readonly AsyncApiPart[]>>();

/** Every part that can say a tag: the document's own, a channel's messages, and the reusable ones but the tags. */
function taggable(reading: AsyncApiReading): AsyncApiPart[] {
  const messages = reading.channels.flatMap((channel) =>
    reading.messagesOf(reading.read(channel)).flatMap((message) => reading.partAt(message.path) ?? []),
  );
  const reusable = ASYNCAPI_COMPONENT_KINDS.flatMap((kind) => (kind === 'tags' ? [] : reading.componentsOf(kind)));
  return [...reading.servers, ...reading.channels, ...reading.operations, ...messages, ...reusable];
}

function readUsers(reading: AsyncApiReading): ReadonlyMap<string, readonly AsyncApiPart[]> {
  const users = new Map<string, AsyncApiPart[]>();
  for (const part of taggable(reading)) {
    const read = reading.read(part);
    if (!writesItself(read)) continue;
    const at = [...read.path, ASYNCAPI_TAGS];
    list(own(read.value, ASYNCAPI_TAGS)).forEach((tag, index) => {
      const name = text(own(reading.follow(tag, [...at, String(index)]).value, 'name'));
      if (name === undefined) return;
      const held = users.get(name) ?? [];
      if (!held.includes(part)) held.push(part);
      users.set(name, held);
    });
  }
  return users;
}

/** The parts that say a tag by its name, in the order the page lists them. */
export function asyncApiTagUsers(reading: AsyncApiReading, tag: string): readonly AsyncApiPart[] {
  let users = usersBy.get(reading);
  if (users === undefined) {
    users = readUsers(reading);
    usersBy.set(reading, users);
  }
  return users.get(tag) ?? [];
}
